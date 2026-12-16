import { z } from 'zod';

import { CC_SCOPE_CODES, type CcScopeCode } from '@/lib/auth/rbac';

export const CC_PORTFOLIO_CODES = [
  'hnw',
  'trader',
  'aspirasi',
  'strategic',
  'eskalasi',
  'pipeline',
] as const;
export type CcPortfolioCode = (typeof CC_PORTFOLIO_CODES)[number];

export const CC_STATUS_CODES = ['na', 'open', 'pending', 'revision', 'approved', 'legacy'] as const;
export type CcStatusCode = (typeof CC_STATUS_CODES)[number];

export const CC_KPI_CODES = [
  'pre_eligible_margin',
  'mass_to_pareto',
  'dormant_activation',
  'daytrade',
] as const;
export type CcKpiCode = (typeof CC_KPI_CODES)[number];

export const CC_REGION_CODES = ['JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN'] as const;
export type CcRegionCode = (typeof CC_REGION_CODES)[number];

/** Display column order matching legacy Mission Control Matrix: Jabar, JT-DIY, Kal, Buddy, Area 3. */
export const CC_MATRIX_SCOPE_ORDER: readonly CcScopeCode[] = [
  'JABAR_JUARA',
  'JATENG_DIY',
  'KALIMANTAN',
  'BUDDY',
  'AREA_3',
];

export const CC_PORTFOLIO_LABELS: Record<CcPortfolioCode, string> = {
  hnw: 'HNW / Mandatory HO',
  trader: 'Trader Community',
  aspirasi: 'Aspirasi Wilayah',
  strategic: 'Strategic Issues',
  eskalasi: 'Form Eskalasi',
  pipeline: 'Potensi FU Pipeline/Akuisisi',
};

export const CC_STATUS_LABELS: Record<CcStatusCode, string> = {
  na: 'N/A · Belum berlaku',
  open: 'Open',
  pending: 'Menunggu',
  revision: 'Revisi',
  approved: 'Disetujui',
  legacy: 'Historis Done',
};

export const CC_STATUS_RANK: Record<CcStatusCode, number> = {
  na: 0,
  open: 1,
  pending: 2,
  revision: 3,
  approved: 4,
  legacy: 5,
};

export interface CcProgramScopeRow {
  id: string;
  programId: string;
  scopeCode: CcScopeCode;
  regionId: string | null;
  assignedPicUserId: string | null;
  status: CcStatusCode;
  statusNote: string;
  evidenceRef: string;
  hoResult: string;
  version: number;
  updatedBy: string | null;
  updatedAt: string;
}

export interface CcProgramRecord {
  id: string;
  portfolioCode: CcPortfolioCode;
  portfolioName: string;
  externalCollabId: string | null;
  importKey: string | null;
  title: string;
  originalTitle: string | null;
  deadlineLabel: string;
  deadlineDate: string | null;
  rhythmLabel: string;
  scheduleRepeat: 'none' | 'daily' | 'weekly' | 'monthly';
  scheduleTimeWib: string | null;
  scheduleReminder: 'off' | '0' | '1' | '3' | '7';
  scheduleUntil: string | null;
  routineKey: string | null;
  notes: string;
  nextAction: string;
  picName: string;
  targetSummary: string;
  priorityRank: number;
  isKpiProtected: boolean;
  hoNotes: string;
  hoAction: string;
  hoPic: string;
  hoTarget: string;
  hoSource: string;
  hoUpdatedAt: string | null;
  archivedAt: string | null;
  version: number;
  scopes: Record<CcScopeCode, CcProgramScopeRow>;
}

export interface CcKpiDefinitionRow {
  id: string;
  code: CcKpiCode;
  name: string;
  programId: string | null;
  unit: 'count' | 'percent';
  areaAggregation: 'target_ratio' | 'unweighted_mean';
  defaultTarget: number | null;
  displayOrder: number;
}

export interface CcKpiRegionValue {
  regionId: string;
  regionCode: CcRegionCode;
  regionName: string;
  actualValue: number;
  targetValue: number | null;
  sourceKind: 'seed' | 'manual' | 'ho_verified';
  sourceNote: string;
  observationVersion: number;
  targetVersion: number | null;
  updatedAt: string;
}

const isoDateOptional = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.')
  .nullable()
  .optional()
  .or(z.literal('').transform(() => null));

const timeWibOptional = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Format jam WIB harus HH:MM.')
  .nullable()
  .optional()
  .or(z.literal('').transform(() => null));

export const ccUpdateStatusSchema = z.object({
  programId: z.string().uuid('ID program tidak valid.'),
  scopeCode: z.enum(CC_SCOPE_CODES),
  status: z.enum(CC_STATUS_CODES),
  note: z.string().trim().max(2000).default(''),
  evidenceRef: z.string().trim().max(300).default(''),
  expectedVersion: z.coerce.number().int().positive('Versi perubahan tidak valid.'),
});

