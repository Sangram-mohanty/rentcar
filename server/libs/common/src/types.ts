export enum Role {
  CUSTOMER = 'customer',
  OWNER = 'owner',
  ADMIN = 'admin',
}

export enum PanStatus {
  PENDING = 'pending',
  VERIFIED = 'verified',
  REJECTED = 'rejected',
}

export enum CarStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum DriverStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export enum BookingStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  ONGOING = 'ongoing',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

/** Bookings in these states block the car / driver for their time slot. */
export const ACTIVE_BOOKING_STATUSES = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.ONGOING,
];

/** Identity of the signed-in user, forwarded by the gateway to the services. */
export interface AuthUser {
  id: string;
  role: Role;
  name: string;
  email: string;
}

export interface JwtPayload {
  sub: string;
  role: Role;
  name: string;
  email: string;
}
