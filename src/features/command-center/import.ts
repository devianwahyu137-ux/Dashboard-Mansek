import {
  CC_PORTFOLIO_CODES,
  CC_STATUS_CODES,
  type CcPortfolioCode,
  type CcStatusCode,
} from '@/features/command-center/contracts';
import { parseIsoDateParts } from '@/features/command-center/calculations';
import { type CcScopeCode } from '@/lib/auth/rbac';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 500;
const LEGACY_SCOPE_AT_INDEX: readonly CcScopeCode[] = [
  'JABAR_JUARA',
  'JATENG_DIY',
  'KALIMANTAN',
  'AREA_3',
  'BUDDY',
];
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface ExistingProgramSignature {
  id: string;
  externalCollabId: string | null;
  importKey: string | null;
  portfolioCode: CcPortfolioCode;
  title: string;
}

export interface LegacyMappedProgram {
  rowNumber: number;
  portfolioCode: CcPortfolioCode;
  externalCollabId: string | null;
  importKey: string;
  title: string;
  deadlineLabel: string;
  deadlineDate: string | null;
  rhythmLabel: string;
  scheduleRepeat: 'none' | 'daily' | 'weekly' | 'monthly';
  scheduleTimeWib: string | null;
  scheduleReminder: 'off' | '0' | '1' | '3' | '7';
  scheduleUntil: string | null;
  notes: string;
  nextAction: string;
  picName: string;
  targetSummary: string;
  isKpiProtected: boolean;
  hoNotes: string;
  hoAction: string;
  hoPic: string;
  hoTarget: string;
  hoSource: string;
  archivedAt: string | null;
  statuses: Record<CcScopeCode, CcStatusCode>;
}

export interface LegacyImportRowPreview {
  rowNumber: number;
  title: string;
  portfolioCode: CcPortfolioCode | null;
  action: 'create' | 'duplicate_skip' | 'error';
  duplicateReason?: string;
  errors: string[];
  warnings: string[];
  mapped?: LegacyMappedProgram;
}

export interface LegacyImportPreviewResult {
  ok: boolean;
  formatDetected: 'collab_backup_v1' | 'raw_matrix_rows' | 'unknown';
  totalRows: number;
  createCount: number;
  duplicateCount: number;
  errorCount: number;
  warningCount: number;
  globalErrors: string[];
  rows: LegacyImportRowPreview[];
  readyToCommitItems: LegacyMappedProgram[];
}

export function normalizeProgramImportKey(portfolioCode: string, title: string): string {
  const normTitle = title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${portfolioCode}:${normTitle}`;
}

function assertNoDangerousKeys(value: unknown, depth = 0): void {
  if (depth > 25) {
    throw new Error('Struktur JSON terlalu dalam.');
  }
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoDangerousKeys(item, depth + 1);
    }
    return;
  }
  for (const key of Object.getOwnPropertyNames(value)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Properti tidak aman terdeteksi dalam JSON: ${key}`);
    }
    assertNoDangerousKeys((value as Record<string, unknown>)[key], depth + 1);
  }
}