export const ccUpsertProgramSchema = z
  .object({
    programId: z.string().uuid().nullable().optional(),
    portfolioCode: z.enum(CC_PORTFOLIO_CODES),
    title: z.string().trim().min(2, 'Nama kegiatan minimal 2 karakter.').max(240),
    deadlineLabel: z.string().trim().max(160).default('Belum tercantum'),
    deadlineDate: isoDateOptional,
    rhythmLabel: z.string().trim().max(120).default(''),
    scheduleRepeat: z.enum(['none', 'daily', 'weekly', 'monthly']).default('none'),
    scheduleTimeWib: timeWibOptional,
    scheduleReminder: z.enum(['off', '0', '1', '3', '7']).default('off'),
    scheduleUntil: isoDateOptional,
    notes: z.string().trim().max(4000).default(''),
    nextAction: z.string().trim().max(2000).default(''),
    picName: z.string().trim().max(160).default(''),
    targetSummary: z.string().trim().max(300).default(''),
    scopeStatuses: z.record(z.enum(CC_SCOPE_CODES), z.enum(CC_STATUS_CODES)).optional(),
    expectedVersion: z.coerce.number().int().positive().nullable().optional(),
  })
  .superRefine((val, ctx) => {
    const hasSchedule =
      val.scheduleRepeat !== 'none' ||
      val.scheduleReminder !== 'off' ||
      Boolean(val.scheduleTimeWib);
    if (hasSchedule && !val.deadlineDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['deadlineDate'],
        message: 'Isi tanggal awal kegiatan saat mengaktifkan jadwal atau pengingat.',
      });
    }
    if (val.scheduleUntil && val.deadlineDate && val.scheduleUntil < val.deadlineDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['scheduleUntil'],
        message: 'Tanggal akhir pengulangan tidak boleh sebelum tanggal awal.',
      });
    }
  });

export const ccArchiveProgramSchema = z.object({
  programId: z.string().uuid('ID program tidak valid.'),
  archive: z.boolean(),
  expectedVersion: z.coerce.number().int().positive('Versi program tidak valid.'),
});

export const ccUpdateKpiObservationSchema = z.object({
  kpiCode: z.enum(CC_KPI_CODES),
  regionCode: z.enum(CC_REGION_CODES),
  actualValue: z.coerce
    .number()
    .finite('Nilai KPI harus berupa angka valid.')
    .min(0, 'Nilai KPI tidak boleh negatif.')
    .max(999_999_999, 'Nilai KPI melebihi batas maksimum.'),
  sourceKind: z.enum(['seed', 'manual', 'ho_verified']).default('manual'),
  sourceNote: z.string().trim().max(500).default(''),
  expectedVersion: z.coerce.number().int().positive('Versi KPI tidak valid.'),
});

export const ccUpdateKpiTargetSchema = z.object({
  kpiCode: z.enum(CC_KPI_CODES),
  regionCode: z.enum(CC_REGION_CODES),
  targetValue: z.coerce
    .number()
    .int('Target bulanan harus bilangan bulat positif.')
    .min(1, 'Target minimal 1.')
    .max(999_999, 'Target maksimal 999.999.'),
  expectedVersion: z.coerce.number().int().positive('Versi target tidak valid.'),
});

export const ccCaptureSnapshotSchema = z.object({
  periodMonth: z
    .string()
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Format bulan harus YYYY-MM.')
    .optional(),
  captureMode: z.enum(['manual', 'auto_eom', 'ho_sync']).default('manual'),
  note: z.string().trim().max(500).default(''),
});

export const ccRadarArchiveSchema = z.object({
  archiveKey: z.string().trim().min(3).max(400),
  programId: z.string().uuid().nullable().optional(),
  itemTitle: z.string().trim().min(1).max(240),
  agendaDate: isoDateOptional,
  archiveKind: z.enum(['event', 'rule']),
  reason: z.enum(['manual', 'historis_done']).default('manual'),
});

export const ccWorkspacePreferenceSchema = z.object({
  presetType: z.enum(['priority_workspace', 'matrix_filter', 'radar_view', 'ui_shell']),
  name: z.string().trim().min(1, 'Nama preset wajib diisi.').max(80),
  config: z.record(z.string(), z.unknown()),
  isDefault: z.boolean().default(false),
});

export const ccAssignPermissionSchema = z.object({
  userId: z.string().uuid('ID pengguna tidak valid.'),
  accessLevel: z.enum(['viewer', 'pic', 'manager']),
  regionId: z.string().uuid().nullable().optional(),
  allowAreaScope: z.boolean().default(false),
  allowBuddyScope: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export function isConflictErrorMessage(message: string | null | undefined): boolean {
  return Boolean(message && message.includes('CONFLICT_VERSION'));
}

export function mapCommandCenterRpcError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (rawMessage.includes('CONFLICT_VERSION')) {
    return 'Data telah diperbarui oleh pengguna lain. Muat ulang data terbaru sebelum menyimpan perubahan Anda.';
  }
  if (lower.includes('management-only')) {
    return 'Akun Management bersifat baca-saja dan tidak dapat mengubah data operasional.';
  }
  if (lower.includes('self-approval')) {
    return 'Anda tidak dapat menyetujui sendiri status yang Anda ajukan sebagai Menunggu.';
  }
  if (lower.includes('not authorized') || lower.includes('administrators')) {
    return 'Anda tidak memiliki hak akses untuk mengubah cakupan atau data ini.';
  }
  if (lower.includes('archived')) {
    return 'Program sedang diarsipkan. Pulihkan terlebih dahulu sebelum mengubah status.';
  }
  return 'Permintaan tidak dapat diproses. Periksa ulang data dan hak akses Anda.';
}
