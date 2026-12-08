import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DriverStatus } from '../../../libs/common/src/index.js';
import { Driver } from './driver.schema.js';

@Injectable()
export class DriverService {
  constructor(@InjectModel(Driver.name) private readonly drivers: Model<Driver>) {}

  create(input: Partial<Driver>) {
    return this.drivers.create(input);
  }

  async update(id: string, input: Partial<Driver>) {
    const driver = await this.drivers.findByIdAndUpdate(id, input, { new: true, runValidators: true });
    if (!driver) throw new NotFoundException('Driver not found');
    return driver;
  }

  async remove(id: string) {
    const driver = await this.drivers.findByIdAndDelete(id);
    if (!driver) throw new NotFoundException('Driver not found');
    return { id, deleted: true };
  }

  async get(id: string) {
    const driver = await this.drivers.findById(id);
    if (!driver) throw new NotFoundException('Driver not found');
    return driver;
  }

  getByIds(ids: string[]) {
    return this.drivers.find({ _id: { $in: ids ?? [] } });
  }

  list(filter: { status?: DriverStatus; city?: string }) {
    const query: Record<string, unknown> = {};
    if (filter.status) query.status = filter.status;
    if (filter.city) query.city = new RegExp(`^${filter.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    return this.drivers.find(query).sort({ name: 1 });
  }
}
