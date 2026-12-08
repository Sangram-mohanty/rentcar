import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, type HydratedDocument } from 'mongoose';
import { baseSchemaOptions, BookingStatus, type PriceBreakdown } from '../../../libs/common/src/index.js';

export interface GeoPoint {
  lat: number;
  lng: number;
}

@Schema(baseSchemaOptions())
export class Booking {
  @Prop({ required: true, index: true })
  customerId: string;

  @Prop({ required: true, index: true })
  carId: string;

  /** Copied from the car at booking time so owners can list their bookings fast. */
  @Prop({ required: true, index: true })
  ownerId: string;

  @Prop({ index: true })
  driverId?: string;

  @Prop({ required: true, trim: true })
  pickupLocation: string;

  @Prop({ required: true, trim: true })
  dropLocation: string;

  /** Map coordinates picked on Google Maps (optional: older bookings / no API key). */
  @Prop({ type: { lat: Number, lng: Number }, _id: false })
  pickupPoint?: GeoPoint;

  @Prop({ type: { lat: Number, lng: Number }, _id: false })
  dropPoint?: GeoPoint;

  /** Scheduled start / end chosen by the customer. */
  @Prop({ required: true, index: true })
  startTime: Date;

  @Prop({ required: true, index: true })
  endTime: Date;

  @Prop({ required: true, min: 1 })
  estimatedKm: number;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  estimate: PriceBreakdown;

  @Prop({ enum: Object.values(BookingStatus), default: BookingStatus.PENDING, index: true })
  status: BookingStatus;

  @Prop()
  startOdometer?: number;

  @Prop()
  endOdometer?: number;

  @Prop()
  actualStartTime?: Date;

  @Prop()
  actualEndTime?: Date;

  /** Final bill, set when the trip is completed. */
  @Prop({ type: MongooseSchema.Types.Mixed })
  bill?: PriceBreakdown;

  @Prop({ trim: true })
  notes?: string;

  @Prop({ trim: true })
  cancelReason?: string;

  @Prop()
  cancelledBy?: string;
}

export type BookingDocument = HydratedDocument<Booking>;
export const BookingSchema = SchemaFactory.createForClass(Booking);
BookingSchema.index({ carId: 1, status: 1, startTime: 1, endTime: 1 });
