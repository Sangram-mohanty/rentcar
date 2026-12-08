import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import type { Car, CarStatus } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { StatusBadge } from '../../shared/ui';

@Component({
  selector: 'app-admin-cars',
  imports: [FormsModule, StatusBadge],
  template: `
    <div class="page-head">
      <h1>Cars</h1>
      <select [(ngModel)]="status" (change)="load()">
        <option value="">All cars</option>
        <option value="pending">Pending approval</option>
        <option value="approved">Approved</option>
        <option value="rejected">Rejected</option>
      </select>
    </div>
    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    <div class="card table-wrap">
      <table class="data">
        <thead>
          <tr><th>Car</th><th>Registration</th><th>Details</th><th>Owner</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody>
          @for (c of cars(); track c.id) {
            <tr>
              <td>{{ c.make }} {{ c.model }} ({{ c.year }})</td>
              <td><code>{{ c.registrationNumber }}</code></td>
              <td>
                {{ c.seats }} seats · {{ c.fuelType }} · {{ c.transmission }}<br />
                <small class="muted">📍 {{ c.city }} {{ c.isAvailable ? '' : '· paused by owner' }}</small>
              </td>
              <td>{{ c.owner?.name ?? '—' }}<br /><small class="muted">{{ c.owner?.phone }}</small></td>
              <td>
                <app-status [value]="c.status" />
                @if (c.remarks) { <br /><small class="muted">{{ c.remarks }}</small> }
              </td>
              <td>
                <div class="actions" style="margin: 0">
                  @if (c.status !== 'approved') {
                    <button class="btn btn-success btn-sm" (click)="setStatus(c, 'approved')">Approve</button>
                  }
                  @if (c.status !== 'rejected') {
                    <button class="btn btn-danger btn-sm" (click)="setStatus(c, 'rejected')">Reject</button>
                  }
                </div>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="empty">No cars found.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AdminCarsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected status = 'pending';
  protected readonly cars = signal<Car[]>([]);
  protected readonly error = signal('');

  ngOnInit() {
    this.load();
  }

  async load() {
    try {
      this.cars.set(await this.api.get<Car[]>('/admin/cars', { status: this.status }));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  async setStatus(c: Car, status: CarStatus) {
    let remarks: string | null = '';
    if (status === 'rejected') {
      remarks = prompt(`Reason for rejecting ${c.make} ${c.model}?`);
      if (remarks === null) return;
    }
    try {
      await this.api.patch(`/admin/cars/${c.id}/status`, { status, ...(remarks ? { remarks } : {}) });
      this.toast.success(`${c.make} ${c.model} ${status}`);
      await this.load();
    } catch (e) {
      this.toast.error(errorMessage(e));
    }
  }
}
