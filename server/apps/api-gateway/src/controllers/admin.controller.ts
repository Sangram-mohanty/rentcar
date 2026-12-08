import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  BookingStatus,
  CarStatus,
  DriverStatus,
  PanStatus,
  PATTERNS,
  Role,
  type AuthUser,
} from '../../../../libs/common/src/index.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import {
  ActiveDto,
  AssignDriverDto,
  CarStatusDto,
  CompleteTripDto,
  CreateDriverDto,
  PanStatusDto,
  StartTripDto,
  UpdateDriverDto,
} from '../dto.js';
import { RemoteService } from '../remote.service.js';

type Doc = { id: string; [key: string]: unknown };

@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly remote: RemoteService) {}

  // ---------- Dashboard ----------

  @Get('stats')
  async stats(@CurrentUser() user: AuthUser) {
    const [users, cars, drivers, bookings] = await Promise.all([
      this.remote.auth<Doc[]>(PATTERNS.AUTH.LIST_USERS, {}),
      this.remote.car<Doc[]>(PATTERNS.CAR.LIST_ALL, {}),
      this.remote.driver<Doc[]>(PATTERNS.DRIVER.LIST, {}),
      this.remote.booking<Doc[]>(PATTERNS.BOOKING.LIST, { user }),
    ]);
    const count = <T extends Doc>(list: T[], key: string, value: unknown) =>
      list.filter((item) => item[key] === value).length;
    const completed = bookings.filter((b) => b.status === BookingStatus.COMPLETED);
    const sum = (key: 'total' | 'ownerEarning' | 'platformEarning') =>
      completed.reduce((acc, b) => acc + Number((b.bill as Record<string, number>)?.[key] ?? 0), 0);

    return {
      customers: count(users, 'role', Role.CUSTOMER),
      owners: count(users, 'role', Role.OWNER),
      pendingPan: users.filter((u) => u.role !== Role.ADMIN && u.panStatus === PanStatus.PENDING).length,
      cars: cars.length,
      pendingCars: count(cars, 'status', CarStatus.PENDING),
      drivers: drivers.length,
      activeDrivers: count(drivers, 'status', DriverStatus.ACTIVE),
      bookings: {
        total: bookings.length,
        pending: count(bookings, 'status', BookingStatus.PENDING),
        confirmed: count(bookings, 'status', BookingStatus.CONFIRMED),
        ongoing: count(bookings, 'status', BookingStatus.ONGOING),
        completed: completed.length,
        cancelled: count(bookings, 'status', BookingStatus.CANCELLED),
      },
      revenue: {
        collected: sum('total'),
        ownerPayouts: sum('ownerEarning'),
        platformEarning: sum('platformEarning'),
      },
    };
  }

  // ---------- Users & PAN verification ----------

  @Get('users')
  users(@Query('role') role?: Role, @Query('panStatus') panStatus?: PanStatus, @Query('search') search?: string) {
    return this.remote.auth(PATTERNS.AUTH.LIST_USERS, { role, panStatus, search });
  }

  @Patch('users/:id/pan')
  setPan(@Param('id') id: string, @Body() dto: PanStatusDto) {
    return this.remote.auth(PATTERNS.AUTH.SET_PAN_STATUS, { id, ...dto });
  }

  @Patch('users/:id/active')
  setActive(@Param('id') id: string, @Body() dto: ActiveDto) {
    return this.remote.auth(PATTERNS.AUTH.SET_ACTIVE, { id, isActive: dto.isActive });
  }

  // ---------- Cars ----------

  @Get('cars')
  async cars(@Query('status') status?: CarStatus) {
    const cars = await this.remote.car<Doc[]>(PATTERNS.CAR.LIST_ALL, { status });
    const ownerIds = [...new Set(cars.map((c) => c.ownerId as string))];
    const owners = ownerIds.length
      ? await this.remote.auth<Doc[]>(PATTERNS.AUTH.GET_USERS_BY_IDS, { ids: ownerIds })
      : [];
    const ownerMap = new Map(owners.map((o) => [o.id, o]));
    return cars.map((car) => {
      const owner = ownerMap.get(car.ownerId as string);
      return { ...car, owner: owner ? { id: owner.id, name: owner.name, phone: owner.phone, email: owner.email } : null };
    });
  }

  @Patch('cars/:id/status')
  setCarStatus(@Param('id') id: string, @Body() dto: CarStatusDto) {
    return this.remote.car(PATTERNS.CAR.SET_STATUS, { id, ...dto });
  }

  // ---------- Drivers ----------

  @Get('drivers')
  drivers(@Query('status') status?: DriverStatus, @Query('city') city?: string) {
    return this.remote.driver(PATTERNS.DRIVER.LIST, { status, city });
  }

  @Get('drivers/:id')
  driver(@Param('id') id: string) {
    return this.remote.driver(PATTERNS.DRIVER.GET, { id });
  }

  @Post('drivers')
  createDriver(@Body() dto: CreateDriverDto) {
    return this.remote.driver(PATTERNS.DRIVER.CREATE, { driver: dto });
  }

  @Patch('drivers/:id')
  updateDriver(@Param('id') id: string, @Body() dto: UpdateDriverDto) {
    return this.remote.driver(PATTERNS.DRIVER.UPDATE, { id, driver: dto });
  }

  @Delete('drivers/:id')
  removeDriver(@Param('id') id: string) {
    return this.remote.driver(PATTERNS.DRIVER.REMOVE, { id });
  }

  // ---------- Bookings ----------

  @Get('bookings')
  async bookings(@CurrentUser() user: AuthUser, @Query('status') status?: BookingStatus) {
    const bookings = await this.remote.booking<Doc[]>(PATTERNS.BOOKING.LIST, { user, status });
    return this.remote.enrichBookings(bookings, { customer: true, owner: true });
  }

  @Patch('bookings/:id/assign-driver')
  assignDriver(@Param('id') id: string, @Body() dto: AssignDriverDto) {
    return this.remote.booking(PATTERNS.BOOKING.ASSIGN_DRIVER, { id, driverId: dto.driverId });
  }

  @Patch('bookings/:id/start')
  start(@Param('id') id: string, @Body() dto: StartTripDto) {
    return this.remote.booking(PATTERNS.BOOKING.START, { id, startOdometer: dto.startOdometer });
  }

  @Patch('bookings/:id/complete')
  complete(@Param('id') id: string, @Body() dto: CompleteTripDto) {
    return this.remote.booking(PATTERNS.BOOKING.COMPLETE, { id, ...dto });
  }
}
