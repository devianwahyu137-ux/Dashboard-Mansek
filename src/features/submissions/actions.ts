'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { requireSessionUser, requireWorkspaceAccess } from '@/features/auth/server';
import { computeEstimatedPoints } from '@/features/submissions/scoring';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { safeJakartaDateToUtcIso } from '@/lib/time/jakarta';

export interface SubmissionActionState {
  ok: boolean;
  error?: string;
}

const createSubmissionSchema = z.object({
  campaignId: z.string().uuid('Kompetisi tidak valid.'),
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
  const occurredAtIso = safeJakartaDateToUtcIso(parsed.data.occurredAt, '12:00:00');
  if (!occurredAtIso) {
    return { ok: false, error: 'Tanggal pencapaian tidak valid.' };
  }

  const { data: activity, error: activityError } = await supabase
    .from('activities')
    .select(
      'id, campaign_id, category_id, max_submissions_per_user, is_active, categories(code, is_submittable)',
    )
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
      'id, activity_id, base_points, max_points, scoring_mode, rule_type, rounding_mode, max_claim_quantity, claim_frequency_limit, rule_config, is_active',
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

  if (activity.max_submissions_per_user !== null) {
    const { count: activityCount } = await supabase
      .from('submissions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('activity_id', activity.id)
      .in('status', ['submitted', 'under_review', 'revision_requested', 'approved']);
    if ((activityCount ?? 0) >= activity.max_submissions_per_user) {
      return {
        ok: false,
        error: `Batas maksimal pengajuan aktivitas ini (${activity.max_submissions_per_user} kali) sudah tercapai.`,
      };
    }
  }

  if (rule.claim_frequency_limit !== null) {
    const { count: ruleCount } = await supabase
      .from('submissions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('point_rule_id', rule.id)
      .in('status', ['submitted', 'under_review', 'revision_requested', 'approved']);
    if ((ruleCount ?? 0) >= rule.claim_frequency_limit) {
      return {
        ok: false,
        error: `Frekuensi klaim aturan ini (maks. ${rule.claim_frequency_limit} kali) sudah tercapai.`,
      };
    }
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
  if (preview.points <= 0) {
    return {
      ok: false,
      error: 'Estimasi poin harus lebih besar dari 0 untuk diajukan. Periksa kuantitas pencapaian.',
    };
  }

  const fullDescription = parsed.data.evidenceReference
    ? `${parsed.data.description}\n\nReferensi Bukti: ${parsed.data.evidenceReference}`.trim()
    : parsed.data.description;

  const idempotencyKey = parsed.data.idempotencyKey ?? crypto.randomUUID();
  const duplicateKey = `${user.id}:${parsed.data.campaignId}:${activity.id}:${parsed.data.occurredAt}:${parsed.data.title.trim().toLowerCase()}`;

  const { data: insertedSubmission, error: insertError } = await supabase
    .from('submissions')
    .insert({
      campaign_id: parsed.data.campaignId,
      activity_id: activity.id,
      point_rule_id: rule.id,
      user_id: user.id,
      region_id: user.regionId,
      team_id: user.teamId,
      idempotency_key: idempotencyKey,
      duplicate_key: duplicateKey,
      title: parsed.data.title,
      description: fullDescription,
      occurred_at: occurredAtIso,
      declared_metric_value: parsed.data.declaredMetricValue ?? null,
      claimed_points: preview.points,
      status: 'submitted',
    })
    .select('id')
    .single();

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
        'Pengajuan tidak dapat disimpan. Pastikan kompetisi masih aktif, belum melewati batas waktu WIB, dan Anda terdaftar eligible.',
    };
  }

  revalidatePath('/employee/submissions');
  revalidatePath('/employee');
  revalidatePath('/', 'layout');
  redirect(`/employee/submissions?submitted=1&highlight=${insertedSubmission.id}`);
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
    description: z.string().trim().max(1600),
    evidenceReference: z.string().trim().max(300).optional(),
    occurredAt: z.string().min(1, 'Tanggal pencapaian wajib diisi.'),
    declaredMetricValue: z.coerce
      .number()
      .nonnegative('Nilai pencapaian tidak boleh negatif.')
      .optional(),
  });
  const parsed = updateSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description') ?? '',
    evidenceReference: formData.get('evidenceReference') ?? '',
    occurredAt: formData.get('occurredAt'),
    declaredMetricValue:
      formData.get('declaredMetricValue') === '' ? undefined : formData.get('declaredMetricValue'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data revisi belum lengkap.' };
  }

  const supabase = await createSupabaseServerClient();
  const occurredAtIso = safeJakartaDateToUtcIso(parsed.data.occurredAt, '12:00:00');
  if (!occurredAtIso) {
    return { ok: false, error: 'Tanggal pencapaian tidak valid.' };
  }

  const { data: submission } = await supabase
    .from('submissions')
    .select(
      'id, status, user_id, point_rule_id, point_rules(base_points, max_points, scoring_mode, rule_type, rounding_mode, max_claim_quantity, rule_config)',
    )
    .eq('id', submissionId.data)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!submission || submission.status !== 'revision_requested') {
    return {
      ok: false,
      error: 'Hanya pengajuan berstatus Perlu Revisi yang dapat diajukan ulang.',
    };
  }

  const rule = Array.isArray(submission.point_rules)
    ? submission.point_rules[0]
    : submission.point_rules;
  const recalculated = computeEstimatedPoints(
    rule
      ? {
          base_points: rule.base_points,
          max_points: rule.max_points,
          scoring_mode: rule.scoring_mode,
          rule_type: rule.rule_type,
          rounding_mode: rule.rounding_mode,
          max_claim_quantity: rule.max_claim_quantity,
          rule_config: rule.rule_config as Record<string, unknown> | null,
        }
      : null,
    parsed.data.declaredMetricValue ?? null,
  );

  if (recalculated.exceedsMaxQuantity) {
    return {
      ok: false,
      error: `Nilai pencapaian melebihi batas klaim maksimal (${rule?.max_claim_quantity}).`,
    };
  }
  if (recalculated.points <= 0) {
    return {
      ok: false,
      error: 'Estimasi poin hasil revisi harus lebih besar dari 0.',
    };
  }

  const cleanDescription = parsed.data.description
    .replace(/\n*Referensi Bukti:[\s\S]*$/i, '')
    .trim();
  const fullRevisionDescription = parsed.data.evidenceReference
    ? `${cleanDescription}\n\nReferensi Bukti: ${parsed.data.evidenceReference}`.trim()
    : cleanDescription;

  const { data: updatedSubmission, error } = await supabase
    .from('submissions')
    .update({
      title: parsed.data.title,
      description: fullRevisionDescription,
      occurred_at: occurredAtIso,
      declared_metric_value: parsed.data.declaredMetricValue ?? null,
      claimed_points: recalculated.points,
      status: 'submitted',
    })
    .eq('id', submissionId.data)
    .eq('user_id', user.id)
    .eq('status', 'revision_requested')
    .select('id')
    .maybeSingle();

  if (error || !updatedSubmission) {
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
  const { data: withdrawnRow, error } = await supabase
    .from('submissions')
    .update({ status: 'withdrawn' })
    .eq('id', submissionId.data)
    .eq('user_id', user.id)
    .in('status', ['draft', 'submitted', 'revision_requested'])
    .select('id')
    .maybeSingle();

  if (error || !withdrawnRow) {
    return { ok: false, error: 'Pengajuan tidak dapat dibatalkan saat ini.' };
  }

  revalidatePath('/employee/submissions');
  revalidatePath(`/employee/submissions/${submissionId.data}`);
  revalidatePath('/employee');
  redirect('/employee/submissions?withdrawn=1');
}

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const user = await requireSessionUser();
  const notificationId = z.string().uuid().safeParse(formData.get('notificationId'));
  if (!notificationId.success) return;

  const supabase = await createSupabaseServerClient();
  await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', notificationId.data)
    .eq('user_id', user.id);

  revalidatePath('/', 'layout');
}
