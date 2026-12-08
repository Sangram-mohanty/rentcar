import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from './api.service';
import type { AuthResponse, Role, User } from './models';

const TOKEN_KEY = 'rentcar.token';
const USER_KEY = 'rentcar.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly _user = signal<User | null>(readStoredUser());
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);
  readonly role = computed<Role | null>(() => this._user()?.role ?? null);

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  async login(email: string, password: string): Promise<User> {
    return this.store(await this.api.post<AuthResponse>('/auth/login', { email, password }));
  }

  async register(data: Record<string, unknown>): Promise<User> {
    return this.store(await this.api.post<AuthResponse>('/auth/register', data));
  }

  /** Reloads the profile (e.g. to see if the admin verified the PAN). */
  async refresh(): Promise<void> {
    if (!this.token) return;
    const user = await this.api.get<User>('/auth/me');
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this._user.set(user);
  }

  logout(redirect = true): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._user.set(null);
    if (redirect) this.router.navigateByUrl('/login');
  }

  /** Where each role lands after signing in. */
  homeFor(role: Role | null): string {
    if (role === 'admin') return '/admin';
    if (role === 'owner') return '/owner/cars';
    return '/';
  }

  private store(res: AuthResponse): User {
    localStorage.setItem(TOKEN_KEY, res.accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this._user.set(res.user);
    return res.user;
  }
}

function readStoredUser(): User | null {
  try {
    return localStorage.getItem(TOKEN_KEY) ? (JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') as User) : null;
  } catch {
    return null;
  }
}
