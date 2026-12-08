import { HttpException, Inject, Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import {
  isRpcErrorPayload,
  PATTERNS,
  sendRequest,
  SERVICES,
} from '../../../libs/common/src/index.js';

type Doc = { id: string; [key: string]: unknown };

/**
 * Talks to the microservices over TCP and turns their errors into HTTP errors.
 * Also joins related records (car, customer, driver) onto bookings for the UI.
 */
@Injectable()
export class RemoteService {
  constructor(
    @Inject(SERVICES.AUTH) private readonly authClient: ClientProxy,
    @Inject(SERVICES.CAR) private readonly carClient: ClientProxy,
    @Inject(SERVICES.DRIVER) private readonly driverClient: ClientProxy,
    @Inject(SERVICES.BOOKING) private readonly bookingClient: ClientProxy,
  ) {}

  auth<T = any>(pattern: string, data: unknown = {}) {
    return this.call<T>(this.authClient, pattern, data);
  }
  car<T = any>(pattern: string, data: unknown = {}) {
    return this.call<T>(this.carClient, pattern, data);
  }
  driver<T = any>(pattern: string, data: unknown = {}) {
    return this.call<T>(this.driverClient, pattern, data);
  }
  booking<T = any>(pattern: string, data: unknown = {}) {
    return this.call<T>(this.bookingClient, pattern, data);
  }

  /** Adds `car`, `customer`, `owner` and `driver` summaries to each booking. */
  async enrichBookings<T extends Doc>(bookings: T[], include: { customer?: boolean; owner?: boolean } = {}) {
    if (!bookings.length) return bookings;
    const unique = (key: string) => [...new Set(bookings.map((b) => b[key]).filter(Boolean))] as string[];

    const userIds = [
      ...(include.customer ? unique('customerId') : []),
      ...(include.owner ? unique('ownerId') : []),
    ];
    const [cars, users, drivers] = await Promise.all([
      this.car<Doc[]>(PATTERNS.CAR.GET_BY_IDS, { ids: unique('carId') }),
      userIds.length ? this.auth<Doc[]>(PATTERNS.AUTH.GET_USERS_BY_IDS, { ids: userIds }) : [],
      this.driver<Doc[]>(PATTERNS.DRIVER.GET_BY_IDS, { ids: unique('driverId') }),
    ]);
    const byId = (list: Doc[]) => new Map(list.map((item) => [item.id, item]));
    const carMap = byId(cars);
    const userMap = byId(users);
    const driverMap = byId(drivers);
    const pickUser = (u?: Doc) => u && { id: u.id, name: u.name, email: u.email, phone: u.phone };

    return bookings.map((b) => ({
      ...b,
      car: carMap.get(b.carId as string) ?? null,
      driver: driverMap.get(b.driverId as string) ?? null,
      ...(include.customer ? { customer: pickUser(userMap.get(b.customerId as string)) ?? null } : {}),
      ...(include.owner ? { owner: pickUser(userMap.get(b.ownerId as string)) ?? null } : {}),
    }));
  }

  private async call<T>(client: ClientProxy, pattern: string, data: unknown): Promise<T> {
    try {
      return await sendRequest<T>(client, pattern, data);
    } catch (error) {
      if (isRpcErrorPayload(error)) {
        throw new HttpException({ statusCode: error.statusCode, message: error.message }, error.statusCode);
      }
      throw error;
    }
  }
}
