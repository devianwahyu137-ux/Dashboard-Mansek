import { z } from 'zod';

export const SUBMISSION_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'revision_requested',
  'approved',
  'rejected',
  'withdrawn',
] as const;

export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const ALLOWED_SUBMISSION_TRANSITIONS: Record<SubmissionStatus, readonly SubmissionStatus[]> =
  {
    draft: ['submitted', 'withdrawn'],
    submitted: ['under_review', 'approved', 'rejected', 'revision_requested', 'withdrawn'],
    under_review: ['approved', 'rejected', 'revision_requested'],
    revision_requested: ['submitted', 'withdrawn'],
    approved: [],
    rejected: [],
    withdrawn: [],
  };

export function canTransitionSubmissionStatus(
  from: SubmissionStatus,
  to: SubmissionStatus,
): boolean {
  if (from === to) return true;
  return ALLOWED_SUBMISSION_TRANSITIONS[from].includes(to);
}

export const submissionDraftSchema = z.object({
  campaignId: z.string().uuid(),
  activityId: z.string().uuid(),
  pointRuleId: z.string().uuid(),
  idempotencyKey: z.string().min(8).max(120),
  title: z.string().trim().min(3, 'Judul pencapaian minimal 3 karakter').max(160),
  description: z.string().trim().max(2000).default(''),
  occurredAtUtc: z.string().datetime(),
  declaredMetricValue: z.number().nonnegative().nullable().default(null),
});
