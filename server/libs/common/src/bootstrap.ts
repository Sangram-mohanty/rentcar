import { Logger, type Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import type { SchemaOptions } from 'mongoose';
import { appConfig, type ServiceName } from './config.js';
import { AllRpcExceptionsFilter } from './rpc.js';

/** Starts a TCP microservice for the given service name. */
export async function bootstrapMicroservice(module: Type<unknown>, name: ServiceName): Promise<void> {
  const { host, port } = appConfig.services[name];
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(module, {
    transport: Transport.TCP,
    options: { host, port },
  });
  app.useGlobalFilters(new AllRpcExceptionsFilter());
  await app.listen();
  new Logger(name).log(`listening on tcp://${host}:${port}`);
}

/**
 * Schema options shared by all collections: timestamps, and JSON output with
 * `id` instead of `_id` (documents are serialised to JSON when sent over TCP).
 */
export function baseSchemaOptions(hiddenFields: string[] = []): SchemaOptions {
  return {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        delete ret._id;
        for (const field of hiddenFields) delete ret[field];
        return ret;
      },
    },
  };
}
