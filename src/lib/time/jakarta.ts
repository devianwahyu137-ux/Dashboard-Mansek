export const BUSINESS_TIMEZONE = 'Asia/Jakarta';

/** Formats a UTC ISO timestamp or Date for user-facing display in Asia/Jakarta (WIB). */
export function formatJakartaDateTime(
  input: string | Date,
  locale: 'id-ID' | 'en-US' = 'id-ID',
): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  const formatted = new Intl.DateTimeFormat(locale, {
    timeZone: BUSINESS_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${formatted} WIB`;
}

/** Formats a UTC ISO timestamp or Date as calendar date in Asia/Jakarta. */
export function formatJakartaDateOnly(
  input: string | Date,
  locale: 'id-ID' | 'en-US' = 'id-ID',
): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat(locale, {
    timeZone: BUSINESS_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** Returns YYYY-MM-DD in Asia/Jakarta for HTML date input prefill. */
export function toJakartaDateInputValue(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return year && month && day ? `${year}-${month}-${day}` : '';
}

/** Converts a local Asia/Jakarta wall-clock date/time string (YYYY-MM-DDTHH:mm[:ss[.SSS]]) into UTC ISO string. */
export function jakartaWallTimeToUtcIso(jakartaLocalIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{3}))?)?$/.exec(
    jakartaLocalIso,
  );
  if (!match) {
    throw new Error('Expected YYYY-MM-DDTHH:mm[:ss[.SSS]] wall-clock timestamp.');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? '0');
  const millis = Number(match[7] ?? '0');

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    throw new Error('Invalid Asia/Jakarta wall-clock component values.');
  }

  // Verify calendar date does not silently roll over (e.g. 2026-02-30 -> March)
  const checkUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, second, millis));
  if (
    checkUtc.getUTCFullYear() !== year ||
    checkUtc.getUTCMonth() !== month - 1 ||
    checkUtc.getUTCDate() !== day
  ) {
    throw new Error('Invalid calendar date provided for Asia/Jakarta wall-clock timestamp.');
  }

  const frac = match[7] ? `.${match[7]}` : '';
  const normalized = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6] ?? '00'}${frac}+07:00`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid Asia/Jakarta wall-clock timestamp.');
  }

  return date.toISOString();
}

/** Safe wrapper for form/filter YYYY-MM-DD inputs anchored to Asia/Jakarta time. */
export function safeJakartaDateToUtcIso(
  dateOnly: string,
  timeOfDay: '00:00:00' | '12:00:00' | '23:59:59' | '23:59:59.999' = '00:00:00',
): string | null {
  try {
    return jakartaWallTimeToUtcIso(`${dateOnly.trim()}T${timeOfDay}`);
  } catch {
    return null;
  }
}

/** Evaluates whether a UTC instant falls within [startsAt, deadlineAt] inclusive. */
export function isWithinCampaignWindow(
  instantUtc: string | Date,
  startsAtUtc: string | Date,
  deadlineAtUtc: string | Date,
): boolean {
  const nowMs = (typeof instantUtc === 'string' ? new Date(instantUtc) : instantUtc).getTime();
  const startMs = (typeof startsAtUtc === 'string' ? new Date(startsAtUtc) : startsAtUtc).getTime();
  const endMs = (
    typeof deadlineAtUtc === 'string' ? new Date(deadlineAtUtc) : deadlineAtUtc
  ).getTime();

  if (Number.isNaN(nowMs) || Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return false;
  }

  return nowMs >= startMs && nowMs <= endMs;
}
