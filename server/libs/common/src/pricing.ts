import { pricingConfig, type PricingConfig } from './config.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface PriceBreakdown {
  km: number;
  ratePerKm: number;
  kmCharge: number;
  nights: number;
  nightStayCharge: number;
  delayMinutes: number;
  detentionCharge: number;
  total: number;
  ownerEarning: number;
  platformEarning: number;
}

/**
 * Number of nights a trip spans: how many times it crosses local midnight.
 * A same-day trip has 0 nights; 10 PM -> 8 AM next day has 1 night.
 */
export function countNights(
  start: Date,
  end: Date,
  cfg: PricingConfig = pricingConfig,
): number {
  if (end <= start) return 0;
  const offset = cfg.timezoneOffsetMinutes * 60 * 1000;
  const startDay = Math.floor((start.getTime() + offset) / DAY_MS);
  const endDay = Math.floor((end.getTime() + offset) / DAY_MS);
  return Math.max(0, endDay - startDay);
}

/**
 * Detention charge: one charge per FULL delay block.
 * With defaults: < 2h late => 0, 2h-3h59m late => 2000, 4h-5h59m => 4000, ...
 */
export function calculateDetention(
  scheduledEnd: Date,
  actualEnd: Date,
  cfg: PricingConfig = pricingConfig,
): { delayMinutes: number; detentionCharge: number } {
  const delayMs = actualEnd.getTime() - scheduledEnd.getTime();
  if (delayMs <= 0) return { delayMinutes: 0, detentionCharge: 0 };
  const blocks = Math.floor(delayMs / (cfg.detentionBlockHours * HOUR_MS));
  return {
    delayMinutes: Math.floor(delayMs / 60000),
    detentionCharge: blocks * cfg.detentionCharge,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function build(
  km: number,
  nights: number,
  delayMinutes: number,
  detentionCharge: number,
  cfg: PricingConfig,
): PriceBreakdown {
  const kmCharge = round2(km * cfg.customerRatePerKm);
  const nightStayCharge = nights * cfg.nightStayCharge;
  const total = round2(kmCharge + nightStayCharge + detentionCharge);
  const ownerEarning = round2(km * cfg.ownerRatePerKm);
  return {
    km,
    ratePerKm: cfg.customerRatePerKm,
    kmCharge,
    nights,
    nightStayCharge,
    delayMinutes,
    detentionCharge,
    total,
    ownerEarning,
    platformEarning: round2(total - ownerEarning),
  };
}

/** Estimate shown to the customer when booking (no delay assumed). */
export function estimateFare(
  input: { estimatedKm: number; startTime: Date; endTime: Date },
  cfg: PricingConfig = pricingConfig,
): PriceBreakdown {
  return build(
    input.estimatedKm,
    countNights(input.startTime, input.endTime, cfg),
    0,
    0,
    cfg,
  );
}

/** Final bill once the trip is completed. */
export function calculateFinalBill(
  input: {
    actualKm: number;
    actualStartTime: Date;
    scheduledEndTime: Date;
    actualEndTime: Date;
  },
  cfg: PricingConfig = pricingConfig,
): PriceBreakdown {
  const nights = countNights(input.actualStartTime, input.actualEndTime, cfg);
  const { delayMinutes, detentionCharge } = calculateDetention(
    input.scheduledEndTime,
    input.actualEndTime,
    cfg,
  );
  return build(input.actualKm, nights, delayMinutes, detentionCharge, cfg);
}
