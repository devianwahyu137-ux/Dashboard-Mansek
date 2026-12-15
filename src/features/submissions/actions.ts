'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { requireWorkspaceAccess } from '@/features/auth/server';
import { computeEstimatedPoints } from '@/features/submissions/scoring';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface SubmissionActionState {
  ok: boolean;
  error?: string;
}

const createSubmissionSchema = z.object({
  campaignId: z.string().uuid('Campaign tidak valid.'),
  activityId: z.string().uuid('Aktivitas tidak valid.'),
  pointRuleId: z.string().uuid('Aturan poin tidak valid.'),
  idempotencyKey: z.string().min(8).max(120).optional(),
  title: z.string().trim().min(3, 'Judul pencapaian minimal 3 karakter.').max(160),
  description: z.string().trim().max(1600),
  evidenceReference: z.string().trim().max(300).optional(),
  occurredAt: z.string().min(1, 'Tanggal pencapaian wajib diisi.'),
  declaredMetricValue: z.coerce
    .number()
    .nonnegative('Nilai pencapaian tidak boleh negatif.')
    .optional(),
});

export async function createSubmissionAction(
  _previousState: SubmissionActionState,
  formData: FormData,
): Promise<SubmissionActionState> {
  const user = await requireWorkspaceAccess('/employee/submissions/new');
  const parsed = createSubmissionSchema.safeParse({
    campaignId: formData.get('campaignId'),
    activityId: formData.get('activityId'),
    pointRuleId: formData.get('pointRuleId'),
    idempotencyKey: formData.get('idempotencyKey') || undefined,
    title: formData.get('title'),
    description: formData.get('description') ?? '',
    evidenceReference: formData.get('evidenceReference') ?? '',
    occurredAt: formData.get('occurredAt'),
    declaredMetricValue:
      formData.get('declaredMetricValue') === '' ? undefined : formData.get('declaredMetricValue'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data pengajuan belum lengkap.' };
  }

  const supabase = await createSupabaseServerClient();
  const occurredAt = new Date(`${parsed.data.occurredAt}T12:00:00+07:00`);
  if (Number.isNaN(occurredAt.getTime())) {
    return { ok: false, error: 'Tanggal pencapaian tidak valid.' };
  }

  const { data: activity, error: activityError } = await supabase
    .from('activities')
    .select('id, campaign_id, category_id, is_active, categories(code, is_submittable)')
    .eq('id', parsed.data.activityId)
    .eq('campaign_id', parsed.data.campaignId)
    .eq('is_active', true)
    .maybeSingle();

  const category = !activity
    ? null
    : Array.isArray(activity.categories)
      ? activity.categories[0]
      : activity.categories;

  if (
    activityError ||
    !activity ||
    category?.is_submittable === false ||
    category?.code === 'MASTER_LEADERBOARD'
  ) {
    return { ok: false, error: 'Aktivitas atau kategori tidak tersedia untuk pengajuan langsung.' };
  }

  const { data: rule, error: ruleError } = await supabase
    .from('point_rules')
    .select(
      'id, activity_id, base_points, max_points, scoring_mode, rule_type, rounding_mode, max_claim_quantity, rule_config, is_active',
    )
    .eq('id', parsed.data.pointRuleId)
    .eq('activity_id', parsed.data.activityId)
    .eq('is_active', true)
    .maybeSingle();

  if (ruleError || !rule) {
    return { ok: false, error: 'Aturan poin yang dipilih tidak tersedia.' };
  }

  if (!user.regionId) {
    return { ok: false, error: 'Region profil belum tersedia. Hubungi administrator.' };
  }

  const preview = computeEstimatedPoints(
    {
      base_points: rule.base_points,
      max_points: rule.max_points,
      scoring_mode: rule.scoring_mode,
      rule_type: rule.rule_type,
      rounding_mode: rule.rounding_mode,
      max_claim_quantity: rule.max_claim_quantity,
      rule_config: rule.rule_config as Record<string, unknown> | null,
    },
    parsed.data.declaredMetricValue ?? null,
  );

  if (preview.exceedsMaxQuantity) {
    return {
      ok: false,
      error: `Nilai pencapaian melebihi batas klaim maksimal (${rule.max_claim_quantity}).`,
    };
  }

  const fullDescription = parsed.data.evidenceReference
    ? `${parsed.data.description}\n\nReferensi Bukti: ${parsed.data.evidenceReference}`.trim()
    : parsed.data.description;

  const idempotencyKey = parsed.data.idempotencyKey ?? crypto.randomUUID();

  const { error: insertError } = await supabase.from('submissions').insert({
    campaign_id: parsed.data.campaignId,
    activity_id: activity.id,
    point_rule_id: rule.id,
    user_id: user.id,
    region_id: user.regionId,
    team_id: user.teamId,
    idempotency_key: idempotencyKey,
    title: parsed.data.title,
    description: fullDescription,
    occurred_at: occurredAt.toISOString(),
    declared_metric_value: parsed.data.declaredMetricValue ?? null,
    claimed_points: preview.points,
    status: 'submitted',
  });

  if (insertError) {
    if (insertError.code === '23505') {
      return {
        ok: false,
        error: 'Pengajuan duplikat terdeteksi. Periksa Riwayat Pengajuan sebelum mencoba lagi.',
      };
    }
    return {
      ok: false,
      error:
        'Pengajuan tidak dapat disimpan. Pastikan campaign masih aktif, belum melewati batas waktu WIB, dan Anda terdaftar eligible.',
    };
  }

  revalidatePath('/employee/submissions');
  revalidatePath('/employee');
  redirect('/employee/submissions?submitted=1');
}

export async function resubmitRevisionAction(
  _previousState: SubmissionActionState,
  formData: FormData,
): Promise<SubmissionActionState> {
  const user = await requireWorkspaceAccess('/employee/submissions');
  const submissionId = z.string().uuid().safeParse(formData.get('submissionId'));
  if (!submissionId.success) {
    return { ok: false, error: 'Pengajuan tidak valid.' };
  }

  const updateSchema = z.object({
    title: z.string().trim().min(3, 'Judul pencapaian minimal 3 karakter.').max(160),
    description: z.string().trim().max(2000),
    occurredAt: z.string().min(1, 'Tanggal pencapaian wajib diisi.'),
    declaredMetricValue: z.coerce
      .number()
      .nonnegative('Nilai pencapaian tidak boleh negatif.')
      .optional(),
  });
  const parsed = updateSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description') ?? '',
    occurredAt: formData.get('occurredAt'),
    declaredMetricValue:
      formData.get('declaredMetricValue') === '' ? undefined : formData.get('declaredMetricValue'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data revisi belum lengkap.' };
  }

  const supabase = await createSupabaseServerClient();
  const occurredAt = new Date(`${parsed.data.occurredAt}T12:00:00+07:00`);
  if (Number.isNaN(occurredAt.getTime())) {
    return { ok: false, error: 'Tanggal pencapaian tidak valid.' };
  }

  const { data: submission } = await supabase
    .from('submissions')
    .select('id, status, user_id')
    .eq('id', submissionId.data)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!submission || submission.status !== 'revision_requested') {
    return {
      ok: false,
      error: 'Hanya pengajuan berstatus Perlu Revisi yang dapat diajukan ulang.',
    };
  }

  const { error } = await supabase
    .from('submissions')
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      occurred_at: occurredAt.toISOString(),
      declared_metric_value: parsed.data.declaredMetricValue ?? null,
      status: 'submitted',
    })
    .eq('id', submissionId.data)
    .eq('user_id', user.id)
    .eq('status', 'revision_requested');

  if (error) {
    return { ok: false, error: 'Revisi belum dapat disimpan. Silakan coba lagi.' };
  }

  revalidatePath('/employee/submissions');
  revalidatePath(`/employee/submissions/${submissionId.data}`);
  revalidatePath('/employee');
  redirect('/employee/submissions?resubmitted=1');
}

export async function withdrawSubmissionAction(
  _prev: SubmissionActionState,
  formData: FormData,
): Promise<SubmissionActionState> {
  const user = await requireWorkspaceAccess('/employee/submissions');
  const submissionId = z.string().uuid().safeParse(formData.get('submissionId'));
  if (!submissionId.success) {
    return { ok: false, error: 'Pengajuan tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('submissions')
    .update({ status: 'withdrawn' })
    .eq('id', submissionId.data)
    .eq('user_id', user.id)
    .in('status', ['draft', 'submitted', 'revision_requested']);

  if (error) {
    return { ok: false, error: 'Pengajuan tidak dapat dibatalkan saat ini.' };
  }

  revalidatePath('/employee/submissions');
  revalidatePath(`/employee/submissions/${submissionId.data}`);
  revalidatePath('/employee');
  redirect('/employee/submissions?withdrawn=1');
}

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const user = await requireWorkspaceAccess('/employee');
  const notificationId = z.string().uuid().safeParse(formData.get('notificationId'));
  if (!notificationId.success) return;

  const supabase = await createSupabaseServerClient();
  await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', notificationId.data)
    .eq('user_id', user.id);

  revalidatePath('/employee');
}
