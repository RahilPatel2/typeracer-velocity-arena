import { describe, expect, it } from 'vitest';
import {
  COUNTRY_OPTIONS,
  validateEmailClient,
  validateFullNameClient,
  validatePhoneClient,
  validateRegistrationClient,
} from '../authValidation';

describe('authValidation', () => {
  it('supports multiple international countries including IN, US, GB, AE, CA, AU', () => {
    const isos = new Set(COUNTRY_OPTIONS.map((c) => c.iso));
    for (const iso of ['IN', 'US', 'GB', 'AE', 'CA', 'AU']) {
      expect(isos.has(iso)).toBe(true);
    }
  });

  it('validates international names with spaces, hyphens, apostrophes, and Unicode', () => {
    expect(validateFullNameClient('Rahil Patel')).toBeNull();
    expect(validateFullNameClient('  José Álvarez  ')).toBeNull();
    expect(validateFullNameClient("O'Connor-Smith")).toBeNull();
    expect(validateFullNameClient('')).not.toBeNull();
    expect(validateFullNameClient('A')).not.toBeNull();
    expect(validateFullNameClient('Bad123Name')).not.toBeNull();
  });

  it('validates international mobile numbers via libphonenumber-js', () => {
    expect(validatePhoneClient('9876543210', 'IN')).toBeNull();
    expect(validatePhoneClient('415 555 2671', 'US')).toBeNull();
    expect(validatePhoneClient('7400 123456', 'GB')).toBeNull();
    expect(validatePhoneClient('50 123 4567', 'AE')).toBeNull();
    expect(validatePhoneClient('412 345 678', 'AU')).toBeNull();
    expect(validatePhoneClient('12345', 'IN')).not.toBeNull();
    expect(validatePhoneClient('abc', 'US')).not.toBeNull();
    expect(validatePhoneClient('', 'IN')).not.toBeNull();
  });

  it('validates email format and domain syntax strictly', () => {
    expect(validateEmailClient('rahil@example.com')).toBeNull();
    expect(validateEmailClient('first.last+tag@sub.domain.co')).toBeNull();
    expect(validateEmailClient('')).not.toBeNull();
    expect(validateEmailClient('no-at-sign.com')).not.toBeNull();
    expect(validateEmailClient('user@domain')).not.toBeNull();
    expect(validateEmailClient('user name@example.com')).not.toBeNull();
    expect(validateEmailClient('.bad@example.com')).not.toBeNull();
  });

  it('requires privacy consent and aggregates all validation errors', () => {
    const errs = validateRegistrationClient({
      fullName: '',
      countryCode: 'IN',
      mobileNumber: '123',
      email: 'invalid',
      privacyAccepted: false,
    });
    expect(errs.fullName).toBeDefined();
    expect(errs.mobileNumber).toBeDefined();
    expect(errs.email).toBeDefined();
    expect(errs.privacyAccepted).toBeDefined();
  });
});
