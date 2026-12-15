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
}

function roundQuantity(raw: number, roundingMode: string | null | undefined): number {
  if (roundingMode === 'floor') return Math.floor(raw);
  if (roundingMode === 'ceiling') return Math.ceil(raw);
  return Math.round(raw);
}

/**
 * Mirrors PostgreSQL public.calculate_submission_points for transparent client/server preview.
 * Official awarded points are ALWAYS recomputed authoritatively inside PostgreSQL on approval.
 */
export function computeEstimatedPoints(
  rule: PointRulePreviewInput | null | undefined,
  declaredMetricValue: number | null | undefined,
): PointPreviewResult {
  if (!rule) return { points: 0, exceedsMaxQuantity: false };

  const quantity =
    typeof declaredMetricValue === 'number' && Number.isFinite(declaredMetricValue)
      ? Math.max(0, declaredMetricValue)
      : 0;
  const exceedsMaxQuantity =
    typeof rule.max_claim_quantity === 'number' && quantity > rule.max_claim_quantity;

  const ruleType = rule.rule_type ?? 'fixed';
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
  };
}
