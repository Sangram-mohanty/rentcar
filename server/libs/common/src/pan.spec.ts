import { normalizePan, validatePan } from './pan.js';

describe('PAN validation', () => {
  it('accepts a well-formed individual PAN', () => {
    expect(validatePan('ABCPE1234F')).toEqual({ valid: true });
    expect(validatePan('ABCPE1234F', { individualOnly: true })).toEqual({ valid: true });
  });

  it('normalises case and spaces', () => {
    expect(normalizePan(' abcpe 1234f ')).toBe('ABCPE1234F');
    expect(validatePan('abcpe1234f').valid).toBe(true);
  });

  it('rejects malformed values', () => {
    for (const pan of ['', 'ABCDE123F', 'ABCPE12345', '1BCPE1234F', 'ABCXE1234F', 'ABCPE1234FF']) {
      expect(validatePan(pan).valid, pan).toBe(false);
    }
  });

  it('can require an individual (4th char P)', () => {
    expect(validatePan('ABCCE1234F').valid).toBe(true);
    expect(validatePan('ABCCE1234F', { individualOnly: true }).valid).toBe(false);
  });
});
