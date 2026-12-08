import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import type { AdminStats } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <h1>Admin dashboard</h1>
    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    @if (stats(); as s) {
      @if (s.pendingPan || s.pendingCars || s.bookings.pending) {
        <div class="alert">
          Needs attention:
          @if (s.pendingPan) { <a routerLink="/admin/users" [queryParams]="{ panStatus: 'pending' }">{{ s.pendingPan }} PAN to verify</a> · }
          @if (s.pendingCars) { <a routerLink="/admin/cars">{{ s.pendingCars }} cars to approve</a> · }
          @if (s.bookings.pending) { <a routerLink="/admin/bookings">{{ s.bookings.pending }} bookings need a driver</a> }
        </div>
      }
      <h2>Revenue (completed trips)</h2>
      <div class="stats">
        <div class="stat"><div class="value">{{ s.revenue.collected | currency: 'INR' : 'symbol' : '1.0-0' }}</div><div class="label">Collected from customers</div></div>
        <div class="stat"><div class="value">{{ s.revenue.ownerPayouts | currency: 'INR' : 'symbol' : '1.0-0' }}</div><div class="label">Owed to car owners</div></div>
        <div class="stat"><div class="value">{{ s.revenue.platformEarning | currency: 'INR' : 'symbol' : '1.0-0' }}</div><div class="label">Platform earning</div></div>
      </div>
      <h2 style="margin-top: 1.5rem">Bookings</h2>
      <div class="stats">
        <div class="stat"><div class="value">{{ s.bookings.total }}</div><div class="label">Total</div></div>
        <div class="stat"><div class="value">{{ s.bookings.pending }}</div><div class="label">Pending</div></div>
        <div class="stat"><div class="value">{{ s.bookings.confirmed }}</div><div class="label">Confirmed</div></div>
        <div class="stat"><div class="value">{{ s.bookings.ongoing }}</div><div class="label">Ongoing</div></div>
        <div class="stat"><div class="value">{{ s.bookings.completed }}</div><div class="label">Completed</div></div>
        <div class="stat"><div class="value">{{ s.bookings.cancelled }}</div><div class="label">Cancelled</div></div>
      </div>
      <h2 style="margin-top: 1.5rem">Platform</h2>
      <div class="stats">
        <div class="stat"><div class="value">{{ s.customers }}</div><div class="label">Customers</div></div>
        <div class="stat"><div class="value">{{ s.owners }}</div><div class="label">Car owners</div></div>
        <div class="stat"><div class="value">{{ s.cars }}</div><div class="label">Cars ({{ s.pendingCars }} pending)</div></div>
        <div class="stat"><div class="value">{{ s.drivers }}</div><div class="label">Drivers ({{ s.activeDrivers }} active)</div></div>
      </div>
    }
  `,
})
export class DashboardPage implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly stats = signal<AdminStats | null>(null);
  protected readonly error = signal('');

  async ngOnInit() {
    try {
      this.stats.set(await this.api.get<AdminStats>('/admin/stats'));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
