import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import type { PanStatus, User } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { StatusBadge } from '../../shared/ui';

@Component({
  selector: 'app-users',
  imports: [FormsModule, DatePipe, StatusBadge],
  template: `
    <h1>Users &amp; PAN verification</h1>
    <div class="card filters">
      <div class="field">
        <label>Role</label>
        <select [(ngModel)]="role" (change)="load()">
          <option value="">All</option>
          <option value="customer">Customers</option>
          <option value="owner">Car owners</option>
        </select>
      </div>
      <div class="field">
        <label>PAN status</label>
        <select [(ngModel)]="pan" (change)="load()">
          <option value="">All</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      <div class="field">
        <label>Search</label>
        <input [(ngModel)]="search" (keyup.enter)="load()" placeholder="Name, email, phone, PAN" />
      </div>
      <button class="btn" (click)="load()">Search</button>
    </div>
    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    <div class="card table-wrap">
      <table class="data">
        <thead>
          <tr><th>User</th><th>Role</th><th>PAN</th><th>Name on PAN</th><th>PAN status</th><th>Joined</th><th>Actions</th></tr>
        </thead>
        <tbody>
          @for (u of users(); track u.id) {
            <tr>
              <td>
                {{ u.name }} @if (!u.isActive) { <app-status value="blocked" /> }<br />
                <small class="muted">{{ u.email }} · {{ u.phone }}</small>
              </td>
              <td>{{ u.role }}</td>
              <td><code>{{ u.pan ?? '—' }}</code></td>
              <td>
                {{ u.panName ?? '—' }}
                @if (u.panName && nameMismatch(u)) { <br /><small class="error-text">differs from account name</small> }
              </td>
              <td>
                <app-status [value]="u.panStatus" />
                @if (u.panRemarks) { <br /><small class="muted">{{ u.panRemarks }}</small> }
              </td>
              <td>{{ u.createdAt | date: 'd MMM y' }}</td>
              <td>
                @if (u.role !== 'admin') {
                  <div class="actions" style="margin: 0">
                    @if (u.panStatus !== 'verified') {
                      <button class="btn btn-success btn-sm" (click)="setPan(u, 'verified')">Verify PAN</button>
                    }
                    @if (u.panStatus !== 'rejected') {
                      <button class="btn btn-danger btn-sm" (click)="setPan(u, 'rejected')">Reject</button>
                    }
                    <button class="btn btn-ghost btn-sm" (click)="toggleActive(u)">{{ u.isActive ? 'Block' : 'Unblock' }}</button>
                  </div>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="empty">No users found.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class UsersPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  /** Optional ?panStatus= from the dashboard link. */
  readonly panStatus = input<string>();

  protected role = '';
  protected pan = '';
  protected search = '';
  protected readonly users = signal<User[]>([]);
  protected readonly error = signal('');

  ngOnInit() {
    this.pan = this.panStatus() ?? '';
    this.load();
  }

  async load() {
    this.error.set('');
    try {
      this.users.set(await this.api.get<User[]>('/admin/users', { role: this.role, panStatus: this.pan, search: this.search.trim() }));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  nameMismatch(u: User): boolean {
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
    return norm(u.panName ?? '') !== norm(u.name);
  }

  async setPan(u: User, status: PanStatus) {
    let remarks: string | null = '';
    if (status === 'rejected') {
      remarks = prompt(`Reason for rejecting ${u.name}'s PAN?`);
      if (remarks === null) return;
    }
    try {
      await this.api.patch(`/admin/users/${u.id}/pan`, { status, ...(remarks ? { remarks } : {}) });
      this.toast.success(`PAN ${status} for ${u.name}`);
      await this.load();
    } catch (e) {
      this.toast.error(errorMessage(e));
    }
  }

  async toggleActive(u: User) {
    if (u.isActive && !confirm(`Block ${u.name}? They will not be able to sign in.`)) return;
    try {
      await this.api.patch(`/admin/users/${u.id}/active`, { isActive: !u.isActive });
      this.toast.success(u.isActive ? `${u.name} blocked` : `${u.name} unblocked`);
      await this.load();
    } catch (e) {
      this.toast.error(errorMessage(e));
    }
  }
}
