export type Role = 'customer' | 'owner' | 'admin';
export type PanStatus = 'pending' | 'verified' | 'rejected';
export type CarStatus = 'pending' | 'approved' | 'rejected';
export type DriverStatus = 'active' | 'inactive';
export type BookingStatus = 'pending' | 'confirmed' | 'ongoing' | 'completed' | 'cancelled';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  pan?: string;
  panName?: string;
  panStatus: PanStatus;
  panRemarks?: string;
  address?: string;
  city?: string;
  isActive: boolean;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface Car {
  id: string;
  ownerId?: string;
  make: string;
  model: string;
  year: number;
  registrationNumber: string;
  seats: number;
  fuelType: string;
  transmission: string;
  color?: string;
  city: string;
  imageUrl?: string;
  status: CarStatus;
  remarks?: string;
  isAvailable: boolean;
  owner?: Pick<User, 'id' | 'name' | 'phone' | 'email'> | null;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  email?: string;
  licenseNumber: string;
  licenseExpiry: string;
  pan?: string;
  address?: string;
  city?: string;
  experienceYears: number;
  emergencyContact?: string;
  status: DriverStatus;
  notes?: string;
}

export interface PriceBreakdown {
  km: number;
  ratePerKm: number;
  kmCharge: number;
  nights: number;
  nightStayCharge: number;
  delayMinutes: number;
  detentionCharge: number;
  total: number;
  /** Only sent to the car owner and admin. */
  ownerEarning?: number;
  /** Only sent to the admin. */
  platformEarning?: number;
}

export interface Pricing {
  customerRatePerKm: number;
  ownerRatePerKm?: number;
  detentionCharge: number;
  detentionBlockHours: number;
  nightStayCharge: number;
}

export interface Booking {
  id: string;
  customerId: string;
  carId: string;
  ownerId: string;
  driverId?: string;
  pickupLocation: string;
  dropLocation: string;
  pickupPoint?: GeoPoint | null;
  dropPoint?: GeoPoint | null;
  startTime: string;
  endTime: string;
  estimatedKm: number;
  estimate: PriceBreakdown;
  status: BookingStatus;
  startOdometer?: number;
  endOdometer?: number;
  actualStartTime?: string;
  actualEndTime?: string;
  bill?: PriceBreakdown;
  notes?: string;
  cancelReason?: string;
  cancelledBy?: string;
  createdAt: string;
  car?: Car | null;
  driver?: Driver | null;
  customer?: Pick<User, 'id' | 'name' | 'phone' | 'email'> | null;
  owner?: Pick<User, 'id' | 'name' | 'phone' | 'email'> | null;
}

export interface AdminStats {
  customers: number;
  owners: number;
  pendingPan: number;
  cars: number;
  pendingCars: number;
  drivers: number;
  activeDrivers: number;
  bookings: Record<'total' | BookingStatus, number>;
  revenue: { collected: number; ownerPayouts: number; platformEarning: number };
}
