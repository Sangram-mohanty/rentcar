import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { appConfig, registerServiceClients, SERVICES } from '../../../libs/common/src/index.js';
import { JwtAuthGuard, RolesGuard } from './auth/guards.js';
import { AdminController } from './controllers/admin.controller.js';
import { AuthController } from './controllers/auth.controller.js';
import { BookingsController } from './controllers/bookings.controller.js';
import { OwnerController } from './controllers/owner.controller.js';
import { PublicController } from './controllers/public.controller.js';
import { RemoteService } from './remote.service.js';

@Module({
  imports: [
    JwtModule.register({ secret: appConfig.jwtSecret }),
    registerServiceClients(SERVICES.AUTH, SERVICES.CAR, SERVICES.DRIVER, SERVICES.BOOKING),
  ],
  controllers: [PublicController, AuthController, BookingsController, OwnerController, AdminController],
  providers: [
    RemoteService,
    // Order matters: authenticate first, then check roles.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class GatewayModule {}
