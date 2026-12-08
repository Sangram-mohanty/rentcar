import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { appConfig } from '../../../libs/common/src/index.js';
import { DriverController } from './driver.controller.js';
import { Driver, DriverSchema } from './driver.schema.js';
import { DriverService } from './driver.service.js';

@Module({
  imports: [
    MongooseModule.forRoot(appConfig.mongoUri, { dbName: 'rentcar_drivers' }),
    MongooseModule.forFeature([{ name: Driver.name, schema: DriverSchema }]),
  ],
  controllers: [DriverController],
  providers: [DriverService],
})
export class DriverModule {}
