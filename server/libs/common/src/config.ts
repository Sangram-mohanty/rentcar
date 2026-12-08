/**
 * Central configuration shared by every microservice.
 * All values can be overridden with environment variables (see server/.env.example).
 */

function num(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(parsed) ? parsed : fallback;
}

export interface ServiceAddress {
  host: string;
  port: number;
}

export const SERVICES = {
  AUTH: 'AUTH_SERVICE',
  CAR: 'CAR_SERVICE',
  DRIVER: 'DRIVER_SERVICE',
  BOOKING: 'BOOKING_SERVICE',
} as const;

export type ServiceName = (typeof SERVICES)[keyof typeof SERVICES];

export const appConfig = {
  mongoUri: process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27037',
  jwtSecret: process.env.JWT_SECRET ?? 'change-this-secret-in-production',
  jwtExpiresInSeconds: num(process.env.JWT_EXPIRES_IN_SECONDS, 60 * 60 * 24),
  gatewayPort: num(process.env.GATEWAY_PORT, 3300),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:4500',
  admin: {
    name: process.env.ADMIN_NAME ?? 'Super Admin',
    email: (process.env.ADMIN_EMAIL ?? 'admin@rentcar.local').toLowerCase(),
    password: process.env.ADMIN_PASSWORD ?? 'Admin@123',
  },
  services: {
    [SERVICES.AUTH]: {
      host: process.env.AUTH_SERVICE_HOST ?? '127.0.0.1',
      port: num(process.env.AUTH_SERVICE_PORT, 4301),
    },
    [SERVICES.CAR]: {
      host: process.env.CAR_SERVICE_HOST ?? '127.0.0.1',
      port: num(process.env.CAR_SERVICE_PORT, 4302),
    },
    [SERVICES.DRIVER]: {
      host: process.env.DRIVER_SERVICE_HOST ?? '127.0.0.1',
      port: num(process.env.DRIVER_SERVICE_PORT, 4303),
    },
    [SERVICES.BOOKING]: {
      host: process.env.BOOKING_SERVICE_HOST ?? '127.0.0.1',
      port: num(process.env.BOOKING_SERVICE_PORT, 4304),
    },
  } satisfies Record<ServiceName, ServiceAddress>,
};

/** Business pricing rules (all amounts in INR). */
export const pricingConfig = {
  /** What the customer pays per km. */
  customerRatePerKm: num(process.env.CUSTOMER_RATE_PER_KM, 16),
  /** What the car owner earns per km. The difference is the platform margin. */
  ownerRatePerKm: num(process.env.OWNER_RATE_PER_KM, 13),
  /** Detention charge applied for every full block of delay. */
  detentionCharge: num(process.env.DETENTION_CHARGE, 2000),
  /** Size of one delay block in hours (2 hours => 2000 per 2 hours late). */
  detentionBlockHours: num(process.env.DETENTION_BLOCK_HOURS, 2),
  /** Charge for every night the trip spans. */
  nightStayCharge: num(process.env.NIGHT_STAY_CHARGE, 1000),
  /** Timezone offset used to decide when a "night" passes (IST = +330 minutes). */
  timezoneOffsetMinutes: num(process.env.TIMEZONE_OFFSET_MINUTES, 330),
};

export type PricingConfig = typeof pricingConfig;
