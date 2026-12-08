import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import type { Booking, Driver } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { PriceBreakdownView, StatusBadge, localInputToIso, toLocalInput } from '../../shared/ui';
import { directionsUrl } from '../../shared/maps-link';

type Action = 'assign' | 'start' | 'complete';

@Component({
  selector: 'app-admin-bookings',
  imports: [FormsModule, DatePipe, StatusBadge, PriceBreakdownView],
  template: `
    <div class="page-head">
      <h1>Bookings</h1>
      <select [(ngModel)]="status" (change)="load()">
        <option value="">All bookings</option>
        <option value="pending">Pending (needs driver)</option>
        <option value="confirmed">Confirmed</option>
        <option value="ongoing">Ongoing</option>
        <option value="completed">Completed</option>
        <option value="cancelled">Cancelled</option>
      </select>
    </div>
    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    <div class="card table-wrap">
      <table class="data">
        <thead>
          <tr><th>Trip</th><th>Car / Owner</th><th>Customer</th><th>Driver</th><th>Status</th><th>Amount</th><th>Actions</th></tr>
        </thead>
        <tbody>
          @for (b of bookings(); track b.id) {
            <tr>
              <td>
                {{ b.startTime | date: 'd MMM, h:mm a' }}<br />→ {{ b.endTime | date: 'd MMM, h:mm a' }}<br />
                <small class="muted">{{ b.pickupLocation }} → {{ b.dropLocation }}</small><br />
                <small><a [href]="mapsUrl(b)" target="_blank" rel="noopener">🗺️ Directions</a></small>
              </td>
              <td>
                {{ b.car?.make }} {{ b.car?.model }}<br /><small class="muted">{{ b.car?.registrationNumber }}</small><br />
                <small>{{ b.owner?.name }} · {{ b.owner?.phone }}</small>
              </td>
              <td>{{ b.customer?.name }}<br /><small class="muted">{{ b.customer?.phone }}</small></td>
              <td>
                @if (b.driver; as d) { {{ d.name }}<br /><small class="muted">{{ d.phone }}</small> } @else { <span class="muted">—</span> }
              </td>
              <td><app-status [value]="b.status" /></td>
              <td>
                @if (b.bill) { <strong>₹{{ b.bill.total }}</strong><br /><small class="muted">final</small> }
                @else { ₹{{ b.estimate.total }}<br /><small class="muted">est. {{ b.estimatedKm }} km</small> }
              </td>
              <td>
                <div class="actions" style="margin: 0">
                  @if (b.status === 'pending' || b.status === 'confirmed') {
                    <button class="btn btn-sm" (click)="open('assign', b)">{{ b.driver ? 'Change driver' : 'Assign driver' }}</button>
                  }
                  @if (b.status === 'confirmed') {
                    <button class="btn btn-success btn-sm" (click)="open('start', b)">Start trip</button>
                  }
                  @if (b.status === 'ongoing') {
                    <button class="btn btn-success btn-sm" (click)="open('complete', b)">Complete trip</button>
                  }
                  @if (b.status === 'completed' && b.bill) {
                    <button class="btn btn-ghost btn-sm" (click)="showBill.set(b)">View bill</button>
                  }
                  @if (b.status === 'pending' || b.status === 'confirmed' || b.status === 'ongoing') {
                    <button class="btn btn-danger btn-sm" (click)="cancel(b)">Cancel</button>
                  }
                </div>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="empty">No bookings found.</td></tr>
          }
        </tbody>
      </table>
    </div>

    @if (action(); as a) {
      <div class="backdrop" (click)="close()">
        <div class="modal" (click)="$event.stopPropagation()">
          @let b = selected()!;
          <h2>
            @switch (a) {
              @case ('assign') { Assign driver }
              @case ('start') { Start trip }
              @case ('complete') { Complete trip }
            }
            — {{ b.car?.make }} {{ b.car?.model }}
          </h2>
          @if (formError()) {
            <div class="alert alert-error">{{ formError() }}</div>
          }
          @switch (a) {
            @case ('assign') {
              <div class="field">
                <label>Active driver</label>
                <select [(ngModel)]="driverId">
                  <option value="">Select a driver</option>
                  @for (d of activeDrivers(); track d.id) {
                    <option [value]="d.id">{{ d.name }} · {{ d.city ?? '' }} · {{ d.experienceYears }} yrs</option>
                  }
                </select>
                <span class="hint">Drivers with another trip at the same time will be refused.</span>
              </div>
            }
            @case ('start') {
              <div class="field">
                <label>Odometer reading at pickup (km)</label>
                <input type="number" min="0" [(ngModel)]="startOdometer" />
              </div>
            }
            @case ('complete') {
              <div class="form-grid">
                <div class="field">
                  <label>Odometer at return (km)</label>
                  <input type="number" [min]="b.startOdometer ?? 0" [(ngModel)]="endOdometer" />
                  <span class="hint">Start reading: {{ b.startOdometer }} km</span>
                </div>
                <div class="field">
                  <label>Actual return time</label>
                  <input type="datetime-local" [(ngModel)]="returnTime" />
                  <span class="hint">Scheduled: {{ b.endTime | date: 'd MMM, h:mm a' }}</span>
                </div>
              </div>
            }
          }
          <div class="actions">
            <button class="btn" [disabled]="busy()" (click)="submit()">{{ busy() ? 'Saving…' : 'Confirm' }}</button>
            <button class="btn btn-ghost" (click)="close()">Close</button>
          </div>
        </div>
      </div>
    }

    @if (showBill(); as b) {
      <div class="backdrop" (click)="showBill.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <h2>Bill — {{ b.car?.make }} {{ b.car?.model }} · {{ b.customer?.name }}</h2>
          <p class="muted">
            {{ b.actualStartTime | date: 'd MMM, h:mm a' }} → {{ b.actualEndTime | date: 'd MMM, h:mm a' }}
            · odometer {{ b.startOdometer }} → {{ b.endOdometer }}
          </p>
          <app-price-breakdown [price]="b.bill!" label="Customer pays" [showEarnings]="true" />
          <div class="actions"><button class="btn btn-ghost" (click)="showBill.set(null)">Close</button></div>
        </div>
      </div>
    }
  `,
})
export class AdminBookingsPage implements OnInit {
  protected readonly mapsUrl = directionsUrl;
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected status = '';
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly drivers = signal<Driver[]>([]);
  protected readonly activeDrivers = computed(() => this.drivers().filter((d) => d.status === 'active'));
  protected readonly error = signal('');

