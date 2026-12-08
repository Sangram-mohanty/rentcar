import { pricingConfig, Role } from '../../../libs/common/src/index.js';

/**
 * Hides the platform's margin from people who shouldn't see it:
 * - customers only see what they pay (₹16/km), never the owner rate or earnings;
 * - owners see their own earning but not the platform's;
 * - admins see everything.
 */

/** Pricing shown publicly: no owner rate. */
export function publicPricing() {
  const { ownerRatePerKm: _ownerRate, timezoneOffsetMinutes: _tz, ...rest } = pricingConfig;
  return rest;
}

type Breakdown = Record<string, unknown> | null | undefined;

export function stripBreakdown<T extends Breakdown>(price: T, role: Role | null): T {
  if (!price || role === Role.ADMIN) return price;
  const { platformEarning: _platform, ownerEarning, ...rest } = price as Record<string, unknown>;
  return (role === Role.OWNER ? { ...rest, ownerEarning } : rest) as T;
}

/** Removes margin fields from a booking's estimate and bill for the given viewer. */
export function forViewer<T>(booking: T, role: Role | null): T {
  if (!booking || role === Role.ADMIN) return booking;
  const b = booking as Record<string, unknown>;
  return {
    ...b,
    estimate: stripBreakdown(b.estimate as Breakdown, role),
    ...(b.bill ? { bill: stripBreakdown(b.bill as Breakdown, role) } : {}),
  } as T;
}
