import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { baseSchemaOptions, DriverStatus } from '../../../libs/common/src/index.js';

/** Drivers are managed only by the admin and assigned to bookings. */
@Schema(baseSchemaOptions())
export class Driver {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, trim: true })
  phone: string;

  @Prop({ trim: true, lowercase: true })
  email?: string;

  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  licenseNumber: string;

  @Prop({ required: true })
  licenseExpiry: Date;

  @Prop({ uppercase: true, trim: true })
  pan?: string;

  @Prop({ trim: true })
  address?: string;

  @Prop({ trim: true, index: true })
  city?: string;

  @Prop({ default: 0, min: 0 })
  experienceYears: number;

  @Prop({ trim: true })
  emergencyContact?: string;

  @Prop({ enum: Object.values(DriverStatus), default: DriverStatus.ACTIVE, index: true })
  status: DriverStatus;

  @Prop({ trim: true })
  notes?: string;
}

export type DriverDocument = HydratedDocument<Driver>;
export const DriverSchema = SchemaFactory.createForClass(Driver);
