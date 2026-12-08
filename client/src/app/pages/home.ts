import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { MapsService } from '../core/maps.service';
import type { Car, Pricing } from '../core/models';
import { ToastService } from '../core/toast.service';
import { LocationPicker, type PickedPlace, type TripRoute } from '../shared/location-picker';
import { localInputToIso, toLocalInput } from '../shared/ui';

@Component({
  selector: 'app-home',
  imports: [ReactiveFormsModule, CurrencyPipe, LocationPicker],
  template: `
    <section class="card hero">
      <h1>Rent a car with a professional driver</h1>
      @if (pricing(); as p) {
        <p class="muted">
          Simple pricing: <strong>{{ p.customerRatePerKm | currency: 'INR' : 'symbol' : '1.0-0' }}/km</strong>
          · Night stay {{ p.nightStayCharge | currency: 'INR' : 'symbol' : '1.0-0' }}/night
          · Late return {{ p.detentionCharge | currency: 'INR' : 'symbol' : '1.0-0' }} for every
          {{ p.detentionBlockHours }} hours of delay
        </p>
      }
      @if (auth.user(); as u) {
        @if (u.role === 'customer' && u.panStatus !== 'verified') {
          <div class="alert" [class.alert-error]="u.panStatus === 'rejected'">
            @if (u.panStatus === 'rejected') {
              Your PAN was rejected{{ u.panRemarks ? ': ' + u.panRemarks : '' }}. Please contact support.
            } @else {
              Your PAN ({{ u.pan }}) is waiting for admin verification. You can search now and book once it's verified.
              <button class="btn btn-ghost btn-sm" (click)="refreshProfile()">Check again</button>
            }
          </div>
        }
      }
      @if (useMap()) {
        <div class="pickup-row">
          <app-location-picker [pickupOnly]="true" [initialPickup]="pickupPlace()"
                               (changed)="onPickup($event)" (failed)="onMapFailed($event)" />
        </div>
      }
      <form class="filters" [formGroup]="form" (ngSubmit)="search()">
        <div class="field">
          <label for="city">City</label>
          <input id="city" formControlName="city" placeholder="e.g. Bhubaneswar" />
          @if (useMap()) {
            <span class="hint">Filled from the pickup location</span>
          }
        </div>
        <div class="field">
          <label for="start">Pickup date &amp; time</label>
          <input id="start" type="datetime-local" formControlName="startTime" [min]="minStart" />
        </div>
        <div class="field">
          <label for="end">Return date &amp; time</label>
          <input id="end" type="datetime-local" formControlName="endTime" [min]="form.value.startTime ?? minStart" />
        </div>
        <div class="field">
          <label for="seats">Min seats</label>
          <select id="seats" formControlName="minSeats">
            <option [ngValue]="null">Any</option>
            <option [ngValue]="4">4+</option>
            <option [ngValue]="5">5+</option>
            <option [ngValue]="7">7+</option>
          </select>
        </div>
        <button class="btn" type="submit" [disabled]="loading()">{{ loading() ? 'Searching…' : 'Search cars' }}</button>
      </form>
    </section>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    @if (searched()) {
      <h2>{{ cars().length }} car{{ cars().length === 1 ? '' : 's' }} available</h2>
      @if (!cars().length) {
        <div class="card empty">No cars are free for these dates. Try other dates or another city.</div>
      }
      <div class="grid">
        @for (car of cars(); track car.id) {
          <article class="card">
            @if (car.imageUrl) {
              <img class="car-img" [src]="car.imageUrl" [alt]="car.make + ' ' + car.model" />
            } @else {
              <div class="car-img">🚙</div>
            }
            <h2>{{ car.make }} {{ car.model }} <small class="muted">{{ car.year }}</small></h2>
            <div class="specs">
              <span class="chip">{{ car.seats }} seats</span>
              <span class="chip">{{ car.fuelType }}</span>
              <span class="chip">{{ car.transmission }}</span>
              <span class="chip">📍 {{ car.city }}</span>
            </div>
            <div class="actions">
              <button class="btn" (click)="book(car)">Book this car</button>
            </div>
          </article>
        }
      </div>
    }
  `,
  styles: `
    .hero h1 { margin-bottom: 0.25rem; }
    .hero .filters { margin-top: 1rem; }
    .pickup-row { margin-top: 1rem; max-width: 760px; }
  `,
})
export class HomePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  protected readonly pricing = signal<Pricing | null>(null);
  protected readonly cars = signal<Car[]>([]);
  protected readonly loading = signal(false);
  protected readonly searched = signal(false);
  protected readonly error = signal('');
  protected readonly minStart = toLocalInput(new Date());
  private readonly toast = inject(ToastService);

  /** Google Maps pickup search when an API key is configured. */
  protected readonly useMap = signal(inject(MapsService).enabled);
  /** Pickup chosen on the map; passed on to the booking page. */
  protected readonly pickupPlace = signal<PickedPlace | null>(null);

  protected readonly form = inject(FormBuilder).group({
    city: [''],
    startTime: [toLocalInput(nextHour(2)), Validators.required],
    endTime: [toLocalInput(nextHour(14)), Validators.required],
    minSeats: [null as number | null],
  });

  async ngOnInit() {
    this.api.get<Pricing>('/pricing').then((p) => this.pricing.set(p)).catch(() => undefined);
    if (this.auth.role() === 'customer') this.refreshProfile(true);
    this.search();
  }

  async refreshProfile(silent = false) {
    try {
      await this.auth.refresh();
    } catch (e) {
      if (!silent) this.error.set(errorMessage(e));
    }
  }

  async search() {
    const v = this.form.getRawValue();
    if (!v.startTime || !v.endTime) return;
    if (new Date(v.endTime) <= new Date(v.startTime)) {
      this.error.set('Return time must be after pickup time');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      this.cars.set(
        await this.api.get<Car[]>('/cars/available', {
          city: v.city?.trim(),
          startTime: localInputToIso(v.startTime),
          endTime: localInputToIso(v.endTime),
          minSeats: v.minSeats,
        }),
      );
      this.searched.set(true);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** Pickup chosen with Google Maps: search cars in that city. */
  protected onPickup(route: TripRoute) {
    const place = route.pickup;
    this.pickupPlace.set(place);
    if (place?.city && place.city !== this.form.value.city) {
      this.form.patchValue({ city: place.city });
      this.search();
    }
  }

  protected onMapFailed(message: string) {
    this.toast.error(`${message} Type the city instead.`);
    this.useMap.set(false);
  }

  book(car: Car) {
    const v = this.form.getRawValue();
    const p = this.pickupPlace();
    const queryParams = {
      start: v.startTime,
      end: v.endTime,
      ...(p ? { pickup: p.address, plat: p.point.lat, plng: p.point.lng } : {}),
    };
    if (this.auth.role() === 'customer') {
      this.router.navigate(['/book', car.id], { queryParams });
    } else if (!this.auth.isLoggedIn()) {
      const returnUrl = this.router.createUrlTree(['/book', car.id], { queryParams }).toString();
      this.router.navigate(['/login'], { queryParams: { returnUrl } });
    } else {
      this.error.set('Only customer accounts can book cars.');
    }
  }
}

function nextHour(hoursAhead: number): Date {
  const d = new Date(Date.now() + hoursAhead * 3600_000);
  d.setMinutes(0, 0, 0);
  return d;
}
