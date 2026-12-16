import { describe, expect, it } from 'vitest';

import {
  formatJakartaDateOnly,
  formatJakartaDateTime,
  isWithinCampaignWindow,
  jakartaWallTimeToUtcIso,
  toJakartaDateInputValue,
} from '@/lib/time/jakarta';

describe('Asia/Jakarta timezone and campaign deadline helpers', () => {
  it('converts Asia/Jakarta wall-clock deadline to exact UTC instant', () => {
    expect(jakartaWallTimeToUtcIso('2026-10-01T00:00')).toBe('2026-09-30T17:00:00.000Z');
    expect(jakartaWallTimeToUtcIso('2026-12-31T23:59:59')).toBe('2026-12-31T16:59:59.000Z');
    expect(jakartaWallTimeToUtcIso('2026-12-31T23:59:59.999')).toBe('2026-12-31T16:59:59.999Z');
  });

  it('rejects malformed or rolled-over invalid calendar dates', () => {
    expect(() => jakartaWallTimeToUtcIso('2026-12-31')).toThrow();
    expect(() => jakartaWallTimeToUtcIso('2026-02-30T12:00')).toThrow();
    expect(() => jakartaWallTimeToUtcIso('2026-04-31T08:00:00')).toThrow();
  });

  it('formats UTC timestamps cleanly in WIB and extracts date input values', () => {
    const formatted = formatJakartaDateTime('2026-12-14T12:00:00.000Z', 'id-ID');
    expect(formatted).toContain('WIB');
    expect(formatted).toContain('19');
    expect(formatJakartaDateOnly('2026-12-14T18:00:00.000Z', 'id-ID')).toContain('15');
    expect(formatJakartaDateTime('invalid-date')).toBe('—');
    expect(toJakartaDateInputValue('2026-12-14T18:00:00.000Z')).toBe('2026-12-15');
  });

  it('evaluates campaign window boundaries accurately', () => {
    const startUtc = jakartaWallTimeToUtcIso('2026-10-01T00:00:00');
    const deadlineUtc = jakartaWallTimeToUtcIso('2026-12-31T23:59:59');

    expect(isWithinCampaignWindow('2026-09-30T16:59:59.000Z', startUtc, deadlineUtc)).toBe(false);
    expect(isWithinCampaignWindow('2026-09-30T17:00:00.000Z', startUtc, deadlineUtc)).toBe(true);
    expect(isWithinCampaignWindow('2026-12-31T16:59:59.000Z', startUtc, deadlineUtc)).toBe(true);
    expect(isWithinCampaignWindow('2026-12-31T17:00:00.000Z', startUtc, deadlineUtc)).toBe(false);
  });
});
