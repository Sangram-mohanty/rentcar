import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { baseSchemaOptions, PanStatus, Role } from '../../../libs/common/src/index.js';

@Schema(baseSchemaOptions(['passwordHash']))
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ required: true, enum: Object.values(Role), index: true })
  role: Role;

  /** PAN number, unique across all users. Admin has none. */
  @Prop({ unique: true, sparse: true, uppercase: true, trim: true })
  pan?: string;

  /** Name exactly as printed on the PAN card. */
  @Prop({ trim: true })
  panName?: string;

  @Prop({ enum: Object.values(PanStatus), default: PanStatus.PENDING, index: true })
  panStatus: PanStatus;

  @Prop({ trim: true })
  panRemarks?: string;

  @Prop({ trim: true })
  address?: string;

  @Prop({ trim: true })
  city?: string;

  @Prop({ default: true })
  isActive: boolean;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
