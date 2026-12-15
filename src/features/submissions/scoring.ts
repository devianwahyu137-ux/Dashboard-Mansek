export type RuleType =
  | 'fixed'
  | 'points_per_quantity'
  | 'threshold'
  | 'milestone'
  | 'authorized_bonus'
  | 'authorized_penalty'
  | 'correction';

export type RoundingMode = 'nearest_integer' | 'floor' | 'ceiling';

export interface PointRulePreviewInput {
  base_points: number;
  max_points: number;
  scoring_mode?: string | null;
  rule_type?: string | null;
  rounding_mode?: string | null;
  max_claim_quantity?: number | null;
  rule_config?: Record<string, unknown> | null;
}

export interface PointPreviewResult {
  points: number;
  exceedsMaxQuantity: boolean;
  insufficientMetric: boolean;
}

export interface ActivityFormFieldMeta {
  needsMetricInput: boolean;
  isRatingMetric: boolean;
  metricLabel: string;
  metricPlaceholder: string;
  canAutoTitle: boolean;
  titlePlaceholder: string;
  descriptionPlaceholder: string;
  evidenceRequired: boolean;
  notesRequired: boolean;
  categoryHelper: string;
}

function roundQuantity(raw: number, roundingMode: string | null | undefined): number {
  if (roundingMode === 'floor') return Math.floor(raw);
  if (roundingMode === 'ceiling') return Math.ceil(raw);
  return Math.round(raw);
}

/**
 * Resolves safe dynamic field visibility & category-contextual Indonesian copy
 * from configured rule types and categories without creating separate submission systems.
 */
export function getActivityFormFieldMeta(options: {
  categoryCode?: string | null;
  categoryName?: string | null;
  requiresAttachment?: boolean;
  rule?: PointRulePreviewInput | null;
}): ActivityFormFieldMeta {
  const categoryCode = (options.categoryCode ?? '').toUpperCase();
  const ruleType = options.rule?.rule_type ?? 'fixed';
  const config = options.rule?.rule_config ?? {};
  const unitHint = String(config.unit ?? '').toLowerCase();

  const needsMetricInput =
    ruleType === 'points_per_quantity' ||
    ruleType === 'threshold' ||
    ruleType === 'milestone' ||
    ruleType === 'authorized_bonus';

  const isRatingMetric = categoryCode === 'RATING_RACING' || unitHint.includes('rating');

  const canAutoTitle = ruleType === 'fixed';
  const evidenceRequired = Boolean(options.requiresAttachment || config.evidence_required === true);
  const notesRequired = Boolean(config.notes_required === true);

  if (categoryCode === 'TRADING_SAHAM') {
    return {
      needsMetricInput,
      isRatingMetric: false,
      metricLabel: 'Kuantitas / Nilai Pencapaian',
      metricPlaceholder: 'Contoh: 5 transaksi atau pencapaian milestone',
      canAutoTitle,
      titlePlaceholder: 'Contoh: Pencapaian Target Trading Mingguan',
      descriptionPlaceholder:
        'Jelaskan ringkas pencapaian trading tanpa mencantumkan nomor rekening, SID, atau data pribadi nasabah.',
      evidenceRequired,
      notesRequired,
      categoryHelper: 'Status bursa (Open/Closed) terpisah dari status persetujuan pengajuan Anda.',
    };
  }

  if (categoryCode === 'RATING_RACING') {
    return {
      needsMetricInput,
      isRatingMetric: true,
      metricLabel: 'Kuantitas / Nilai Pencapaian Rating',
      metricPlaceholder: 'Contoh: 4.8 atau jumlah rating tercapai',
      canAutoTitle,
      titlePlaceholder: 'Contoh: Pencapaian Peningkatan Rating Periode Desember',
      descriptionPlaceholder:
        'Cantumkan periode penilaian dan ringkasan pencapaian rating layanan Anda.',
      evidenceRequired,
      notesRequired,
      categoryHelper:
        'Poin rating dihitung dari aturan demonstrasi aktif dan diverifikasi Reviewer sebelum masuk klasemen.',
    };
  }

  return {
    needsMetricInput,
    isRatingMetric,
    metricLabel: isRatingMetric
      ? 'Kuantitas / Nilai Pencapaian Rating'
      : 'Kuantitas / Nilai Pencapaian',
    metricPlaceholder: isRatingMetric
      ? 'Contoh: 4.8 atau skor periode aktif'
      : 'Contoh: 1 sesi atau kontribusi acara',
    canAutoTitle,
    titlePlaceholder: 'Contoh: Kehadiran Townhall & Edukasi Regional',
    descriptionPlaceholder:
      'Cantumkan nama kegiatan, peran Anda (peserta/pembicara), dan tanggal pelaksanaan.',
    evidenceRequired,
    notesRequired,
    categoryHelper: `Kategori ${options.categoryName ?? 'General Event'}: cocok untuk kehadiran, edukasi, dan kontribusi program tim.`,
  };
}

/**
 * Mirrors PostgreSQL public.calculate_submission_points for transparent client/server preview.
 * Official awarded points are ALWAYS recomputed authoritatively inside PostgreSQL on approval.
 */
export function computeEstimatedPoints(
  rule: PointRulePreviewInput | null | undefined,
  declaredMetricValue: number | null | undefined,
): PointPreviewResult {
  if (!rule) {
    return { points: 0, exceedsMaxQuantity: false, insufficientMetric: false };
  }

  const ruleType = rule.rule_type ?? 'fixed';
  const needsMetric =
    ruleType === 'points_per_quantity' ||
    ruleType === 'threshold' ||
    ruleType === 'milestone' ||
    ruleType === 'authorized_bonus';

  const hasValidMetric =
    typeof declaredMetricValue === 'number' &&
    Number.isFinite(declaredMetricValue) &&
    declaredMetricValue > 0;

  if (needsMetric && !hasValidMetric) {
    return { points: 0, exceedsMaxQuantity: false, insufficientMetric: true };
  }

  const quantity =
    typeof declaredMetricValue === 'number' && Number.isFinite(declaredMetricValue)
      ? Math.max(0, declaredMetricValue)
      : 0;
  const exceedsMaxQuantity =
    typeof rule.max_claim_quantity === 'number' && quantity > rule.max_claim_quantity;

  const config = rule.rule_config ?? {};
  let points = rule.base_points;

  if (ruleType === 'points_per_quantity') {
    const perUnit = Number(config.points_per_unit ?? 0);
    const safePerUnit = Number.isFinite(perUnit) ? perUnit : 0;
    points = roundQuantity(quantity * safePerUnit, rule.rounding_mode);
  } else if (ruleType === 'threshold' || ruleType === 'milestone') {
    const milestonesRaw = config.milestones;
    if (Array.isArray(milestonesRaw)) {
      let bestThreshold = -1;
      for (const item of milestonesRaw) {
        if (item && typeof item === 'object') {
          const rec = item as { threshold?: unknown; points?: unknown };
          const threshold = Number(rec.threshold);
          const milestonePoints = Number(rec.points);
          if (
            Number.isFinite(threshold) &&
            Number.isFinite(milestonePoints) &&
            threshold <= quantity &&
            threshold > bestThreshold
          ) {
            bestThreshold = threshold;
            points = Math.round(milestonePoints);
          }
        }
      }
    }
  } else if (ruleType === 'authorized_penalty') {
    points = 0;
  }

  return {
    points: Math.max(0, Math.min(points, rule.max_points)),
    exceedsMaxQuantity,
    insufficientMetric: false,
  };
}
