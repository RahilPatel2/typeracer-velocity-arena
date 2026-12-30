import { parsePhoneNumberFromString } from 'libphonenumber-js';

export interface CountryOption {
  iso: string;
  name: string;
  callingCode: string;
  flag: string;
  example: string;
}

export const COUNTRY_OPTIONS: CountryOption[] = [
  { iso: 'IN', name: 'India', callingCode: '+91', flag: 'IN', example: '98765 43210' },
  { iso: 'US', name: 'United States', callingCode: '+1', flag: 'US', example: '415 555 2671' },
  { iso: 'GB', name: 'United Kingdom', callingCode: '+44', flag: 'GB', example: '7400 123456' },
  { iso: 'AE', name: 'United Arab Emirates', callingCode: '+971', flag: 'AE', example: '50 123 4567' },
  { iso: 'CA', name: 'Canada', callingCode: '+1', flag: 'CA', example: '416 555 0198' },
  { iso: 'AU', name: 'Australia', callingCode: '+61', flag: 'AU', example: '412 345 678' },
  { iso: 'SG', name: 'Singapore', callingCode: '+65', flag: 'SG', example: '8123 4567' },
  { iso: 'DE', name: 'Germany', callingCode: '+49', flag: 'DE', example: '151 23456789' },
  { iso: 'FR', name: 'France', callingCode: '+33', flag: 'FR', example: '6 12 34 56 78' },
  { iso: 'NL', name: 'Netherlands', callingCode: '+31', flag: 'NL', example: '6 12345678' },
  { iso: 'ES', name: 'Spain', callingCode: '+34', flag: 'ES', example: '612 34 56 78' },
  { iso: 'IT', name: 'Italy', callingCode: '+39', flag: 'IT', example: '312 345 6789' },
  { iso: 'BR', name: 'Brazil', callingCode: '+55', flag: 'BR', example: '11 91234 5678' },
  { iso: 'MX', name: 'Mexico', callingCode: '+52', flag: 'MX', example: '55 1234 5678' },
  { iso: 'JP', name: 'Japan', callingCode: '+81', flag: 'JP', example: '90 1234 5678' },
  { iso: 'KR', name: 'South Korea', callingCode: '+82', flag: 'KR', example: '10 1234 5678' },
  { iso: 'NZ', name: 'New Zealand', callingCode: '+64', flag: 'NZ', example: '21 123 4567' },
  { iso: 'ZA', name: 'South Africa', callingCode: '+27', flag: 'ZA', example: '71 123 4567' },
  { iso: 'SA', name: 'Saudi Arabia', callingCode: '+966', flag: 'SA', example: '50 123 4567' },
  { iso: 'QA', name: 'Qatar', callingCode: '+974', flag: 'QA', example: '3312 3456' },
  { iso: 'MY', name: 'Malaysia', callingCode: '+60', flag: 'MY', example: '12 345 6789' },
  { iso: 'PH', name: 'Philippines', callingCode: '+63', flag: 'PH', example: '917 123 4567' },
  { iso: 'ID', name: 'Indonesia', callingCode: '+62', flag: 'ID', example: '812 345 6789' },
  { iso: 'PK', name: 'Pakistan', callingCode: '+92', flag: 'PK', example: '300 1234567' },
  { iso: 'BD', name: 'Bangladesh', callingCode: '+880', flag: 'BD', example: '1712 345678' },
  { iso: 'IE', name: 'Ireland', callingCode: '+353', flag: 'IE', example: '85 123 4567' },
  { iso: 'SE', name: 'Sweden', callingCode: '+46', flag: 'SE', example: '70 123 45 67' },
  { iso: 'NO', name: 'Norway', callingCode: '+47', flag: 'NO', example: '412 34 567' },
  { iso: 'CH', name: 'Switzerland', callingCode: '+41', flag: 'CH', example: '78 123 45 67' },
  { iso: 'PL', name: 'Poland', callingCode: '+48', flag: 'PL', example: '512 345 678' },
  { iso: 'TR', name: 'Turkey', callingCode: '+90', flag: 'TR', example: '532 123 45 67' },
  { iso: 'NG', name: 'Nigeria', callingCode: '+234', flag: 'NG', example: '802 123 4567' },
  { iso: 'KE', name: 'Kenya', callingCode: '+254', flag: 'KE', example: '712 345678' },
];

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phoneE164: string;
  countryCode: string;
  callingCode: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  accountStatus: string;
  registeredAt: number;
  lastLoginAt: number;
  verificationProviders: {
    emailVerificationConfigured: boolean;
    phoneVerificationConfigured: boolean;
  };
}

