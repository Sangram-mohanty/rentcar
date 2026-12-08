import { BadRequestException, Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { PATTERNS, Role } from '../../../../libs/common/src/index.js';
import { Public } from '../auth/decorators.js';
import { AvailableCarsQuery, EstimateDto } from '../dto.js';
import { RemoteService } from '../remote.service.js';
import { publicPricing, stripBreakdown } from '../visibility.js';

type CarDoc = { id: string; ownerId?: string };

/** Endpoints anyone can use, signed in or not. */
@Public()
@Controller()
export class PublicController {
  constructor(private readonly remote: RemoteService) {}

  @Get('health')
  health() {
    return { status: 'ok', time: new Date().toISOString() };
  }

  @Get('pricing')
  pricing() {
    return publicPricing();
  }

  @Post('pricing/estimate')
  @HttpCode(200)
  async estimate(@Body() dto: EstimateDto) {
    const res = await this.remote.booking<{ estimate: Record<string, unknown> }>(PATTERNS.BOOKING.ESTIMATE, dto);
    // Public endpoint: show only what the customer pays.
    return { pricing: publicPricing(), estimate: stripBreakdown(res.estimate, Role.CUSTOMER) };
  }

  /** Approved cars that are free for the whole requested window. */
  @Get('cars/available')
  async available(@Query() query: AvailableCarsQuery) {
    if (new Date(query.endTime) <= new Date(query.startTime)) {
      throw new BadRequestException('End time must be after start time');
    }
    const [cars, busy] = await Promise.all([
      this.remote.car<CarDoc[]>(PATTERNS.CAR.LIST_BOOKABLE, { city: query.city, minSeats: query.minSeats }),
      this.remote.booking<string[]>(PATTERNS.BOOKING.BUSY_CAR_IDS, {
        startTime: query.startTime,
        endTime: query.endTime,
      }),
    ]);
    const busyIds = new Set(busy);
    return cars.filter((car) => !busyIds.has(car.id)).map(({ ownerId: _ownerId, ...car }) => car);
  }

  @Get('cars/:id')
  async car(@Param('id') id: string) {
    const { ownerId: _ownerId, ...car } = await this.remote.car<CarDoc>(PATTERNS.CAR.GET, { id });
    return car;
  }
}
