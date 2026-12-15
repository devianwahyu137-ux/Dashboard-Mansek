import { describe, expect, it } from 'vitest';

import { loginSchema } from '@/features/auth/schemas';
import { isCategorySubmittable } from '@/features/campaigns/contracts';
import { computeReversalDelta, sumLedgerPoints } from '@/features/ledger/contracts';
import { reviewDecisionSchema } from '@/features/reviews/contracts';
import { canTransitionSubmissionStatus } from '@/features/submissions/contracts';
import { computeEstimatedPoints } from '@/features/submissions/scoring';

describe('domain contracts and validation rules', () => {
  it('blocks direct submissions to Master Leaderboard or inactive categories', () => {
    expect(
      isCategorySubmittable({
        code: 'MASTER_LEADERBOARD',
        isSubmittable: true,
        isActive: true,
      }),
    ).toBe(false);

    expect(
      isCategorySubmittable({
        code: 'TRADING_SAHAM',
        isSubmittable: true,
        isActive: true,
      }),
    ).toBe(true);

    expect(
      isCategorySubmittable({
        code: 'GENERAL_EVENT',
        isSubmittable: false,
        isActive: true,
      }),
    ).toBe(false);
  });

  it('enforces valid submission status transitions and locks terminal states', () => {
    expect(canTransitionSubmissionStatus('draft', 'submitted')).toBe(true);
    expect(canTransitionSubmissionStatus('submitted', 'under_review')).toBe(true);
    expect(canTransitionSubmissionStatus('under_review', 'revision_requested')).toBe(true);
    expect(canTransitionSubmissionStatus('revision_requested', 'submitted')).toBe(true);
    expect(canTransitionSubmissionStatus('draft', 'approved')).toBe(false);
    expect(canTransitionSubmissionStatus('approved', 'rejected')).toBe(false);
    expect(canTransitionSubmissionStatus('rejected', 'submitted')).toBe(false);
    expect(canTransitionSubmissionStatus('withdrawn', 'submitted')).toBe(false);
  });

  it('computes exact compensating reversal deltas and derives total points from ledger', () => {
    const reversal = computeReversalDelta(150);
    expect(reversal).toBe(-150);
    expect(
      sumLedgerPoints([{ pointsDelta: 150 }, { pointsDelta: reversal }, { pointsDelta: 50 }]),
    ).toBe(50);
    expect(() => computeReversalDelta(0)).toThrow();
  });

  it('validates login and review decision schemas at trust boundaries', () => {
    expect(loginSchema.safeParse({ email: 'bad-email', password: '123' }).success).toBe(false);
    expect(
      loginSchema.safeParse({ email: 'user@area3-demo.invalid', password: 'Area3Demo!2026' })
        .success,
    ).toBe(true);

    const missingPointsApproval = reviewDecisionSchema.safeParse({
      submissionId: '90000000-0000-4000-8000-000000000001',
      decision: 'approved',
      pointsDecided: null,
      notes: 'Missing points',
      idempotencyKey: 'review-key-001',
    });
    expect(missingPointsApproval.success).toBe(false);
  });

  it('computes safe rule-based estimated points across rule types and caps', () => {
    expect(
      computeEstimatedPoints({ base_points: 50, max_points: 200, rule_type: 'fixed' }, 5),
    ).toEqual({ points: 50, exceedsMaxQuantity: false });

    expect(
      computeEstimatedPoints(
        {
          base_points: 0,
          max_points: 300,
          rule_type: 'points_per_quantity',
          rounding_mode: 'floor',
          max_claim_quantity: 10,
          rule_config: { points_per_unit: 33.4 },
        },
        3,
      ),
    ).toEqual({ points: 100, exceedsMaxQuantity: false });

    expect(
      computeEstimatedPoints(
        {
          base_points: 50,
          max_points: 500,
          rule_type: 'milestone',
          max_claim_quantity: 10,
          rule_config: {
            milestones: [
              { threshold: 5, points: 250 },
              { threshold: 10, points: 600 },
            ],
          },
        },
        12,
      ),
    ).toEqual({ points: 500, exceedsMaxQuantity: true });
  });
});
