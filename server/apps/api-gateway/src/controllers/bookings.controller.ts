import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { BookingStatus, PATTERNS, Role, type AuthUser } from '../../../../libs/common/src/index.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { CancelBookingDto, CreateBookingDto } from '../dto.js';
import { RemoteService } from '../remote.service.js';
import { forViewer } from '../visibility.js';

type Doc = { id: string; [key: string]: unknown };

/**
 * Bookings as seen by customers (their own) and owners (bookings of their cars).
 * Every response goes through forViewer() so customers never see the owner rate
 * or the platform margin.
 */
@Controller('bookings')
export class BookingsController {
  constructor(private readonly remote: RemoteService) {}

  @Post()
  @Roles(Role.CUSTOMER)
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateBookingDto) {
    const booking = await this.remote.booking<Doc>(PATTERNS.BOOKING.CREATE, { user, booking: dto });
    return forViewer(booking, user.role);
  }

  @Get()
  @Roles(Role.CUSTOMER, Role.OWNER)
  async list(@CurrentUser() user: AuthUser, @Query('status') status?: BookingStatus) {
    const bookings = await this.remote.booking<Doc[]>(PATTERNS.BOOKING.LIST, { user, status });
    // Everyone sees the car and assigned driver; owners also see who booked.
    const enriched = await this.remote.enrichBookings(bookings, { customer: user.role === Role.OWNER });
    return enriched.map((b) => forViewer(b, user.role));
  }

  @Get(':id')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const booking = await this.remote.booking<Doc>(PATTERNS.BOOKING.GET, { user, id });
    const [enriched] = await this.remote.enrichBookings([booking], {
      customer: user.role !== Role.CUSTOMER,
      owner: user.role === Role.ADMIN,
    });
    return forViewer(enriched, user.role);
  }

  @Patch(':id/cancel')
  @Roles(Role.CUSTOMER, Role.ADMIN)
  async cancel(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CancelBookingDto) {
    const booking = await this.remote.booking<Doc>(PATTERNS.BOOKING.CANCEL, { user, id, reason: dto.reason });
    return forViewer(booking, user.role);
  }
}
