import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CarStatus } from '../../../libs/common/src/index.js';
import { Car } from './car.schema.js';

export type CarInput = Omit<Car, 'ownerId' | 'status' | 'remarks'>;

/** Fields an owner may edit. Changing identity fields sends the car back for approval. */
const EDITABLE_FIELDS = [
  'make',
  'model',
  'year',
  'registrationNumber',
  'seats',
  'fuelType',
  'transmission',
  'color',
  'city',
  'imageUrl',
  'isAvailable',
] as const;
const REAPPROVAL_FIELDS = ['make', 'model', 'year', 'registrationNumber'];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class CarService {
  constructor(@InjectModel(Car.name) private readonly cars: Model<Car>) {}

  create(ownerId: string, input: CarInput) {
    const data: Partial<Car> = { ownerId, status: CarStatus.PENDING };
    for (const key of EDITABLE_FIELDS) {
      if (input[key] !== undefined) (data as Record<string, unknown>)[key] = input[key];
    }
    return this.cars.create(data);
  }

  async update(ownerId: string, id: string, input: Partial<CarInput>) {
    const car = await this.get(id);
    if (car.ownerId !== ownerId) throw new ForbiddenException('You can only edit your own cars');
    let needsReapproval = false;
    for (const key of EDITABLE_FIELDS) {
      if (input[key] === undefined) continue;
      if (REAPPROVAL_FIELDS.includes(key) && String(car[key]) !== String(input[key])) {
        needsReapproval = true;
      }
      car.set(key, input[key]);
    }
    if (needsReapproval) car.status = CarStatus.PENDING;
    return car.save();
  }

  async get(id: string) {
    const car = await this.cars.findById(id);
    if (!car) throw new NotFoundException('Car not found');
    return car;
  }

  getByIds(ids: string[]) {
    return this.cars.find({ _id: { $in: ids ?? [] } });
  }

  listByOwner(ownerId: string) {
    return this.cars.find({ ownerId }).sort({ createdAt: -1 });
  }

  /** Approved, owner-enabled cars, optionally filtered by city / seats. */
  listBookable(filter: { city?: string; minSeats?: number }) {
    const query: Record<string, unknown> = { status: CarStatus.APPROVED, isAvailable: true };
    if (filter.city) query.city = new RegExp(`^${escapeRegex(filter.city.trim())}$`, 'i');
    if (filter.minSeats) query.seats = { $gte: Number(filter.minSeats) };
    return this.cars.find(query).sort({ createdAt: -1 });
  }

  listAll(filter: { status?: CarStatus; ownerId?: string }) {
    const query: Record<string, unknown> = {};
    if (filter.status) query.status = filter.status;
    if (filter.ownerId) query.ownerId = filter.ownerId;
    return this.cars.find(query).sort({ createdAt: -1 });
  }

  async setStatus(id: string, status: CarStatus, remarks?: string) {
    if (!Object.values(CarStatus).includes(status)) throw new BadRequestException('Invalid car status');
    const car = await this.cars.findByIdAndUpdate(id, { status, remarks: remarks ?? '' }, { new: true });
    if (!car) throw new NotFoundException('Car not found');
    return car;
  }
}
