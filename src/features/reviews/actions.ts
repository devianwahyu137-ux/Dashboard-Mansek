'use server';

import { revalidatePath } from 'next/cache';

import { requireWorkspaceAccess } from '@/features/auth/server';
import { processReviewInputSchema } from '@/features/reviews/contracts';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface ReviewActionState {
  ok: boolean;
  message?: string;
  error?: string;
  submissionId?: string;
  decision?: 'approved' | 'rejected' | 'revision_requested';
  points?: number;
}

export async function processReviewAction(
  _previous: ReviewActionState,
  formData: FormData,
): Promise<ReviewActionState> {
  await requireWorkspaceAccess('/reviewer/queue');
  const parsed = processReviewInputSchema.safeParse({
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
    const rawMsg = error.message.toLowerCase();
    const friendly = rawMsg.includes('self-')
      ? 'Anda tidak dapat meninjau atau menyetujui pengajuan milik Anda sendiri.'
      : rawMsg.includes('scope')
        ? 'Pengajuan berada di luar cakupan wilayah atau tim Anda.'
        : rawMsg.includes('deadline')
          ? 'Batas waktu peninjauan kompetisi telah berakhir.'
          : rawMsg.includes('claim limit') || rawMsg.includes('frequency limit')
            ? 'Batas maksimum klaim yang disetujui untuk aktivitas/aturan ini telah tercapai.'
            : rawMsg.includes('not pending')
              ? 'Pengajuan ini sudah diproses sebelumnya.'
              : rawMsg.includes('inactive') || rawMsg.includes('eligible')
                ? 'Profil peserta sudah nonaktif atau tidak lagi terdaftar pada kompetisi ini.'
                : 'Keputusan tidak dapat diproses. Periksa status antrean dan hak akses Anda.';
    return {
      ok: false,
      error: friendly,
    };
  }

  revalidatePath('/home');
  revalidatePath('/reviewer');
  revalidatePath('/reviewer/queue');
  revalidatePath(`/reviewer/queue/${parsed.data.submissionId}`);
  revalidatePath('/admin');
  revalidatePath('/admin/reports');
  revalidatePath('/admin/audit');
  revalidatePath('/management');
  revalidatePath('/management/reports');
  revalidatePath('/employee/submissions');
  revalidatePath('/employee');
  revalidatePath('/employee/leaderboard');
  revalidatePath('/employee/rewards');

  const awarded =
    typeof data === 'object' && data && 'points' in data
      ? Number((data as { points?: number }).points ?? 0)
      : 0;

  const label =
    parsed.data.decision === 'approved'
      ? `Pengajuan disetujui (+${awarded} poin resmi tercatat).`
      : parsed.data.decision === 'rejected'
        ? 'Pengajuan ditolak dan alasan telah tercatat.'
        : 'Permintaan revisi dikirim ke peserta.';

  return {
    ok: true,
    message: label,
    submissionId: parsed.data.submissionId,
    decision: parsed.data.decision,
    points: awarded,
  };
}
