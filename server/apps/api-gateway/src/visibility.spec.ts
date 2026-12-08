import { Role } from '../../../libs/common/src/index.js';
import { forViewer, publicPricing } from './visibility.js';

const price = { km: 100, ratePerKm: 16, kmCharge: 1600, total: 1600, ownerEarning: 1300, platformEarning: 300 };
const booking = { id: 'b1', estimate: price, bill: price };

describe('margin visibility', () => {
  it('public pricing shows the customer rate but not the owner rate', () => {
    expect(publicPricing()).toMatchObject({ customerRatePerKm: 16 });
    expect(publicPricing()).not.toHaveProperty('ownerRatePerKm');
  });

  it('customers see what they pay, no owner or platform earnings', () => {
    const b = forViewer(booking, Role.CUSTOMER);
    for (const p of [b.estimate, b.bill]) {
      expect(p).toMatchObject({ ratePerKm: 16, total: 1600 });
      expect(p).not.toHaveProperty('ownerEarning');
      expect(p).not.toHaveProperty('platformEarning');
    }
  });

  it('owners see their earning but not the platform margin', () => {
    const b = forViewer(booking, Role.OWNER);
    expect(b.bill).toMatchObject({ ownerEarning: 1300 });
    expect(b.bill).not.toHaveProperty('platformEarning');
  });

  it('admins see everything', () => {
    expect(forViewer(booking, Role.ADMIN)).toEqual(booking);
  });

  it('leaves a booking without a bill without one', () => {
    expect(forViewer({ id: 'b2', estimate: price }, Role.CUSTOMER)).not.toHaveProperty('bill');
  });
});
