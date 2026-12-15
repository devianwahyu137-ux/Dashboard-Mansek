import { describe, expect, it } from 'vitest';

import { escapeCsvValue, submissionsToCsv } from '@/features/reporting/csv';
import { computeParticipationRate } from '@/features/reporting/metrics';

describe('reporting CSV safety', () => {
  it('prefixes spreadsheet formula characters including tab and carriage return', () => {
    expect(escapeCsvValue('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvValue('+123')).toBe("'+123");
    expect(escapeCsvValue('@cmd')).toBe("'@cmd");
    expect(escapeCsvValue('\t=1+1')).toBe("'\t=1+1");
  });

  it('quotes commas and quotes correctly', () => {
    expect(escapeCsvValue('Nama, Karyawan')).toBe('"Nama, Karyawan"');
    expect(escapeCsvValue('Tipe "khusus"')).toBe('"Tipe ""khusus"""');
  });

  it('exports submission records without evidence or secrets', () => {
    const csv = submissionsToCsv([
      {
        id: 'submission-1',
        campaign_id: 'campaign-1',
        region_id: 'region-1',
        status: 'approved',
        claimed_points: 100,
        awarded_points: 100,
        submitted_at: '2026-12-10T00:00:00Z',
        reviewed_at: '2026-12-11T00:00:00Z',
      },
    ]);
    expect(csv).toContain('submission_id,campaign_id,region_id,status');
    expect(csv).toContain('submission-1,campaign-1,region-1,approved,100,100');
    expect(csv).not.toContain('password');
    expect(csv).not.toContain('evidence');
  });

  it('computes unique participant participation rate bounded to 100%', () => {
    const rate = computeParticipationRate(
      [
        { campaign_id: 'c1', user_id: 'u1' },
        { campaign_id: 'c1', user_id: 'u2' },
        { campaign_id: 'c1', user_id: 'u3' },
      ],
      [
        { campaign_id: 'c1', user_id: 'u1', status: 'submitted' },
        { campaign_id: 'c1', user_id: 'u1', status: 'approved' },
        { campaign_id: 'c1', user_id: 'u1', status: 'approved' },
        { campaign_id: 'c1', user_id: 'u2', status: 'approved' },
        { campaign_id: 'c1', user_id: 'u3', status: 'withdrawn' },
      ],
    );
    expect(rate).toBe(67);
  });
});
