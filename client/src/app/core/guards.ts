import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthService } from './auth.service';
import type { Role } from './models';

/** Allows the route only for signed-in users with one of the given roles. */
export function roleGuard(...roles: Role[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const role = auth.role();
    if (!role) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    if (roles.length && !roles.includes(role)) return router.createUrlTree([auth.homeFor(role)]);
    return true;
  };
}

/** Keeps signed-in users away from the login / register pages. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? inject(Router).createUrlTree([auth.homeFor(auth.role())]) : true;
};
