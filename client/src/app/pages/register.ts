import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';

/** Same rule as the server: 5 letters (4th = holder type), 4 digits, 1 letter. */
const PAN_PATTERN = /^[A-Z]{3}[ABCFGHLJPT][A-Z][0-9]{4}[A-Z]$/;

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="card auth-card">
      <h1>Create your account</h1>
      @if (error()) {
        <div class="alert alert-error">{{ error() }}</div>
      }
      <form [formGroup]="form" (ngSubmit)="submit()">
        <div class="role-toggle">
          <label [class.selected]="form.value.role === 'customer'">
            <input type="radio" formControlName="role" value="customer" /> I want to rent a car
          </label>
          <label [class.selected]="form.value.role === 'owner'">
            <input type="radio" formControlName="role" value="owner" /> I own a car to list
          </label>
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="name">Full name</label>
            <input id="name" formControlName="name" autocomplete="name" />
          </div>
          <div class="field">
            <label for="phone">Mobile number</label>
            <input id="phone" formControlName="phone" maxlength="10" inputmode="numeric" autocomplete="tel" />
            @if (invalid('phone')) {
              <span class="error-text">Enter a 10 digit mobile number</span>
            }
          </div>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" type="email" formControlName="email" autocomplete="email" />
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input id="password" type="password" formControlName="password" autocomplete="new-password" />
            <span class="hint">At least 8 characters, with letters and numbers</span>
          </div>

          <div class="field full section">PAN card details</div>
          <div class="field">
            <label for="pan">PAN number</label>
            <input id="pan" formControlName="pan" maxlength="10" (input)="upperPan()" placeholder="ABCPE1234F" />
            @if (invalid('pan')) {
              <span class="error-text">PAN must look like ABCPE1234F</span>
            }
          </div>
          <div class="field">
            <label for="panName">Name on PAN card</label>
            <input id="panName" formControlName="panName" />
          </div>
          <div class="field">
            <label for="city">City</label>
            <input id="city" formControlName="city" />
          </div>
          <div class="field full">
            <label for="address">Address</label>
            <input id="address" formControlName="address" />
          </div>
        </div>
        <p class="hint">
          Your PAN is checked by our team before your first {{ form.value.role === 'owner' ? 'payout' : 'booking' }}.
        </p>
        <div class="actions">
          <button class="btn" type="submit" [disabled]="busy()">{{ busy() ? 'Creating account…' : 'Create account' }}</button>
          <span class="muted">Already registered? <a routerLink="/login">Sign in</a></span>
        </div>
      </form>
    </div>
  `,
  styles: `
    .role-toggle { display: flex; gap: 0.75rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .role-toggle label { flex: 1; border: 1px solid #cbd5e1; border-radius: 8px; padding: 0.75rem; cursor: pointer; font-weight: 600; }
    .role-toggle label.selected { border-color: #2563eb; background: #eff6ff; }
    .section { font-weight: 700; margin-top: 0.5rem; border-top: 1px solid #e2e8f0; padding-top: 0.75rem; }
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    role: ['customer' as 'customer' | 'owner', Validators.required],
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)]],
    pan: ['', [Validators.required, Validators.pattern(PAN_PATTERN)]],
    panName: ['', [Validators.required, Validators.minLength(2)]],
    city: [''],
    address: [''],
  });

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  protected upperPan() {
    const c = this.form.controls.pan;
    c.setValue(c.value.replace(/\s+/g, '').toUpperCase(), { emitEvent: false });
  }

  async submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Please fill all required fields correctly.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const value = this.form.getRawValue();
      const payload: Record<string, unknown> = { ...value };
      if (!value.city) delete payload['city'];
      if (!value.address) delete payload['address'];
      const user = await this.auth.register(payload);
      this.toast.success('Welcome! Your PAN will be verified shortly.');
      await this.router.navigateByUrl(this.auth.homeFor(user.role));
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
