import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import type { Car } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { StatusBadge } from '../../shared/ui';

@Component({
  selector: 'app-my-cars',
  imports: [ReactiveFormsModule, StatusBadge],
  template: `
    <div class="page-head">
      <h1>My cars</h1>
      <button class="btn" (click)="openForm()">+ Add a car</button>
    </div>

    @if (auth.user(); as u) {
      @if (u.panStatus !== 'verified') {
        <div class="alert" [class.alert-error]="u.panStatus === 'rejected'">
          PAN status: <strong>{{ u.panStatus }}</strong>.
          {{ u.panStatus === 'rejected' ? 'Please contact support.' : 'Our team will verify it before your first payout.' }}
        </div>
      }
    }
    <div class="alert alert-info">
      New cars are reviewed by the admin before customers can book them. You earn per km driven on every completed trip.
    </div>

    @if (loaded() && !cars().length) {
      <div class="card empty">You haven't added any cars yet.</div>
    }
    <div class="grid">
      @for (car of cars(); track car.id) {
        <article class="card">
          <div class="row">
            <h2>{{ car.make }} {{ car.model }}</h2>
            <app-status [value]="car.status" />
          </div>
          <div class="muted">{{ car.registrationNumber }} · {{ car.year }}</div>
          <div class="specs">
            <span class="chip">{{ car.seats }} seats</span>
            <span class="chip">{{ car.fuelType }}</span>
            <span class="chip">{{ car.transmission }}</span>
            <span class="chip">📍 {{ car.city }}</span>
          </div>
          @if (car.remarks) {
            <p class="muted">Admin note: {{ car.remarks }}</p>
          }
          <div class="actions">
            <button class="btn btn-ghost btn-sm" (click)="openForm(car)">Edit</button>
            <button class="btn btn-sm" [class.btn-danger]="car.isAvailable" [class.btn-success]="!car.isAvailable"
                    (click)="toggleAvailability(car)">
              {{ car.isAvailable ? 'Pause listing' : 'Resume listing' }}
            </button>
          </div>
        </article>
      }
    </div>

    @if (showForm()) {
      <div class="backdrop" (click)="closeForm()">
        <div class="modal" (click)="$event.stopPropagation()">
          <h2>{{ editing() ? 'Edit car' : 'Add a car' }}</h2>
          @if (formError()) {
            <div class="alert alert-error">{{ formError() }}</div>
          }
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="form-grid">
              <div class="field"><label>Make</label><input formControlName="make" placeholder="Maruti" /></div>
              <div class="field"><label>Model</label><input formControlName="model" placeholder="Ertiga" /></div>
              <div class="field"><label>Year</label><input type="number" formControlName="year" /></div>
              <div class="field">
                <label>Registration no.</label>
                <input formControlName="registrationNumber" placeholder="OD02AB1234" />
              </div>
              <div class="field"><label>Seats</label><input type="number" formControlName="seats" /></div>
              <div class="field">
                <label>Fuel</label>
                <select formControlName="fuelType">
                  @for (f of fuels; track f) { <option [value]="f">{{ f }}</option> }
                </select>
              </div>
              <div class="field">
                <label>Transmission</label>
                <select formControlName="transmission">
                  <option value="manual">manual</option>
                  <option value="automatic">automatic</option>
                </select>
              </div>
              <div class="field"><label>Colour</label><input formControlName="color" /></div>
              <div class="field"><label>City</label><input formControlName="city" /></div>
              <div class="field full"><label>Photo URL (optional)</label><input formControlName="imageUrl" placeholder="https://…" /></div>
            </div>
            @if (editing()) {
              <p class="hint">Changing make, model, year or registration sends the car back for admin approval.</p>
            }
            <div class="actions">
              <button class="btn" type="submit" [disabled]="busy() || form.invalid">{{ busy() ? 'Saving…' : 'Save' }}</button>
              <button class="btn btn-ghost" type="button" (click)="closeForm()">Cancel</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .row { display: flex; justify-content: space-between; align-items: start; gap: 0.5rem; }
    .row h2 { margin: 0; }
  `,
})
export class MyCarsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly fuels = ['petrol', 'diesel', 'cng', 'electric', 'hybrid'];
  protected readonly cars = signal<Car[]>([]);
  protected readonly loaded = signal(false);
  protected readonly showForm = signal(false);
  protected readonly editing = signal<Car | null>(null);
  protected readonly busy = signal(false);
  protected readonly formError = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    make: ['', Validators.required],
    model: ['', Validators.required],
    year: [new Date().getFullYear(), [Validators.required, Validators.min(2000)]],
    registrationNumber: ['', Validators.required],
    seats: [5, [Validators.required, Validators.min(2)]],
    fuelType: ['petrol', Validators.required],
    transmission: ['manual', Validators.required],
    color: [''],
    city: [this.auth.user()?.city ?? '', Validators.required],
    imageUrl: [''],
  });

  ngOnInit() {
    this.load();
    this.auth.refresh().catch(() => undefined);
  }

  async load() {
    try {
      this.cars.set(await this.api.get<Car[]>('/owner/cars'));
    } catch (e) {
      this.toast.error(errorMessage(e));
    } finally {
      this.loaded.set(true);
    }
  }

  openForm(car?: Car) {
    this.editing.set(car ?? null);
    this.formError.set('');
    this.form.reset();
    if (car) {
      this.form.patchValue({ ...car, color: car.color ?? '', imageUrl: car.imageUrl ?? '' });
    }
    this.showForm.set(true);
  }

  closeForm() {
    this.showForm.set(false);
  }

  async save() {
    this.busy.set(true);
    this.formError.set('');
    try {
      const v = this.form.getRawValue();
      const body: Record<string, unknown> = { ...v, year: Number(v.year), seats: Number(v.seats) };
      if (!v.color) delete body['color'];
      if (!v.imageUrl) delete body['imageUrl'];
      const car = this.editing();
      if (car) {
        await this.api.patch(`/owner/cars/${car.id}`, body);
        this.toast.success('Car updated');
      } else {
        await this.api.post('/owner/cars', body);
        this.toast.success('Car added. It will be visible to customers once approved.');
      }
      this.showForm.set(false);
      await this.load();
    } catch (e) {
      this.formError.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  async toggleAvailability(car: Car) {
    try {
      await this.api.patch(`/owner/cars/${car.id}`, { isAvailable: !car.isAvailable });
      await this.load();
    } catch (e) {
      this.toast.error(errorMessage(e));
    }
  }
}
