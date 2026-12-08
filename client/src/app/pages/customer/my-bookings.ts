import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import type { Booking } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { PriceBreakdownView, StatusBadge } from '../../shared/ui';
import { directionsUrl } from '../../shared/maps-link';

@Component({
  selector: 'app-my-bookings',
  imports: [DatePipe, RouterLink, StatusBadge, PriceBreakdownView],
  template: `
    <div class="page-head">
      <h1>My bookings</h1>
      <a class="btn" routerLink="/">Book another car</a>
    </div>
    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    @if (loaded() && !bookings().length) {
      <div class="card empty">You have no bookings yet.</div>
    }
    @for (b of bookings(); track b.id) {
      <article class="card booking">
        <div class="head">
          <div>
            <h2>{{ b.car?.make }} {{ b.car?.model }} <small class="muted">{{ b.car?.registrationNumber }}</small></h2>
            <div class="muted">{{ b.pickupLocation }} → {{ b.dropLocation }} · <a [href]="mapsUrl(b)" target="_blank" rel="noopener">🗺️ Directions</a></div>
            <div>{{ b.startTime | date: 'EEE d MMM, h:mm a' }} — {{ b.endTime | date: 'EEE d MMM, h:mm a' }}</div>
          </div>
          <app-status [value]="b.status" />
        </div>
        <div class="body">
          <div>
            @if (b.driver; as d) {
              <p><strong>Driver:</strong> {{ d.name }} · 📞 {{ d.phone }}</p>
            } @else if (b.status === 'pending') {
              <p class="muted">Waiting for driver assignment and confirmation.</p>
            }
            @if (b.status === 'cancelled') {
              <p class="muted">Cancelled{{ b.cancelReason ? ': ' + b.cancelReason : '' }}</p>
            }
            @if (b.status === 'pending' || b.status === 'confirmed') {
              <button class="btn btn-danger btn-sm" (click)="cancel(b)">Cancel booking</button>
            }
          </div>
          <div>
            @if (b.bill) {
              <app-price-breakdown [price]="b.bill" label="Final bill" />
            } @else {
              <app-price-breakdown [price]="b.estimate" label="Estimated" [showDetention]="false" />
            }
          </div>
        </div>
      </article>
    }
  `,
  styles: `
    .head { display: flex; justify-content: space-between; gap: 1rem; align-items: start; }
    .head h2 { margin-bottom: 0.25rem; }
    .body { display: grid; grid-template-columns: 1fr 320px; gap: 1.5rem; margin-top: 0.75rem; }
    @media (max-width: 700px) { .body { grid-template-columns: 1fr; } }
  `,
})
export class MyBookingsPage implements OnInit {
  protected readonly mapsUrl = directionsUrl;
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly loaded = signal(false);
  protected readonly error = signal('');

  ngOnInit() {
    this.load();
  }

  async load() {
    try {
      this.bookings.set(await this.api.get<Booking[]>('/bookings'));
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loaded.set(true);
    }
  }

  async cancel(b: Booking) {
    const reason = prompt('Why are you cancelling? (optional)');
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
