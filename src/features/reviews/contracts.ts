import { z } from 'zod';

export const reviewDecisionSchema = z
  .object({
    submissionId: z.string().uuid(),
    decision: z.enum(['claimed_for_review', 'approved', 'rejected', 'revision_requested']),
    pointsDecided: z.number().int().nonnegative().nullable(),
    notes: z.string().trim().max(1500).default(''),
    idempotencyKey: z.string().min(8).max(120),
  })
  .refine((val) => (val.decision === 'approved' ? val.pointsDecided !== null : true), {
    message: 'Nilai poin wajib diisi saat menyetujui pengajuan.',
    path: ['pointsDecided'],
  });

export type ReviewDecisionInput = z.infer<typeof reviewDecisionSchema>;
