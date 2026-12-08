import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientProxy } from '@nestjs/microservices';
import { Model } from 'mongoose';
import {
  BookingStatus,
  calculateFinalBill,
  CarStatus,
  DriverStatus,
  estimateFare,
  PanStatus,
  PATTERNS,
  pricingConfig,
  Role,
  sendRequest,
  SERVICES,
  type AuthUser,
} from '../../../libs/common/src/index.js';
import { Booking, type GeoPoint } from './booking.schema.js';

export interface CreateBookingInput {
  carId: string;
  pickupLocation: string;
  dropLocation: string;
  pickupPoint?: GeoPoint;
  dropPoint?: GeoPoint;
  startTime: string;
  endTime: string;
  estimatedKm: number;
  notes?: string;
}

interface RemoteUser {
  id: string;
  role: Role;
  isActive: boolean;
  panStatus: PanStatus;
}
interface RemoteCar {
  id: string;
  ownerId: string;
  status: CarStatus;
  isAvailable: boolean;
}
interface RemoteDriver {
  id: string;
  status: DriverStatus;
  licenseExpiry: string;
}

function toDate(value: string | Date | undefined, field: string): Date {
  const date = value instanceof Date ? value : new Date(value ?? '');
  if (Number.isNaN(date.getTime())) throw new BadRequestException(`${field} is not a valid date`);
  return date;
}

@Injectable()
export class BookingService {
  constructor(
    @InjectModel(Booking.name) private readonly bookings: Model<Booking>,
    @Inject(SERVICES.AUTH) private readonly authClient: ClientProxy,
    @Inject(SERVICES.CAR) private readonly carClient: ClientProxy,
    @Inject(SERVICES.DRIVER) private readonly driverClient: ClientProxy,
  ) {}

  estimate(input: { estimatedKm: number; startTime: string; endTime: string }) {
    const { start, end } = this.validateWindow(input.startTime, input.endTime, false);
    if (!(input.estimatedKm > 0)) throw new BadRequestException('Estimated km must be greater than 0');
    return { pricing: pricingConfig, estimate: estimateFare({ estimatedKm: input.estimatedKm, startTime: start, endTime: end }) };
  }

  async create(user: AuthUser, input: CreateBookingInput) {
    if (user.role !== Role.CUSTOMER) throw new ForbiddenException('Only customers can book cars');
    const { start, end } = this.validateWindow(input.startTime, input.endTime, true);
    if (!(input.estimatedKm > 0)) throw new BadRequestException('Estimated km must be greater than 0');

    const customer = await sendRequest<RemoteUser>(this.authClient, PATTERNS.AUTH.GET_USER, { id: user.id });
    if (!customer.isActive) throw new ForbiddenException('Your account is blocked');
    if (customer.panStatus !== PanStatus.VERIFIED) {
      throw new ForbiddenException(
        customer.panStatus === PanStatus.REJECTED
          ? 'Your PAN was rejected. Please contact support.'
          : 'Your PAN is not verified yet. You can book once the admin verifies it.',
      );
    }

    const car = await sendRequest<RemoteCar>(this.carClient, PATTERNS.CAR.GET, { id: input.carId });
    if (car.status !== CarStatus.APPROVED || !car.isAvailable) {
      throw new BadRequestException('This car is not available for booking');
    }
    if (await this.hasOverlap({ carId: car.id }, start, end)) {
      throw new ConflictException('This car is already booked for the selected time');
    }

    return this.bookings.create({
      customerId: user.id,
      carId: car.id,
      ownerId: car.ownerId,
      pickupLocation: input.pickupLocation,
      dropLocation: input.dropLocation,
      pickupPoint: input.pickupPoint,
      dropPoint: input.dropPoint,
      startTime: start,
      endTime: end,
      estimatedKm: input.estimatedKm,
      estimate: estimateFare({ estimatedKm: input.estimatedKm, startTime: start, endTime: end }),
      notes: input.notes,
      status: BookingStatus.PENDING,
    });
  }

  async get(user: AuthUser, id: string) {
    const booking = await this.findOrFail(id);
    this.assertCanView(user, booking);
    return booking;
  }

  list(user: AuthUser, filter: { status?: BookingStatus }) {
    const query: Record<string, unknown> = {};
    if (user.role === Role.CUSTOMER) query.customerId = user.id;
    else if (user.role === Role.OWNER) query.ownerId = user.id;
    if (filter.status) query.status = filter.status;
    return this.bookings.find(query).sort({ startTime: -1 });
  }

  /** Car ids that already have an active booking overlapping the window. */
  async busyCarIds(input: { startTime: string; endTime: string }) {
    const start = toDate(input.startTime, 'Start time');
    const end = toDate(input.endTime, 'End time');
    return this.bookings.distinct('carId', this.overlapQuery(start, end));
  }

