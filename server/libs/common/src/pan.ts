/**
 * PAN (Permanent Account Number) format: 5 letters, 4 digits, 1 letter, e.g. ABCPE1234F.
 * The 4th character is the holder type; 'P' means an individual person.
 * This is a format check only: real ownership is confirmed by an admin
 * (or a KYC provider can be plugged in later).
 */
export const PAN_REGEX = /^[A-Z]{3}[ABCFGHLJPT][A-Z][0-9]{4}[A-Z]$/;

export function normalizePan(pan: string): string {
  return (pan ?? '').replace(/\s+/g, '').toUpperCase();
}

export function validatePan(
  pan: string,
  options: { individualOnly?: boolean } = {},
): { valid: boolean; reason?: string } {
  const value = normalizePan(pan);
  if (!PAN_REGEX.test(value)) {
    return { valid: false, reason: 'PAN must look like ABCPE1234F (5 letters, 4 digits, 1 letter)' };
  }
  if (options.individualOnly && value[3] !== 'P') {
    return { valid: false, reason: 'PAN must belong to an individual (4th character must be P)' };
  }
  return { valid: true };
}
