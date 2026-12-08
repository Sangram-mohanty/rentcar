import { calculateDetention, calculateFinalBill, countNights, estimateFare } from './pricing.js';
import { pricingConfig } from './config.js';

// Times written in IST (+05:30) so the night boundaries are easy to read.
const ist = (s: string) => new Date(`${s}+05:30`);

describe('countNights', () => {
  it('is 0 for a same-day trip', () => {
    expect(countNights(ist('2026-12-10T08:00:00'), ist('2026-12-10T22:00:00'))).toBe(0);
  });

  it('counts each midnight crossed in IST', () => {
    expect(countNights(ist('2026-12-10T22:00:00'), ist('2026-12-11T08:00:00'))).toBe(1);
    expect(countNights(ist('2026-12-10T09:00:00'), ist('2026-12-13T09:00:00'))).toBe(3);
  });

  it('is 0 when end is not after start', () => {
    expect(countNights(ist('2026-12-11T08:00:00'), ist('2026-12-10T08:00:00'))).toBe(0);
  });
});

describe('calculateDetention', () => {
  const end = ist('2026-12-10T18:00:00');

  it('charges nothing for an on-time or early return', () => {
    expect(calculateDetention(end, ist('2026-12-10T17:00:00')).detentionCharge).toBe(0);
  });

  it('charges nothing below 2 hours late', () => {
    expect(calculateDetention(end, ist('2026-12-10T19:59:00'))).toEqual({ delayMinutes: 119, detentionCharge: 0 });
  });

  it('charges 2000 for each full 2 hours late', () => {
    expect(calculateDetention(end, ist('2026-12-10T20:00:00')).detentionCharge).toBe(2000);
    expect(calculateDetention(end, ist('2026-12-10T21:59:00')).detentionCharge).toBe(2000);
    expect(calculateDetention(end, ist('2026-12-10T22:00:00')).detentionCharge).toBe(4000);
  });
});

describe('fares', () => {
  it('estimates at 16/km plus nights, owner earns 13/km', () => {
    const fare = estimateFare({
      estimatedKm: 100,
      startTime: ist('2026-12-10T09:00:00'),
      endTime: ist('2026-12-11T09:00:00'),
    });
    expect(fare).toMatchObject({
      kmCharge: 1600,
      nights: 1,
      nightStayCharge: 1000,
      detentionCharge: 0,
      total: 2600,
      ownerEarning: 1300,
      platformEarning: 1300,
    });
  });

  it('final bill uses actual km, actual nights and detention', () => {
    const bill = calculateFinalBill({
      actualKm: 250,
      actualStartTime: ist('2026-12-10T09:00:00'),
      scheduledEndTime: ist('2026-12-10T20:00:00'),
      actualEndTime: ist('2026-12-11T00:30:00'), // 4.5h late, crossed midnight
    });
    expect(bill).toMatchObject({
      km: 250,
      kmCharge: 4000,
      nights: 1,
      nightStayCharge: 1000,
      delayMinutes: 270,
      detentionCharge: 4000,
      total: 9000,
      ownerEarning: 3250,
      platformEarning: 5750,
    });
  });

  it('respects a custom configuration', () => {
    const fare = estimateFare(
      { estimatedKm: 10, startTime: ist('2026-12-10T09:00:00'), endTime: ist('2026-12-10T10:00:00') },
      { ...pricingConfig, customerRatePerKm: 20, ownerRatePerKm: 15 },
    );
    expect(fare).toMatchObject({ total: 200, ownerEarning: 150, platformEarning: 50 });
  });
});
