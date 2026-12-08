import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { appConfig } from '../../../libs/common/src/index.js';
import { GatewayModule } from './gateway.module.js';

const app = await NestFactory.create(GatewayModule);
app.setGlobalPrefix('api');
app.enableCors({ origin: appConfig.corsOrigin.split(',').map((o) => o.trim()) });
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);
app.enableShutdownHooks();
await app.listen(appConfig.gatewayPort);
new Logger('ApiGateway').log(`HTTP API on http://localhost:${appConfig.gatewayPort}/api`);
