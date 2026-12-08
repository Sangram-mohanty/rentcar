import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { CarStatus, PATTERNS } from '../../../libs/common/src/index.js';
import { CarService, type CarInput } from './car.service.js';

@Controller()
export class CarController {
  constructor(private readonly cars: CarService) {}

  @MessagePattern(PATTERNS.CAR.CREATE)
  create(@Payload() data: { ownerId: string; car: CarInput }) {
    return this.cars.create(data.ownerId, data.car);
  }

  @MessagePattern(PATTERNS.CAR.UPDATE)
  update(@Payload() data: { ownerId: string; id: string; car: Partial<CarInput> }) {
    return this.cars.update(data.ownerId, data.id, data.car);
  }

  @MessagePattern(PATTERNS.CAR.GET)
  get(@Payload() data: { id: string }) {
    return this.cars.get(data.id);
  }

  @MessagePattern(PATTERNS.CAR.GET_BY_IDS)
  getByIds(@Payload() data: { ids: string[] }) {
    return this.cars.getByIds(data.ids);
  }

  @MessagePattern(PATTERNS.CAR.LIST_BY_OWNER)
  listByOwner(@Payload() data: { ownerId: string }) {
    return this.cars.listByOwner(data.ownerId);
  }

  @MessagePattern(PATTERNS.CAR.LIST_BOOKABLE)
  listBookable(@Payload() data: { city?: string; minSeats?: number }) {
    return this.cars.listBookable(data);
  }

  @MessagePattern(PATTERNS.CAR.LIST_ALL)
  listAll(@Payload() data: { status?: CarStatus; ownerId?: string }) {
    return this.cars.listAll(data);
  }

  @MessagePattern(PATTERNS.CAR.SET_STATUS)
  setStatus(@Payload() data: { id: string; status: CarStatus; remarks?: string }) {
    return this.cars.setStatus(data.id, data.status, data.remarks);
  }
}
