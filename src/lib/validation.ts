const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s().-]{6,22}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function isValidOptionalPhone(phone: string): boolean {
  const clean = phone.trim();
  if (!clean) return true;
  if (!PHONE_RE.test(clean)) return false;
  const digits = clean.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function getLocalNowInTimezone(timezone: string): { dateIso: string; minutes: number } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
  } catch {
    parts = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
  }

  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  const dateIso = `${map.year}-${map.month}-${map.day}`;
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  return { dateIso, minutes: hour * 60 + minute };
}

export function addDaysToIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function subtractYearsFromIso(isoDate: string, years: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetYear = y - years;
  // Clamp Feb 29 -> Feb 28 for non-leap target years so max DOB stays valid
  const lastDay = new Date(Date.UTC(targetYear, m, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDay);
  return `${String(targetYear).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function isRealCalendarDate(isoDate: string): boolean {
  if (!DATE_RE.test(isoDate)) return false;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Exact calendar-age comparison without timezone drift.
 * Returns null when valid, or a user-friendly error message when invalid.
 */
export function validateDateOfBirth(
  dobIso: string,
  referenceDateIso: string,
  minAge = 18,
  context: 'account' | 'appointment' = 'account'
): string | null {
  const clean = dobIso.trim();
  if (!clean) {
    return 'Please enter your date of birth.';
  }
  if (!isRealCalendarDate(clean)) {
    return 'Please enter a valid date of birth.';
  }

  const [y, m, d] = clean.split('-').map(Number);
  const [ry, rm, rd] = referenceDateIso.split('-').map(Number);

  if (y < 1900) {
    return 'Please enter a valid birth year.';
  }
  if (clean > referenceDateIso) {
    return 'Date of birth cannot be in the future.';
  }

  let age = ry - y;
  if (rm < m || (rm === m && rd < d)) {
    age -= 1;
  }

  if (age > 120) {
    return 'Please check your date of birth.';
  }
  if (age < minAge) {
    return context === 'account'
      ? `You must be at least ${minAge} years old to create an account.`
      : `Guests must be at least ${minAge} years old on the date of their session.`;
  }

  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Please create a password.';
  if (password.length < 8) return 'Please choose a password with at least 8 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Please include both letters and at least one number in your password.';
  }
  return null;
}

export const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_REFERENCE_FILES = 5;