function resolveLegacyScopeStatus(
  rawBit: unknown,
  metaRecord: Record<string, unknown> | undefined,
): CcStatusCode | null {
  if (rawBit !== null && rawBit !== 0 && rawBit !== 1) {
    return null;
  }
  if (rawBit === null) return 'na';
  const rawState = typeof metaRecord?.state === 'string' ? metaRecord.state : '';
  if (rawState === 'approved') {
    return rawBit === 1 ? 'approved' : 'open';
  }
  if ((CC_STATUS_CODES as readonly string[]).includes(rawState)) {
    return rawState as CcStatusCode;
  }
  return rawBit === 1 ? 'legacy' : 'open';
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isProtectedLegacyTitle(title: string): boolean {
  const normalized = title.toLowerCase().trim();
  return ['mass to pareto', 'pre eligible margin', 'dormant activation', 'daytrade'].some(
    (prefix) => normalized.startsWith(prefix),
  );
}

export function previewLegacyCommandCenterImport(
  rawInput: string | unknown,
  existingPrograms: readonly ExistingProgramSignature[],
): LegacyImportPreviewResult {
  const globalErrors: string[] = [];

  let parsedUnknown: unknown = rawInput;
  if (typeof rawInput === 'string') {
    if (new TextEncoder().encode(rawInput).byteLength > MAX_IMPORT_BYTES) {
      return {
        ok: false,
        formatDetected: 'unknown',
        totalRows: 0,
        createCount: 0,
        duplicateCount: 0,
        errorCount: 1,
        warningCount: 0,
        globalErrors: ['Ukuran payload melebihi batas 5 MB.'],
        rows: [],
        readyToCommitItems: [],
      };
    }
    try {
      parsedUnknown = JSON.parse(rawInput);
    } catch {
      return {
        ok: false,
        formatDetected: 'unknown',
        totalRows: 0,
        createCount: 0,
        duplicateCount: 0,
        errorCount: 1,
        warningCount: 0,
        globalErrors: ['Format JSON tidak valid dan tidak dapat diuraikan.'],
        rows: [],
        readyToCommitItems: [],
      };
    }
  }

  try {
    assertNoDangerousKeys(parsedUnknown);
  } catch (err) {
    return {
      ok: false,
      formatDetected: 'unknown',
      totalRows: 0,
      createCount: 0,
      duplicateCount: 0,
      errorCount: 1,
      warningCount: 0,
      globalErrors: [err instanceof Error ? err.message : 'Struktur JSON tidak aman.'],
      rows: [],
      readyToCommitItems: [],
    };
  }

  let formatDetected: LegacyImportPreviewResult['formatDetected'] = 'unknown';
  let rawRows: unknown[] = [];

  if (Array.isArray(parsedUnknown)) {
    formatDetected = 'raw_matrix_rows';
    rawRows = parsedUnknown;
  } else if (parsedUnknown && typeof parsedUnknown === 'object') {
    const obj = parsedUnknown as Record<string, unknown>;
    if (obj.schema === 'area3-collab-pilot-v1' && Array.isArray(obj.rows)) {
      formatDetected = 'collab_backup_v1';
      rawRows = obj.rows;
      if (Array.isArray(obj.outbox) && obj.outbox.length > 0) {
        globalErrors.push('Backup memiliki antrean sinkronisasi lokal (outbox) yang belum kosong.');
      }
    }
  }

  if (formatDetected === 'unknown') {
    return {
      ok: false,
      formatDetected,
      totalRows: 0,
      createCount: 0,
      duplicateCount: 0,
      errorCount: 1,
      warningCount: 0,
      globalErrors: [
        'Format berkas tidak dikenali. Gunakan backup JSON AREA 3 (area3-collab-pilot-v1) atau array baris Matrix.',
      ],
      rows: [],
      readyToCommitItems: [],
    };
  }

  if (rawRows.length === 0) {
    return {
      ok: false,
      formatDetected,
      totalRows: 0,
      createCount: 0,
      duplicateCount: 0,
      errorCount: 1,
      warningCount: 0,
      globalErrors: ['Berkas impor tidak memiliki baris program.'],
      rows: [],
      readyToCommitItems: [],
    };
  }

  if (rawRows.length > MAX_IMPORT_ROWS) {
    return {
      ok: false,
      formatDetected,
      totalRows: rawRows.length,
      createCount: 0,
      duplicateCount: 0,
      errorCount: 1,
      warningCount: 0,
      globalErrors: [
        `Jumlah baris (${rawRows.length}) melebihi batas maksimum ${MAX_IMPORT_ROWS}.`,
      ],
      rows: [],
      readyToCommitItems: [],
    };
  }

  const existingByCollabId = new Set(
    existingPrograms.map((p) => p.externalCollabId).filter((v): v is string => Boolean(v)),
  );
  const existingByKey = new Set<string>();
  for (const existing of existingPrograms) {
    if (existing.importKey) existingByKey.add(existing.importKey);
    existingByKey.add(normalizeProgramImportKey(existing.portfolioCode, existing.title));
  }

  const seenCollabInBatch = new Set<string>();
  const seenKeysInBatch = new Set<string>();
  const rowPreviews: LegacyImportRowPreview[] = [];
  const readyToCommitItems: LegacyMappedProgram[] = [];

  let createCount = 0;
  let duplicateCount = 0;
  let errorCount = globalErrors.length;
  let warningCount = 0;

  rawRows.forEach((entry, index) => {
    const rowNumber = index + 1;
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!Array.isArray(entry) || entry.length < 6 || entry.length > 7) {
      errors.push('Baris harus berupa array 6 atau 7 elemen.');
      errorCount += 1;
      rowPreviews.push({
        rowNumber,
        title: `Baris ${rowNumber}`,
        portfolioCode: null,
        action: 'error',
        errors,
        warnings,
      });
      return;
    }

    const title = cleanString(entry[0], 240);
    if (title.length < 2) {
      errors.push('Judul program minimal 2 karakter.');
    }
    if (/^kegiatan dummy\s/i.test(title)) {
      errors.push('Judul dummy tidak diizinkan dalam impor.');
    }

    const rawPortfolio = cleanString(entry[5], 40);
    const portfolioCode = (CC_PORTFOLIO_CODES as readonly string[]).includes(rawPortfolio)
      ? (rawPortfolio as CcPortfolioCode)
      : null;
    if (!portfolioCode) {
      errors.push(`Kategori portfolio tidak valid: "${rawPortfolio || '-'}".`);
    }

    const rawStatusArr = entry[1];
    if (!Array.isArray(rawStatusArr) || (rawStatusArr.length !== 4 && rawStatusArr.length !== 5)) {
      errors.push('Array status wilayah harus berisi 4 atau 5 elemen.');
    }

    const meta =
      entry[6] && typeof entry[6] === 'object' && !Array.isArray(entry[6])
        ? (entry[6] as Record<string, unknown>)
        : {};

    const statusRecords =
      (meta.statusRecords as Record<string, Record<string, unknown>> | undefined) ??
      (meta.approvals as Record<string, Record<string, unknown>> | undefined) ??
      {};

    const statuses: Record<CcScopeCode, CcStatusCode> = {
      JABAR_JUARA: 'na',
      JATENG_DIY: 'na',
      KALIMANTAN: 'na',
      AREA_3: 'na',
      BUDDY: 'na',
    };

    if (Array.isArray(rawStatusArr)) {
      for (let j = 0; j < LEGACY_SCOPE_AT_INDEX.length; j += 1) {
        const scopeCode = LEGACY_SCOPE_AT_INDEX[j]!;
        const bit = j < rawStatusArr.length ? rawStatusArr[j] : null;
        const resolved = resolveLegacyScopeStatus(bit, statusRecords[String(j)]);
        if (!resolved) {
          errors.push(`Nilai status tidak valid pada indeks wilayah ${j}.`);
        } else {
          statuses[scopeCode] = resolved;
        }
      }
    }

    let externalCollabId: string | null = null;
    if (typeof meta._collabId === 'string' && meta._collabId.trim()) {
      const candidate = meta._collabId.trim();
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(candidate)) {
        externalCollabId = candidate.toLowerCase();
      } else {
        warnings.push('Format _collabId diabaikan karena bukan UUID valid.');
      }
    }

    const rawDeadlineDate = cleanString(meta.deadline, 20);
    let deadlineDate: string | null = null;
    if (rawDeadlineDate) {
      if (parseIsoDateParts(rawDeadlineDate)) {
        deadlineDate = rawDeadlineDate;
      } else {
        warnings.push(`Tanggal terstruktur "${rawDeadlineDate}" tidak valid dan dikosongkan.`);
      }
    }

    const sched =
      meta.schedule && typeof meta.schedule === 'object' && !Array.isArray(meta.schedule)
        ? (meta.schedule as Record<string, unknown>)
        : {};
    const rawRepeat = ['none', 'daily', 'weekly', 'monthly'].includes(String(sched.repeat))
      ? (String(sched.repeat) as LegacyMappedProgram['scheduleRepeat'])
      : 'none';
    const rawTime = cleanString(sched.time, 10);
    const parsedTimeWib = /^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime) ? rawTime : null;
    const rawReminder = ['off', '0', '1', '3', '7'].includes(String(sched.reminder))
      ? (String(sched.reminder) as LegacyMappedProgram['scheduleReminder'])
      : 'off';
    const rawUntil = cleanString(sched.until, 20);
    const parsedUntil =
      rawUntil && parseIsoDateParts(rawUntil) && (!deadlineDate || rawUntil >= deadlineDate)
        ? rawUntil
        : null;

    const hasScheduleWithoutDeadline =
      !deadlineDate &&
      (rawRepeat !== 'none' ||
        parsedTimeWib !== null ||
        rawReminder !== 'off' ||
        parsedUntil !== null);
    if (hasScheduleWithoutDeadline) {
      warnings.push('Pengaturan jadwal/pengingat dikosongkan karena tanggal target belum diisi.');
    }

    const scheduleRepeat = hasScheduleWithoutDeadline ? 'none' : rawRepeat;
    const scheduleTimeWib = hasScheduleWithoutDeadline ? null : parsedTimeWib;
    const scheduleReminder = hasScheduleWithoutDeadline ? 'off' : rawReminder;
    const scheduleUntil = hasScheduleWithoutDeadline ? null : parsedUntil;

    let archivedAt: string | null = null;
    if (typeof meta.activityDeletedAt === 'string' && meta.activityDeletedAt.trim()) {
      const parsedTs = Date.parse(meta.activityDeletedAt);
      if (Number.isFinite(parsedTs)) {
        archivedAt = new Date(parsedTs).toISOString();
      }
    }

    if (errors.length > 0 || !portfolioCode) {
      errorCount += 1;
      warningCount += warnings.length;
      rowPreviews.push({
        rowNumber,
        title: title || `Baris ${rowNumber}`,
        portfolioCode,
        action: 'error',
        errors,
        warnings,
      });
      return;
    }

    const importKey = normalizeProgramImportKey(portfolioCode, title);
    let duplicateReason: string | undefined;

    if (externalCollabId && existingByCollabId.has(externalCollabId)) {
      duplicateReason = 'ID kolaborasi sudah terdaftar di database.';
    } else if (existingByKey.has(importKey)) {
      duplicateReason = 'Program dengan kategori dan judul yang sama sudah ada di database.';
    } else if (externalCollabId && seenCollabInBatch.has(externalCollabId)) {
      duplicateReason = 'Duplikat ID kolaborasi di dalam berkas impor.';
    } else if (seenKeysInBatch.has(importKey)) {
      duplicateReason = 'Duplikat kategori dan judul di dalam berkas impor.';
    }

    if (externalCollabId) seenCollabInBatch.add(externalCollabId);
    seenKeysInBatch.add(importKey);

    if (duplicateReason) {
      duplicateCount += 1;
      warningCount += warnings.length;
      rowPreviews.push({
        rowNumber,
        title,
        portfolioCode,
        action: 'duplicate_skip',
        duplicateReason,
        errors: [],
        warnings,
      });
      return;
    }

    const mapped: LegacyMappedProgram = {
      rowNumber,
      portfolioCode,
      externalCollabId,
      importKey,
      title,
      deadlineLabel: cleanString(entry[2], 160) || 'Belum tercantum',
      deadlineDate,
      rhythmLabel: cleanString(meta.rhythm, 120),
      scheduleRepeat,
      scheduleTimeWib,
      scheduleReminder,
      scheduleUntil,
      notes: cleanString(entry[3], 4000) || '—',
      nextAction: cleanString(entry[4], 2000),
      picName: cleanString(meta.pic, 160),
      targetSummary: cleanString(meta.target, 300),
      isKpiProtected: isProtectedLegacyTitle(title),
      hoNotes: cleanString(meta.hoNote, 2000),
      hoAction: cleanString(meta.hoAction, 2000),
      hoPic: cleanString(meta.hoPIC, 160),
      hoTarget: cleanString(meta.hoTarget, 300),
      hoSource: cleanString(meta.hoSource, 160) || 'Legacy JSON Import',
      archivedAt,
      statuses,
    };

    createCount += 1;
    warningCount += warnings.length;
    readyToCommitItems.push(mapped);
    rowPreviews.push({
      rowNumber,
      title,
      portfolioCode,
      action: 'create',
      errors: [],
      warnings,
      mapped,
    });
  });

  return {
    ok: errorCount === 0 && globalErrors.length === 0,
    formatDetected,
    totalRows: rawRows.length,
    createCount,
    duplicateCount,
    errorCount,
    warningCount,
    globalErrors,
    rows: rowPreviews,
    readyToCommitItems,
  };
}