export interface AuthSessionInfo {
  createdAt: number;
  lastSeenAt?: number;
  expiresAt: number;
  ttlDays: number;
}

export interface RegistrationFormValues {
  fullName: string;
  countryCode: string;
  mobileNumber: string;
  email: string;
  privacyAccepted: boolean;
}

export type RegistrationErrors = Partial<Record<keyof RegistrationFormValues, string>>;

const EMAIL_FORMAT_RE =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

const NAME_ALLOWED_RE = /^[\p{L}\p{M}]+(?:\.?(?:[ '\-])[\p{L}\p{M}]+)*\.?$/u;

export function validateFullNameClient(raw: string): string | null {
  const collapsed = String(raw ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!collapsed) return 'Please enter your full name.';
  if (collapsed.length < 2) return 'Full name must be at least 2 characters.';
  if (collapsed.length > 80) return 'Full name must be 80 characters or fewer.';
  if (!NAME_ALLOWED_RE.test(collapsed)) {
    return 'Full name may contain letters, spaces, hyphens, apostrophes, and periods only.';
  }
  return null;
}

export function validateEmailClient(raw: string): string | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return 'Please enter your email address.';
  if (trimmed.length > 254) return 'Email address is too long.';
  if (/\s/.test(trimmed)) return 'Email address cannot contain spaces.';
  if (!EMAIL_FORMAT_RE.test(trimmed)) return 'Please enter a valid email address.';
  const [localPart, domain] = trimmed.split('@');
  if (!localPart || localPart.length > 64 || localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
    return 'Email username format is invalid.';
  }
  const labels = domain.split('.');
  const tld = labels[labels.length - 1];
  if (labels.length < 2 || !tld || tld.length < 2 || !/^[a-zA-Z]+$/.test(tld)) {
    return 'Please enter an email address with a valid domain.';
  }
  return null;
}

export function validatePhoneClient(rawPhone: string, countryCode: string): string | null {
  const cleaned = String(rawPhone ?? '').trim();
  const iso = String(countryCode ?? '').trim().toUpperCase();
  if (!cleaned) return 'Please enter your mobile number.';
  if (!/^[A-Z]{2}$/.test(iso)) return 'Please select a valid country code.';
  if (!/^[+\d\s\-().]+$/.test(cleaned)) return 'Mobile number contains invalid characters.';
  const parsed = parsePhoneNumberFromString(cleaned, iso as Parameters<typeof parsePhoneNumberFromString>[1]);
  if (!parsed || !parsed.isValid()) {
    return `Please enter a valid mobile number for ${iso}.`;
  }
  return null;
}

export function validateRegistrationClient(values: RegistrationFormValues): RegistrationErrors {
  const errors: RegistrationErrors = {};
  const nameErr = validateFullNameClient(values.fullName);
  if (nameErr) errors.fullName = nameErr;
  const phoneErr = validatePhoneClient(values.mobileNumber, values.countryCode);
  if (phoneErr) errors.mobileNumber = phoneErr;
  const emailErr = validateEmailClient(values.email);
  if (emailErr) errors.email = emailErr;
  if (!values.privacyAccepted) {
    errors.privacyAccepted = 'Please accept the Privacy Policy to create your account.';
  }
  return errors;
}

export function getCountryByIso(iso: string): CountryOption {
  return COUNTRY_OPTIONS.find((c) => c.iso === iso.toUpperCase()) || COUNTRY_OPTIONS[0];
}
