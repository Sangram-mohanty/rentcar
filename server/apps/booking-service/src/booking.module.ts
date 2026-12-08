import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { appConfig, registerServiceClients, SERVICES } from '../../../libs/common/src/index.js';
import { BookingController } from './booking.controller.js';
import { Booking, BookingSchema } from './booking.schema.js';
import { BookingService } from './booking.service.js';

@Module({
  imports: [
    MongooseModule.forRoot(appConfig.mongoUri, { dbName: 'rentcar_bookings' }),
    MongooseModule.forFeature([{ name: Booking.name, schema: BookingSchema }]),
    registerServiceClients(SERVICES.AUTH, SERVICES.CAR, SERVICES.DRIVER),
  ],
  controllers: [BookingController],
  providers: [BookingService],
})
export class BookingModule {}