  protected readonly action = signal<Action | null>(null);
  protected readonly selected = signal<Booking | null>(null);
  protected readonly showBill = signal<Booking | null>(null);
  protected readonly busy = signal(false);
  protected readonly formError = signal('');
  protected driverId = '';
  protected startOdometer: number | null = null;
  protected endOdometer: number | null = null;
  protected returnTime = '';

  ngOnInit() {
    this.load();
  }

  async load() {
    try {
      this.bookings.set(await this.api.get<Booking[]>('/admin/bookings', { status: this.status }));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  async open(action: Action, b: Booking) {
    this.selected.set(b);
    this.formError.set('');
    this.driverId = b.driverId ?? '';
    this.startOdometer = null;
    this.endOdometer = null;
    this.returnTime = toLocalInput(new Date());
    if (action === 'assign') {
      try {
        this.drivers.set(await this.api.get<Driver[]>('/admin/drivers'));
      } catch (e) {
        this.toast.error(errorMessage(e));
        return;
      }
    }
    this.action.set(action);
  }

  close() {
    this.action.set(null);
  }

  async submit() {
    const b = this.selected()!;
    this.busy.set(true);
    this.formError.set('');
    try {
      switch (this.action()) {
        case 'assign':
          if (!this.driverId) throw new Error('Select a driver');
          await this.api.patch(`/admin/bookings/${b.id}/assign-driver`, { driverId: this.driverId });
          this.toast.success('Driver assigned, booking confirmed');
          break;
        case 'start':
          if (this.startOdometer === null) throw new Error('Enter the odometer reading');
          await this.api.patch(`/admin/bookings/${b.id}/start`, { startOdometer: Number(this.startOdometer) });
          this.toast.success('Trip started');
          break;
        case 'complete': {
          if (this.endOdometer === null) throw new Error('Enter the odometer reading');
          const done = await this.api.patch<Booking>(`/admin/bookings/${b.id}/complete`, {
            endOdometer: Number(this.endOdometer),
            actualEndTime: localInputToIso(this.returnTime),
          });
          this.toast.success(`Trip completed. Bill: ₹${done.bill?.total}`);
          this.showBill.set({ ...b, ...done });
          break;
        }
      }
      this.close();
      await this.load();
    } catch (e) {
      this.formError.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  async cancel(b: Booking) {
    const reason = prompt('Reason for cancelling this booking?');
    if (reason === null) return;
    try {
      await this.api.patch(`/bookings/${b.id}/cancel`, reason ? { reason } : {});
      this.toast.success('Booking cancelled');
      await this.load();
    } catch (e) {
      this.toast.error(errorMessage(e));
    }
  }
}
