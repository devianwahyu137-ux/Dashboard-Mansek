import { describe, expect, it } from 'vitest';

import {
  normalizeProgramImportKey,
  previewLegacyCommandCenterImport,
} from '@/features/command-center/import';

describe('Validated Legacy Command Center JSON Import', () => {
  it('maps synthetic legacy backup tuples, detects duplicates, and keeps existing signatures safe', () => {
    const syntheticBackup = {
      schema: 'area3-collab-pilot-v1',
      dataset: '11111111-1111-4111-8111-111111111111',
      outbox: [],
      rows: [
        [
          'Program Edukasi Synthetic A',
          [1, 0, null, 0, 1],
          '2026-12-20',
          'Catatan sintetis',
          'Tindak lanjut demo',
          'trader',
          {
            _collabId: '22222222-2222-4222-8222-222222222222',
            deadline: '2026-12-20',
            schedule: { repeat: 'weekly', time: '10:00', reminder: '1', until: '2026-12-31' },
            statusRecords: {
              0: { state: 'approved' },
              1: { state: 'revision' },
            },
          },
        ],
        [
          'Program Sudah Ada',
          [0, null, null, null, null],
          'Belum tercantum',
          '—',
          'Follow up',
          'hnw',
        ],
      ],
    };

    const preview = previewLegacyCommandCenterImport(JSON.stringify(syntheticBackup), [
      {
        id: 'existing-1',
        externalCollabId: null,
        importKey: normalizeProgramImportKey('hnw', 'Program Sudah Ada'),
        portfolioCode: 'hnw',
        title: 'Program Sudah Ada',
      },
    ]);

    expect(preview.ok).toBe(true);
    expect(preview.createCount).toBe(1);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.errorCount).toBe(0);

    const mapped = preview.readyToCommitItems[0]!;
    expect(mapped.portfolioCode).toBe('trader');
    // Legacy index mapping: 0=Jabar, 1=JT-DIY, 2=Kalimantan, 3=AREA_3, 4=BUDDY
    expect(mapped.statuses).toEqual({
      JABAR_JUARA: 'approved',
      JATENG_DIY: 'revision',
      KALIMANTAN: 'na',
      AREA_3: 'open',
      BUDDY: 'legacy',
    });
    expect(mapped.scheduleRepeat).toBe('weekly');
    expect(mapped.scheduleTimeWib).toBe('10:00');
    expect(mapped.scheduleReminder).toBe('1');
  });

  it('rejects prototype pollution, non-empty outbox, dummy entries, and malformed rows cleanly', () => {
    const pollutedJson =
      '{"schema":"area3-collab-pilot-v1","rows":[],"__proto__":{"polluted":true}}';
    const polluted = previewLegacyCommandCenterImport(pollutedJson, []);
    expect(polluted.ok).toBe(false);
    expect(polluted.globalErrors[0]).toContain('Properti tidak aman');

    const badBatch = {
      schema: 'area3-collab-pilot-v1',
      outbox: [{ id: 'pending' }],
      rows: [
        ['Kegiatan dummy 1', [0, 0, 0, 0], 'Belum tercantum', '-', '-', 'hnw'],
        ['Program Kategori Salah', [0, 2, 0, 0], 'Belum tercantum', '-', '-', 'unknown_cat'],
      ],
    };
    const res = previewLegacyCommandCenterImport(badBatch, []);
    expect(res.ok).toBe(false);
    expect(res.globalErrors.some((e) => e.includes('outbox'))).toBe(true);
    expect(res.errorCount).toBeGreaterThanOrEqual(2);
    expect(res.rows[0]?.action).toBe('error');
    expect(res.rows[1]?.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('ignores malformed 36-char UUIDs and clears schedule fields when deadlineDate is missing', () => {
    const batch = {
      schema: 'area3-collab-pilot-v1',
      outbox: [],
      rows: [
        [
          'Program Tanpa Tanggal Target',
          [0, 0, 0, null, null],
          'Belum tercantum',
          'Catatan',
          'Aksi',
          'hnw',
          {
            _collabId: '------------------------------------',
            schedule: { repeat: 'weekly', time: '09:00', reminder: '1' },
          },
        ],
      ],
    };
    const preview = previewLegacyCommandCenterImport(batch, []);
    expect(preview.ok).toBe(true);
    expect(preview.readyToCommitItems[0]?.externalCollabId).toBeNull();
    expect(preview.readyToCommitItems[0]?.scheduleRepeat).toBe('none');
    expect(preview.readyToCommitItems[0]?.scheduleTimeWib).toBeNull();
    expect(preview.readyToCommitItems[0]?.scheduleReminder).toBe('off');
  });
});
