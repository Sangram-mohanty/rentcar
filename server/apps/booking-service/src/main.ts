import { bootstrapMicroservice, SERVICES } from '../../../libs/common/src/index.js';
import { BookingModule } from './booking.module.js';

await bootstrapMicroservice(BookingModule, SERVICES.BOOKING);
