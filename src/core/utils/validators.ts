export const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_NUMBER_REGEX = /^\+[1-9]\d{7,14}$/;
export const GSTIN_REGEX = /^[0-9A-Z]{15}$/;

export const COMMON_IANA_TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Dubai',
  'Europe/London',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'UTC',
] as const;

export function isValidSlug(value: string): boolean {
  return SLUG_REGEX.test(value);
}

export function normalizeSlugDraft(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_REGEX.test(value);
}

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function normalizePhoneNumber(value: string): string {
  return value.trim().replace(/[\s()-]+/g, '');
}

export function isValidPhoneNumber(value: string): boolean {
  const normalized = normalizePhoneNumber(value);
  return PHONE_NUMBER_REGEX.test(normalized);
}

export function isValidGstin(value: string): boolean {
  return GSTIN_REGEX.test(value.trim().toUpperCase());
}

export function isValidIanaTimezone(value: string): boolean {
  if (!value.trim()) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: value.trim() });
    return true;
  } catch {
    return false;
  }
}

export function isSafeHttpUrl(value: string | null | undefined): boolean {
  if (!value || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol === 'https:') return true;
    if (import.meta.env.DEV && parsed.protocol === 'http:') return true;
    return false;
  } catch {
    return false;
  }
}

export function isSafeInternalRedirect(path: string | null | undefined): path is string {
  if (!path) return false;
  return /^\/(?!\/)/.test(path) && !path.startsWith('/login') && !path.startsWith('/403');
}
