import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import type { Car, PriceBreakdown, Pricing } from '../../core/models';
import { MapsService } from '../../core/maps.service';
import { ToastService } from '../../core/toast.service';
import { LocationPicker, type PickedPlace, type TripRoute } from '../../shared/location-picker';
import { PriceBreakdownView, localInputToIso, toLocalInput } from '../../shared/ui';

@Component({
  selector: 'app-book',
  imports: [ReactiveFormsModule, RouterLink, PriceBreakdownView, CurrencyPipe, LocationPicker],
  template: `
    <a routerLink="/">← Back to search</a>
    @if (car(); as c) {
      <div class="layout">
        <section class="card">
          <h1>Book {{ c.make }} {{ c.model }}</h1>
          <div class="specs">
            <span class="chip">{{ c.year }}</span>
            <span class="chip">{{ c.seats }} seats</span>
            <span class="chip">{{ c.fuelType }}</span>
            <span class="chip">{{ c.transmission }}</span>
            <span class="chip">📍 {{ c.city }}</span>
          </div>

          @if (auth.user()?.panStatus !== 'verified') {
            <div class="alert">Your PAN must be verified by the admin before you can confirm a booking.</div>
          }
          @if (error()) {
            <div class="alert alert-error">{{ error() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()">
            <div class="form-grid">
              <div class="field">
                <label for="start">Pickup date &amp; time</label>
                <input id="start" type="datetime-local" formControlName="startTime" (change)="estimate()" />
              </div>
              <div class="field">
                <label for="end">Return date &amp; time</label>
                <input id="end" type="datetime-local" formControlName="endTime" (change)="estimate()" />
              </div>
              @if (useMap()) {
                <div class="field full">
                  <app-location-picker [initialPickup]="initialPickup()" (changed)="onRoute($event)" (failed)="onMapFailed($event)" />
                </div>
              } @else {
                <div class="field full">
                  <label for="pickup">Pickup location</label>
                  <input id="pickup" formControlName="pickupLocation" placeholder="Full address" />
                </div>
                <div class="field full">
                  <label for="drop">Drop / destination</label>
                  <input id="drop" formControlName="dropLocation" placeholder="Where are you going?" />
                </div>
              }
              <div class="field">
                <label for="km">Estimated distance (km)</label>
                <input id="km" type="number" min="1" formControlName="estimatedKm" (input)="estimate()" />
                <span class="hint">You pay for actual km driven (odometer).</span>
              </div>
              @if (route()?.distanceKm; as oneWay) {
                <div class="field">
                  <label>&nbsp;</label>
                  <label class="check">
                    <input type="checkbox" [checked]="roundTrip()" (change)="setRoundTrip($any($event.target).checked)" />
                    Round trip (come back to pickup) — {{ oneWay }} km one way
                  </label>
                </div>
              }
              <div class="field full">
                <label for="notes">Notes for driver (optional)</label>
                <textarea id="notes" rows="2" formControlName="notes"></textarea>
              </div>
            </div>
            <div class="actions">
              <button class="btn" type="submit" [disabled]="busy() || form.invalid">
                {{ busy() ? 'Booking…' : 'Confirm booking' }}
              </button>
            </div>
          </form>
        </section>

        <aside class="card">
          <h2>Fare estimate</h2>
          @if (fare(); as f) {
            <app-price-breakdown [price]="f" label="Estimated total" [showDetention]="false" />
          } @else {
            <p class="muted">Enter dates and distance to see the fare.</p>
          }
          @if (pricing(); as p) {
            <p class="hint">
              Late return: {{ p.detentionCharge | currency: 'INR' : 'symbol' : '1.0-0' }} for every
              {{ p.detentionBlockHours }} hours past your return time. Night stay:
              {{ p.nightStayCharge | currency: 'INR' : 'symbol' : '1.0-0' }} per night.
              A driver is assigned by our team after booking.
            </p>
          }
        </aside>
      </div>
    } @else if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    } @else {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 2fr 1fr; gap: 1rem; margin-top: 1rem; align-items: start; }
    @media (max-width: 800px) { .layout { grid-template-columns: 1fr; } }
    .check { display: flex; gap: 0.4rem; align-items: center; font-weight: 500; cursor: pointer; }
  `,
})
export class BookPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  /** Route param and query params (bound by withComponentInputBinding). */
  readonly carId = input.required<string>();
  readonly start = input<string>();
  readonly end = input<string>();
  /** Pickup chosen on the search page (?pickup=&plat=&plng=). */
  readonly pickup = input<string>();
  readonly plat = input<string>();
  readonly plng = input<string>();

  protected readonly initialPickup = computed<PickedPlace | null>(() => {
    const lat = Number(this.plat());
    const lng = Number(this.plng());
    const address = this.pickup();
    if (!address || !Number.isFinite(lat) || !Number.isFinite(lng) || this.plat() === undefined) return null;
    return { address, point: { lat, lng } };
  });

  protected readonly car = signal<Car | null>(null);
  protected readonly fare = signal<PriceBreakdown | null>(null);
  protected readonly pricing = signal<Pricing | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private estimateTimer?: ReturnType<typeof setTimeout>;

  /** Google Maps picker when an API key is configured, plain text fields otherwise. */
  protected readonly useMap = signal(inject(MapsService).enabled);
  protected readonly route = signal<TripRoute | null>(null);
  protected readonly roundTrip = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    startTime: ['', Validators.required],
    endTime: ['', Validators.required],
    pickupLocation: ['', [Validators.required, Validators.minLength(3)]],
    dropLocation: ['', [Validators.required, Validators.minLength(3)]],
    estimatedKm: [100, [Validators.required, Validators.min(1)]],
    notes: [''],
  });

  async ngOnInit() {
    const defaultStart = new Date(Date.now() + 2 * 3600_000);
    defaultStart.setMinutes(0, 0, 0);
    this.form.patchValue({
      startTime: this.start() ?? toLocalInput(defaultStart),
      endTime: this.end() ?? toLocalInput(new Date(defaultStart.getTime() + 12 * 3600_000)),
      pickupLocation: this.pickup() ?? '',
    });
    try {
      this.car.set(await this.api.get<Car>(`/cars/${this.carId()}`));
      this.auth.refresh().catch(() => undefined);
      this.estimate();
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  estimate() {
    clearTimeout(this.estimateTimer);
    this.estimateTimer = setTimeout(async () => {
      const v = this.form.getRawValue();
      if (!v.startTime || !v.endTime || !(Number(v.estimatedKm) > 0)) return this.fare.set(null);
      if (new Date(v.endTime) <= new Date(v.startTime)) return this.fare.set(null);
      try {
        const res = await this.api.post<{ estimate: PriceBreakdown; pricing: Pricing }>('/pricing/estimate', {
          estimatedKm: Number(v.estimatedKm),
          startTime: localInputToIso(v.startTime),
          endTime: localInputToIso(v.endTime),
        });
        this.fare.set(res.estimate);
        this.pricing.set(res.pricing);
      } catch {
        this.fare.set(null);
      }
    }, 300);
  }

  /** Called by the map picker whenever pickup, drop or the route changes. */
  protected onRoute(route: TripRoute) {
    this.route.set(route);
    this.form.patchValue({
      pickupLocation: route.pickup?.address ?? '',
      dropLocation: route.drop?.address ?? '',
    });
    this.applyRouteDistance();
  }

  protected setRoundTrip(value: boolean) {
    this.roundTrip.set(value);
    this.applyRouteDistance();
  }

  /** Fills "estimated km" from the Google route (doubled for a round trip). */
  private applyRouteDistance() {
    const oneWay = this.route()?.distanceKm;
    if (!oneWay) return;
    const km = Math.max(1, Math.ceil(oneWay * (this.roundTrip() ? 2 : 1)));
    this.form.patchValue({ estimatedKm: km });
    this.estimate();
  }

  /** Bad key / API not enabled: fall back to typing the addresses. */
  protected onMapFailed(message: string) {
    this.toast.error(`${message} You can type the addresses instead.`);
    this.useMap.set(false);
    this.route.set(null);
  }

  async submit() {
    if (this.form.invalid) {
      if (this.useMap() && (!this.route()?.pickup || !this.route()?.drop)) {
        this.error.set('Choose both pickup and drop locations on the map.');
      }
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const v = this.form.getRawValue();
      const r = this.useMap() ? this.route() : null;
      await this.api.post('/bookings', {
        carId: this.carId(),
        pickupLocation: v.pickupLocation,
        dropLocation: v.dropLocation,
        ...(r?.pickup ? { pickupPoint: r.pickup.point } : {}),
        ...(r?.drop ? { dropPoint: r.drop.point } : {}),
        startTime: localInputToIso(v.startTime),
        endTime: localInputToIso(v.endTime),
        estimatedKm: Number(v.estimatedKm),
        ...(v.notes ? { notes: v.notes } : {}),
      });
      this.toast.success('Booking requested! We will assign a driver and confirm soon.');
      await this.router.navigateByUrl('/my-bookings');
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