  async assignDriver(id: string, driverId: string) {
    const booking = await this.findOrFail(id);
    if (![BookingStatus.PENDING, BookingStatus.CONFIRMED].includes(booking.status)) {
      throw new BadRequestException(`Cannot assign a driver to a ${booking.status} booking`);
    }
    const driver = await sendRequest<RemoteDriver>(this.driverClient, PATTERNS.DRIVER.GET, { id: driverId });
    if (driver.status !== DriverStatus.ACTIVE) throw new BadRequestException('Driver is inactive');
    if (new Date(driver.licenseExpiry) < booking.endTime) {
      throw new BadRequestException("Driver's license expires before this trip ends");
    }
    if (await this.hasOverlap({ driverId }, booking.startTime, booking.endTime, String(booking._id))) {
      throw new ConflictException('Driver already has another trip at this time');
    }
    booking.driverId = driverId;
    booking.status = BookingStatus.CONFIRMED;
    return booking.save();
  }

  async start(id: string, startOdometer: number) {
    const booking = await this.findOrFail(id);
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be started');
    }
    if (!booking.driverId) throw new BadRequestException('Assign a driver before starting the trip');
    if (!(startOdometer >= 0)) throw new BadRequestException('Start odometer reading is required');
    booking.startOdometer = startOdometer;
    booking.actualStartTime = new Date();
    booking.status = BookingStatus.ONGOING;
    return booking.save();
  }

  async complete(id: string, endOdometer: number, actualEndTime?: string) {
    const booking = await this.findOrFail(id);
    if (booking.status !== BookingStatus.ONGOING) {
      throw new BadRequestException('Only ongoing trips can be completed');
    }
    const startOdo = booking.startOdometer ?? 0;
    if (!(endOdometer >= startOdo)) {
      throw new BadRequestException(`End odometer must be at least ${startOdo}`);
    }
    const startedAt = booking.actualStartTime ?? booking.startTime;
    const endedAt = actualEndTime ? toDate(actualEndTime, 'Return time') : new Date();
    if (endedAt < startedAt) throw new BadRequestException('Return time cannot be before the trip started');

    booking.endOdometer = endOdometer;
    booking.actualEndTime = endedAt;
    booking.bill = calculateFinalBill({
      actualKm: endOdometer - startOdo,
      actualStartTime: startedAt,
      scheduledEndTime: booking.endTime,
      actualEndTime: endedAt,
    });
    booking.status = BookingStatus.COMPLETED;
    return booking.save();
  }

  async cancel(user: AuthUser, id: string, reason?: string) {
    const booking = await this.findOrFail(id);
    this.assertCanView(user, booking);
    if (user.role === Role.OWNER) throw new ForbiddenException('Owners cannot cancel bookings');
    const cancellable =
      user.role === Role.ADMIN
        ? [BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.ONGOING]
        : [BookingStatus.PENDING, BookingStatus.CONFIRMED];
    if (!cancellable.includes(booking.status)) {
      throw new BadRequestException(`A ${booking.status} booking cannot be cancelled`);
    }
    booking.status = BookingStatus.CANCELLED;
    booking.cancelReason = reason ?? '';
    booking.cancelledBy = user.role;
    return booking.save();
  }

  private validateWindow(startTime: string, endTime: string, mustBeFuture: boolean) {
    const start = toDate(startTime, 'Start time');
    const end = toDate(endTime, 'End time');
    if (end <= start) throw new BadRequestException('End time must be after start time');
    if (mustBeFuture && start.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new BadRequestException('Start time must be in the future');
    }
    return { start, end };
  }

  /**
   * Active bookings that overlap [start, end). Ongoing trips block their car/driver
   * even past their scheduled end, because they may be running late.
   */
  private overlapQuery(start: Date, end: Date) {
    return {
      $or: [
        {
          status: { $in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
          startTime: { $lt: end },
          endTime: { $gt: start },
        },
        { status: BookingStatus.ONGOING, startTime: { $lt: end } },
      ],
    };
  }

  private async hasOverlap(
    by: { carId?: string; driverId?: string },
    start: Date,
    end: Date,
    excludeId?: string,
  ): Promise<boolean> {
    const query: Record<string, unknown> = { ...by, ...this.overlapQuery(start, end) };
    if (excludeId) query._id = { $ne: excludeId };
    return Boolean(await this.bookings.exists(query));
  }

  private async findOrFail(id: string) {
    const booking = await this.bookings.findById(id);
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  private assertCanView(user: AuthUser, booking: Booking) {
    if (user.role === Role.ADMIN) return;
    if (user.role === Role.CUSTOMER && booking.customerId === user.id) return;
    if (user.role === Role.OWNER && booking.ownerId === user.id) return;
    throw new NotFoundException('Booking not found');
  }
}
