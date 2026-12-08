import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ApiService, errorMessage } from '../../core/api.service';
import type { Booking } from '../../core/models';
import { StatusBadge } from '../../shared/ui';
import { directionsUrl } from '../../shared/maps-link';

@Component({
  selector: 'app-owner-bookings',
  imports: [DatePipe, CurrencyPipe, StatusBadge],
  template: `
    <h1>Bookings &amp; earnings</h1>
    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    <div class="stats">
      <div class="stat">
        <div class="value">{{ earnings() | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
        <div class="label">Total earned (completed trips)</div>
      </div>
      <div class="stat">
        <div class="value">{{ km() }} km</div>
        <div class="label">Driven on completed trips</div>
      </div>
      <div class="stat">
        <div class="value">{{ upcoming() }}</div>
        <div class="label">Upcoming / ongoing bookings</div>
      </div>
    </div>

    <div class="card table-wrap" style="margin-top: 1rem">
      <table class="data">
        <thead>
          <tr>
            <th>Car</th><th>Customer</th><th>Trip</th><th>Status</th><th>Km</th><th>Your earning</th>
          </tr>
        </thead>
        <tbody>
          @for (b of bookings(); track b.id) {
            <tr>
              <td>{{ b.car?.make }} {{ b.car?.model }}<br /><small class="muted">{{ b.car?.registrationNumber }}</small></td>
              <td>{{ b.customer?.name }}</td>
              <td>
                {{ b.startTime | date: 'd MMM, h:mm a' }} → {{ b.endTime | date: 'd MMM, h:mm a' }}<br />
                <small class="muted">{{ b.pickupLocation }} → {{ b.dropLocation }}</small><br />
                <small><a [href]="mapsUrl(b)" target="_blank" rel="noopener">🗺️ Directions</a></small>
              </td>
              <td><app-status [value]="b.status" /></td>
              <td>{{ b.bill ? b.bill.km : '~' + b.estimatedKm }}</td>
              <td>
                @if (b.bill) {
                  <strong>{{ b.bill.ownerEarning | currency: 'INR' : 'symbol' : '1.0-2' }}</strong>
                } @else if (b.status !== 'cancelled') {
                  <span class="muted">~{{ b.estimate.ownerEarning | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                } @else {
                  —
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="empty">No bookings for your cars yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class OwnerBookingsPage implements OnInit {
  protected readonly mapsUrl = directionsUrl;
  private readonly api = inject(ApiService);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly error = signal('');

  private readonly completed = computed(() => this.bookings().filter((b) => b.status === 'completed' && b.bill));
  protected readonly earnings = computed(() => this.completed().reduce((sum, b) => sum + (b.bill?.ownerEarning ?? 0), 0));
  protected readonly km = computed(() => this.completed().reduce((sum, b) => sum + (b.bill?.km ?? 0), 0));
  protected readonly upcoming = computed(
    () => this.bookings().filter((b) => ['pending', 'confirmed', 'ongoing'].includes(b.status)).length,
  );

  async ngOnInit() {
    try {
      this.bookings.set(await this.api.get<Booking[]>('/bookings'));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
