import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { BookingStatus, PATTERNS, type AuthUser } from '../../../libs/common/src/index.js';
import { BookingService, type CreateBookingInput } from './booking.service.js';

@Controller()
export class BookingController {
  constructor(private readonly bookings: BookingService) {}

  @MessagePattern(PATTERNS.BOOKING.ESTIMATE)
  estimate(@Payload() data: { estimatedKm: number; startTime: string; endTime: string }) {
    return this.bookings.estimate(data);
  }

  @MessagePattern(PATTERNS.BOOKING.CREATE)
  create(@Payload() data: { user: AuthUser; booking: CreateBookingInput }) {
    return this.bookings.create(data.user, data.booking);
  }

  @MessagePattern(PATTERNS.BOOKING.GET)
  get(@Payload() data: { user: AuthUser; id: string }) {
    return this.bookings.get(data.user, data.id);
  }

  @MessagePattern(PATTERNS.BOOKING.LIST)
  list(@Payload() data: { user: AuthUser; status?: BookingStatus }) {
    return this.bookings.list(data.user, data);
  }

  @MessagePattern(PATTERNS.BOOKING.BUSY_CAR_IDS)
  busyCarIds(@Payload() data: { startTime: string; endTime: string }) {
    return this.bookings.busyCarIds(data);
  }

  @MessagePattern(PATTERNS.BOOKING.ASSIGN_DRIVER)
  assignDriver(@Payload() data: { id: string; driverId: string }) {
    return this.bookings.assignDriver(data.id, data.driverId);
  }

  @MessagePattern(PATTERNS.BOOKING.START)
  start(@Payload() data: { id: string; startOdometer: number }) {
    return this.bookings.start(data.id, data.startOdometer);
  }

  @MessagePattern(PATTERNS.BOOKING.COMPLETE)
  complete(@Payload() data: { id: string; endOdometer: number; actualEndTime?: string }) {
    return this.bookings.complete(data.id, data.endOdometer, data.actualEndTime);
  }

  @MessagePattern(PATTERNS.BOOKING.CANCEL)
  cancel(@Payload() data: { user: AuthUser; id: string; reason?: string }) {
    return this.bookings.cancel(data.user, data.id, data.reason);
  }
}
