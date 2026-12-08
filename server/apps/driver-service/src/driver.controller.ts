import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { DriverStatus, PATTERNS } from '../../../libs/common/src/index.js';
import type { Driver } from './driver.schema.js';
import { DriverService } from './driver.service.js';

@Controller()
export class DriverController {
  constructor(private readonly drivers: DriverService) {}

  @MessagePattern(PATTERNS.DRIVER.CREATE)
  create(@Payload() data: { driver: Partial<Driver> }) {
    return this.drivers.create(data.driver);
  }

  @MessagePattern(PATTERNS.DRIVER.UPDATE)
  update(@Payload() data: { id: string; driver: Partial<Driver> }) {
    return this.drivers.update(data.id, data.driver);
  }

  @MessagePattern(PATTERNS.DRIVER.REMOVE)
  remove(@Payload() data: { id: string }) {
    return this.drivers.remove(data.id);
  }

  @MessagePattern(PATTERNS.DRIVER.GET)
  get(@Payload() data: { id: string }) {
    return this.drivers.get(data.id);
  }

  @MessagePattern(PATTERNS.DRIVER.GET_BY_IDS)
  getByIds(@Payload() data: { ids: string[] }) {
    return this.drivers.getByIds(data.ids);
  }

  @MessagePattern(PATTERNS.DRIVER.LIST)
  list(@Payload() data: { status?: DriverStatus; city?: string }) {
    return this.drivers.list(data);
  }
}
