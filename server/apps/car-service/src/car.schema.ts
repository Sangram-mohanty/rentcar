import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { baseSchemaOptions, CarStatus } from '../../../libs/common/src/index.js';

@Schema(baseSchemaOptions())
export class Car {
  /** User id of the car owner (lives in the auth service). */
  @Prop({ required: true, index: true })
  ownerId: string;

  @Prop({ required: true, trim: true })
  make: string;

  @Prop({ required: true, trim: true })
  model: string;

  @Prop({ required: true })
  year: number;

  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  registrationNumber: string;

  @Prop({ required: true, min: 2 })
  seats: number;

  @Prop({ required: true, enum: ['petrol', 'diesel', 'cng', 'electric', 'hybrid'] })
  fuelType: string;

  @Prop({ required: true, enum: ['manual', 'automatic'] })
  transmission: string;

  @Prop({ trim: true })
  color?: string;

  @Prop({ required: true, trim: true, index: true })
  city: string;

  @Prop({ trim: true })
  imageUrl?: string;

  /** Admin approval status. Only approved cars can be booked. */
  @Prop({ enum: Object.values(CarStatus), default: CarStatus.PENDING, index: true })
  status: CarStatus;

  @Prop({ trim: true })
  remarks?: string;

  /** Owner can temporarily take the car off the platform. */
  @Prop({ default: true })
  isAvailable: boolean;
}

export type CarDocument = HydratedDocument<Car>;
export const CarSchema = SchemaFactory.createForClass(Car);
