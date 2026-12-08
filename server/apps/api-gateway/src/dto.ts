import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsMongoId,
  IsNumber,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CarStatus, DriverStatus, PanStatus, PAN_REGEX, Role } from '../../../libs/common/src/index.js';

/** "May be left out, but not null" - unlike @IsOptional(), which also lets null through. */
const Optional = () => ValidateIf((_obj, value) => value !== undefined);

/** Uppercases and strips spaces (PAN, registration numbers). */
const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\s+/g, '').toUpperCase() : value;

const PHONE_REGEX = /^[6-9]\d{9}$/;

// ---------- Auth ----------

export class RegisterDto {
  @IsString() @MinLength(2) @MaxLength(80)
  name: string;

  @IsEmail()
  email: string;

  @Matches(PHONE_REGEX, { message: 'Phone must be a valid 10 digit Indian mobile number' })
  phone: string;

  @IsString() @MinLength(8) @MaxLength(72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: 'Password must contain letters and numbers' })
  password: string;

  @IsIn([Role.CUSTOMER, Role.OWNER], { message: 'Role must be customer or owner' })
  role: Role.CUSTOMER | Role.OWNER;

  @Transform(upper)
  @Matches(PAN_REGEX, { message: 'PAN must look like ABCPE1234F (5 letters, 4 digits, 1 letter)' })
  pan: string;

  @IsString() @MinLength(2) @MaxLength(80)
  panName: string;

  @Optional() @IsString() @MaxLength(250)
  address?: string;

  @Optional() @IsString() @MaxLength(60)
  city?: string;
}

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString() @MinLength(1)
  password: string;
}

// ---------- Admin: users ----------

export class PanStatusDto {
  @IsIn(Object.values(PanStatus))
  status: PanStatus;

  @Optional() @IsString() @MaxLength(250)
  remarks?: string;
}

export class ActiveDto {
  @IsBoolean()
  isActive: boolean;
}

// ---------- Cars ----------

const FUEL = ['petrol', 'diesel', 'cng', 'electric', 'hybrid'];
const TRANSMISSION = ['manual', 'automatic'];
const REG_NO = /^[A-Z]{2}[ -]?\d{1,2}[ -]?[A-Z]{0,3}[ -]?\d{4}$/i;

export class CreateCarDto {
  @IsString() @MinLength(2) @MaxLength(40)
  make: string;

  @IsString() @MinLength(1) @MaxLength(40)
  model: string;

  @Type(() => Number) @IsInt() @Min(2000) @Max(new Date().getFullYear() + 1)
  year: number;

  @Transform(upper)
  @Matches(REG_NO, { message: 'Registration number must look like OD02AB1234' })
  registrationNumber: string;

  @Type(() => Number) @IsInt() @Min(2) @Max(20)
  seats: number;

  @IsIn(FUEL)
  fuelType: string;

  @IsIn(TRANSMISSION)
  transmission: string;

  @Optional() @IsString() @MaxLength(30)
  color?: string;

  @IsString() @MinLength(2) @MaxLength(60)
  city: string;

  @Optional() @IsUrl()
  imageUrl?: string;
}

export class UpdateCarDto {
  @Optional() @IsString() @MinLength(2) @MaxLength(40)
  make?: string;

  @Optional() @IsString() @MinLength(1) @MaxLength(40)
  model?: string;

  @Optional() @Type(() => Number) @IsInt() @Min(2000) @Max(new Date().getFullYear() + 1)
  year?: number;

  @Transform(upper)
  @Optional() @Matches(REG_NO, { message: 'Registration number must look like OD02AB1234' })
  registrationNumber?: string;

  @Optional() @Type(() => Number) @IsInt() @Min(2) @Max(20)
  seats?: number;

  @Optional() @IsIn(FUEL)
  fuelType?: string;

  @Optional() @IsIn(TRANSMISSION)
  transmission?: string;

  @Optional() @IsString() @MaxLength(30)
  color?: string;

  @Optional() @IsString() @MinLength(2) @MaxLength(60)
  city?: string;

  @Optional() @IsUrl()
  imageUrl?: string;

  @Optional() @IsBoolean()
  isAvailable?: boolean;
}

export class CarStatusDto {
  @IsIn(Object.values(CarStatus))
  status: CarStatus;

  @Optional() @IsString() @MaxLength(250)
  remarks?: string;
}

