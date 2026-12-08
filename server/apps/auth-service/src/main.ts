import { bootstrapMicroservice, SERVICES } from '../../../libs/common/src/index.js';
import { AuthModule } from './auth.module.js';

await bootstrapMicroservice(AuthModule, SERVICES.AUTH);
