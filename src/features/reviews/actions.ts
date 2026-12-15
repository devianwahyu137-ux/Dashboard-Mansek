'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireWorkspaceAccess } from '@/features/auth/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface ReviewActionState {
  ok: boolean;
  message?: string;
  error?: string;
}

const reviewSchema = z.object({
  submissionId: z.string().uuid(),
  decision: z.enum(['approved', 'rejected', 'revision_requested']),
  notes: z.string().trim().min(3, 'Alasan atau catatan review minimal 3 karakter.').max(3000),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

export async function processReviewAction(
  _previous: ReviewActionState,
  formData: FormData,
): Promise<ReviewActionState> {
  await requireWorkspaceAccess('/reviewer/queue');
  const parsed = reviewSchema.safeParse({
    submissionId: formData.get('submissionId'),
    decision: formData.get('decision'),
    notes: formData.get('notes'),
    idempotencyKey: formData.get('idempotencyKey') || undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Keputusan review tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const idempotencyKey = parsed.data.idempotencyKey ?? crypto.randomUUID();
  const { data, error } = await supabase.rpc('process_submission_review', {
    p_submission_id: parsed.data.submissionId,
    p_decision: parsed.data.decision,
    p_notes: parsed.data.notes,
    p_idempotency_key: idempotencyKey,
  });

  if (error) {
    return {
      ok: false,
      error:
        'Keputusan tidak dapat diproses. Pengajuan mungkin sudah diproses, berada di luar cakupan wilayah Anda, atau merupakan pengajuan milik Anda sendiri.',
    };
  }

  revalidatePath('/reviewer');
  revalidatePath('/reviewer/queue');
  revalidatePath(`/reviewer/queue/${parsed.data.submissionId}`);
  revalidatePath('/employee/submissions');
  revalidatePath('/employee');
  revalidatePath('/employee/leaderboard');

  const label =
    parsed.data.decision === 'approved'
      ? 'Pengajuan disetujui dan poin dicatat pada Point Ledger.'
      : parsed.data.decision === 'rejected'
        ? 'Pengajuan ditolak dengan alasan tercatat.'
        : 'Pengajuan dikembalikan kepada employee untuk revisi.';

  return { ok: true, message: label, ...(typeof data === 'object' && data ? data : {}) };
}
