import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import type { Driver } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { StatusBadge } from '../../shared/ui';

@Component({
  selector: 'app-drivers',
  imports: [ReactiveFormsModule, DatePipe, StatusBadge],
  template: `
    <div class="page-head">
      <h1>Drivers</h1>
      <button class="btn" (click)="openForm()">+ Add driver</button>
    </div>
    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    <div class="card table-wrap">
      <table class="data">
        <thead>
          <tr><th>Driver</th><th>License</th><th>City</th><th>Experience</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          @for (d of drivers(); track d.id) {
            <tr>
              <td>
                {{ d.name }}<br />
                <small class="muted">📞 {{ d.phone }}{{ d.email ? ' · ' + d.email : '' }}</small>
              </td>
              <td>
                <code>{{ d.licenseNumber }}</code><br />
                <small [class.error-text]="isExpiring(d)" [class.muted]="!isExpiring(d)">
                  expires {{ d.licenseExpiry | date: 'd MMM y' }}
                </small>
              </td>
              <td>{{ d.city ?? '—' }}</td>
              <td>{{ d.experienceYears }} yrs</td>
              <td><app-status [value]="d.status" /></td>
              <td>
                <div class="actions" style="margin: 0">
                  <button class="btn btn-ghost btn-sm" (click)="openForm(d)">Edit</button>
                  <button class="btn btn-danger btn-sm" (click)="remove(d)">Delete</button>
                </div>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="empty">No drivers yet. Add your first driver.</td></tr>
          }
        </tbody>
      </table>
    </div>

    @if (showForm()) {
      <div class="backdrop" (click)="showForm.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <h2>{{ editing() ? 'Edit driver' : 'Add driver' }}</h2>
          @if (formError()) {
            <div class="alert alert-error">{{ formError() }}</div>
          }
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="form-grid">
              <div class="field"><label>Full name</label><input formControlName="name" /></div>
              <div class="field"><label>Mobile</label><input formControlName="phone" maxlength="10" /></div>
              <div class="field"><label>Email (optional)</label><input formControlName="email" type="email" /></div>
              <div class="field"><label>License number</label><input formControlName="licenseNumber" /></div>
              <div class="field"><label>License expiry</label><input formControlName="licenseExpiry" type="date" /></div>
              <div class="field"><label>PAN (optional)</label><input formControlName="pan" maxlength="10" /></div>
              <div class="field"><label>City</label><input formControlName="city" /></div>
              <div class="field"><label>Experience (years)</label><input formControlName="experienceYears" type="number" min="0" /></div>
              <div class="field"><label>Emergency contact</label><input formControlName="emergencyContact" maxlength="10" /></div>
              <div class="field">
                <label>Status</label>
                <select formControlName="status">
                  <option value="active">active</option>
                  <option value="inactive">inactive</option>
                </select>
              </div>
              <div class="field full"><label>Address</label><input formControlName="address" /></div>
              <div class="field full"><label>Notes</label><textarea rows="2" formControlName="notes"></textarea></div>
            </div>
            <div class="actions">
              <button class="btn" type="submit" [disabled]="busy() || form.invalid">{{ busy() ? 'Saving…' : 'Save' }}</button>
              <button class="btn btn-ghost" type="button" (click)="showForm.set(false)">Cancel</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class DriversPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly drivers = signal<Driver[]>([]);
  protected readonly error = signal('');
  protected readonly showForm = signal(false);
  protected readonly editing = signal<Driver | null>(null);
  protected readonly busy = signal(false);
  protected readonly formError = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', Validators.required],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: [''],
    licenseNumber: ['', Validators.required],
    licenseExpiry: ['', Validators.required],
    pan: [''],
    city: [''],
    experienceYears: [0],
    emergencyContact: [''],
    status: ['active'],
    address: [''],
    notes: [''],
  });

  ngOnInit() {
    this.load();
  }

  async load() {
    try {
      this.drivers.set(await this.api.get<Driver[]>('/admin/drivers'));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  isExpiring(d: Driver): boolean {
    return new Date(d.licenseExpiry).getTime() < Date.now() + 30 * 24 * 3600_000;
  }

  openForm(d?: Driver) {
    this.editing.set(d ?? null);
    this.formError.set('');
    this.form.reset();
    if (d) {
      const blank = (v?: string) => v ?? '';
      this.form.patchValue({
        ...d,
        email: blank(d.email),
        pan: blank(d.pan),
        city: blank(d.city),
        emergencyContact: blank(d.emergencyContact),
        address: blank(d.address),
        notes: blank(d.notes),
        licenseExpiry: d.licenseExpiry.slice(0, 10),
      });
    }
    this.showForm.set(true);
  }

  async save() {
    this.busy.set(true);
    this.formError.set('');
    try {
      const v = this.form.getRawValue();
      const body: Record<string, unknown> = { ...v, experienceYears: Number(v.experienceYears) || 0 };
      // Leave out empty optional fields so the server's validators don't reject "".
      for (const key of ['email', 'pan', 'city', 'emergencyContact', 'address', 'notes']) {
        if (!body[key]) delete body[key];
      }
      const d = this.editing();
      if (d) await this.api.patch(`/admin/drivers/${d.id}`, body);
      else await this.api.post('/admin/drivers', body);
      this.toast.success(d ? 'Driver updated' : 'Driver added');
      this.showForm.set(false);
      await this.load();
    } catch (e) {
      this.formError.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  async remove(d: Driver) {
    if (!confirm(`Delete driver ${d.name}? Consider marking them inactive instead.`)) return;
    try {
      await this.api.delete(`/admin/drivers/${d.id}`);
      this.toast.success('Driver deleted');
      await this.load();
    } catch (e) {
      this.toast.error(errorMessage(e));
    }
  }
}
