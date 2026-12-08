import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/guards';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home').then((m) => m.HomePage), title: 'RentCar - Book a car' },
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/login').then((m) => m.LoginPage), title: 'Sign in' },
  { path: 'register', canActivate: [guestGuard], loadComponent: () => import('./pages/register').then((m) => m.RegisterPage), title: 'Create account' },

  // Customer
  { path: 'book/:carId', canActivate: [roleGuard('customer')], loadComponent: () => import('./pages/customer/book').then((m) => m.BookPage), title: 'Book car' },
  { path: 'my-bookings', canActivate: [roleGuard('customer')], loadComponent: () => import('./pages/customer/my-bookings').then((m) => m.MyBookingsPage), title: 'My bookings' },

  // Car owner
  { path: 'owner/cars', canActivate: [roleGuard('owner')], loadComponent: () => import('./pages/owner/my-cars').then((m) => m.MyCarsPage), title: 'My cars' },
  { path: 'owner/bookings', canActivate: [roleGuard('owner')], loadComponent: () => import('./pages/owner/owner-bookings').then((m) => m.OwnerBookingsPage), title: 'Bookings & earnings' },

  // Admin
  {
    path: 'admin',
    canActivate: [roleGuard('admin')],
    children: [
      { path: '', loadComponent: () => import('./pages/admin/dashboard').then((m) => m.DashboardPage), title: 'Admin dashboard' },
      { path: 'users', loadComponent: () => import('./pages/admin/users').then((m) => m.UsersPage), title: 'Users & PAN' },
      { path: 'cars', loadComponent: () => import('./pages/admin/cars').then((m) => m.AdminCarsPage), title: 'Cars' },
      { path: 'drivers', loadComponent: () => import('./pages/admin/drivers').then((m) => m.DriversPage), title: 'Drivers' },
      { path: 'bookings', loadComponent: () => import('./pages/admin/bookings').then((m) => m.AdminBookingsPage), title: 'Bookings' },
    ],
  },
  { path: '**', redirectTo: '' },
];
