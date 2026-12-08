import { bootstrapMicroservice, SERVICES } from '../../../libs/common/src/index.js';
import { DriverModule } from './driver.module.js';

await bootstrapMicroservice(DriverModule, SERVICES.DRIVER);
