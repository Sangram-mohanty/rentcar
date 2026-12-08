import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { appConfig } from '../../../libs/common/src/index.js';
import { CarController } from './car.controller.js';
import { Car, CarSchema } from './car.schema.js';
import { CarService } from './car.service.js';

@Module({
  imports: [
    MongooseModule.forRoot(appConfig.mongoUri, { dbName: 'rentcar_cars' }),
    MongooseModule.forFeature([{ name: Car.name, schema: CarSchema }]),
  ],
  controllers: [CarController],
  providers: [CarService],
})
export class CarModule {}
