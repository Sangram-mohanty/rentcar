import { bootstrapMicroservice, SERVICES } from '../../../libs/common/src/index.js';
import { CarModule } from './car.module.js';

await bootstrapMicroservice(CarModule, SERVICES.CAR);
