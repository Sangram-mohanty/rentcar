import {
  ArgumentsHost,
  Catch,
  HttpException,
  Logger,
  type DynamicModule,
  type RpcExceptionFilter,
} from '@nestjs/common';
import {
  ClientsModule,
  RpcException,
  Transport,
  type ClientProxy,
} from '@nestjs/microservices';
import { firstValueFrom, throwError, timeout, TimeoutError, type Observable } from 'rxjs';
import { appConfig, type ServiceName } from './config.js';

/** Error shape that travels over the wire between services. */
export interface RpcErrorPayload {
  statusCode: number;
  message: string | string[];
}

export function isRpcErrorPayload(value: unknown): value is RpcErrorPayload {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as RpcErrorPayload).statusCode === 'number' &&
    'message' in value
  );
}

/**
 * Converts anything thrown inside a microservice (Nest HttpExceptions,
 * Mongo duplicate keys, Mongoose validation errors...) into an RpcErrorPayload,
 * so the gateway can turn it back into the right HTTP status.
 */
@Catch()
export class AllRpcExceptionsFilter implements RpcExceptionFilter<unknown> {
  private readonly logger = new Logger('RpcExceptions');

  catch(exception: unknown, _host: ArgumentsHost): Observable<never> {
    return throwError(() => toRpcErrorPayload(exception, this.logger));
  }
}

export function toRpcErrorPayload(exception: unknown, logger?: Logger): RpcErrorPayload {
  if (exception instanceof RpcException) {
    const error = exception.getError();
    if (isRpcErrorPayload(error)) return error;
    return { statusCode: 500, message: String(error) };
  }
  if (exception instanceof HttpException) {
    const response = exception.getResponse();
    const message =
      typeof response === 'object' && response !== null && 'message' in response
        ? (response as { message: string | string[] }).message
        : exception.message;
    return { statusCode: exception.getStatus(), message };
  }
  if (isRpcErrorPayload(exception)) return exception;

  const err = exception as { code?: number; name?: string; message?: string; keyValue?: object };
  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'value';
    return { statusCode: 409, message: `This ${field} is already registered` };
  }
  if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    return { statusCode: 400, message: err.message ?? 'Invalid data' };
  }
  logger?.error(exception);
  return { statusCode: 500, message: 'Internal server error' };
}

/** Registers TCP clients for the given services (used by the gateway and booking service). */
export function registerServiceClients(...names: ServiceName[]): DynamicModule {
  return ClientsModule.register(
    names.map((name) => ({
      name,
      transport: Transport.TCP,
      options: appConfig.services[name],
    })),
  );
}

/**
 * Sends a request to another microservice and waits for the reply.
 * Rejects with an RpcErrorPayload (statusCode + message) on failure.
 */
export async function sendRequest<T>(
  client: ClientProxy,
  pattern: string,
  data: unknown,
  timeoutMs = 10000,
): Promise<T> {
  try {
    return await firstValueFrom(client.send<T>(pattern, data ?? {}).pipe(timeout(timeoutMs)));
  } catch (error) {
    if (error instanceof TimeoutError) {
      throw { statusCode: 504, message: `Service did not respond to ${pattern}` } satisfies RpcErrorPayload;
    }
    if (isRpcErrorPayload(error)) throw error;
    const code = (error as { code?: string })?.code;
    if (code === 'ECONNREFUSED') {
      throw { statusCode: 503, message: `Service for ${pattern} is unavailable` } satisfies RpcErrorPayload;
    }
    throw { statusCode: 500, message: (error as Error)?.message ?? 'Service error' } satisfies RpcErrorPayload;
  }
}
