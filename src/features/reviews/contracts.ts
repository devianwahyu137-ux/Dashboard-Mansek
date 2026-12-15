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

export const processReviewInputSchema = z.object({
  submissionId: z.string().uuid('ID pengajuan tidak valid.'),
  decision: z.enum(['approved', 'rejected', 'revision_requested']),
  notes: z
    .string()
    .trim()
    .min(3, 'Alasan atau catatan review minimal 3 karakter.')
    .max(3000, 'Catatan maksimal 3000 karakter.'),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

export type ReviewDecisionInput = z.infer<typeof reviewDecisionSchema>;