export class AvailableCarsQuery {
  @IsDateString()
  startTime: string;

  @IsDateString()
  endTime: string;

  @Optional() @IsString() @MaxLength(60)
  city?: string;

  @Optional() @Type(() => Number) @IsInt() @Min(1)
  minSeats?: number;
}

// ---------- Drivers ----------

export class CreateDriverDto {
  @IsString() @MinLength(2) @MaxLength(80)
  name: string;

  @Matches(PHONE_REGEX, { message: 'Phone must be a valid 10 digit Indian mobile number' })
  phone: string;

  @Optional() @IsEmail()
  email?: string;

  @IsString() @MinLength(5) @MaxLength(20)
  licenseNumber: string;

  @IsDateString()
  licenseExpiry: string;

  @Transform(upper)
  @Optional() @Matches(PAN_REGEX, { message: 'PAN must look like ABCPE1234F' })
  pan?: string;

  @Optional() @IsString() @MaxLength(250)
  address?: string;

  @Optional() @IsString() @MaxLength(60)
  city?: string;

  @Optional() @Type(() => Number) @IsInt() @Min(0) @Max(60)
  experienceYears?: number;

  @Optional() @Matches(PHONE_REGEX, { message: 'Emergency contact must be a valid mobile number' })
  emergencyContact?: string;

  @Optional() @IsIn(Object.values(DriverStatus))
  status?: DriverStatus;

  @Optional() @IsString() @MaxLength(500)
  notes?: string;
}

export class UpdateDriverDto {
  @Optional() @IsString() @MinLength(2) @MaxLength(80)
  name?: string;

  @Optional() @Matches(PHONE_REGEX, { message: 'Phone must be a valid 10 digit Indian mobile number' })
  phone?: string;

  @Optional() @IsEmail()
  email?: string;

  @Optional() @IsString() @MinLength(5) @MaxLength(20)
  licenseNumber?: string;

  @Optional() @IsDateString()
  licenseExpiry?: string;

  @Transform(upper)
  @Optional() @Matches(PAN_REGEX, { message: 'PAN must look like ABCPE1234F' })
  pan?: string;

  @Optional() @IsString() @MaxLength(250)
  address?: string;

  @Optional() @IsString() @MaxLength(60)
  city?: string;

  @Optional() @Type(() => Number) @IsInt() @Min(0) @Max(60)
  experienceYears?: number;

  @Optional() @Matches(PHONE_REGEX, { message: 'Emergency contact must be a valid mobile number' })
  emergencyContact?: string;

  @Optional() @IsIn(Object.values(DriverStatus))
  status?: DriverStatus;

  @Optional() @IsString() @MaxLength(500)
  notes?: string;
}

// ---------- Bookings ----------

export class EstimateDto {
  @Type(() => Number) @IsNumber() @Min(1) @Max(10000)
  estimatedKm: number;

  @IsDateString()
  startTime: string;

  @IsDateString()
  endTime: string;
}

/** A point picked on Google Maps. */
export class GeoPointDto {
  @Type(() => Number) @IsNumber() @Min(-90) @Max(90)
  lat: number;

  @Type(() => Number) @IsNumber() @Min(-180) @Max(180)
  lng: number;
}

export class CreateBookingDto extends EstimateDto {
  @IsMongoId()
  carId: string;

  @IsString() @MinLength(3) @MaxLength(300)
  pickupLocation: string;

  @IsString() @MinLength(3) @MaxLength(300)
  dropLocation: string;

  @Optional() @ValidateNested() @Type(() => GeoPointDto)
  pickupPoint?: GeoPointDto;

  @Optional() @ValidateNested() @Type(() => GeoPointDto)
  dropPoint?: GeoPointDto;

  @Optional() @IsString() @MaxLength(500)
  notes?: string;
}

export class AssignDriverDto {
  @IsMongoId()
  driverId: string;
}

export class StartTripDto {
  @Type(() => Number) @IsNumber() @Min(0)
  startOdometer: number;
}

export class CompleteTripDto {
  @Type(() => Number) @IsNumber() @Min(0)
  endOdometer: number;

  /** When the car was actually returned. Defaults to now. */
  @Optional() @IsDateString()
  actualEndTime?: string;
}

export class CancelBookingDto {
  @Optional() @IsString() @MaxLength(250)
  reason?: string;
}
