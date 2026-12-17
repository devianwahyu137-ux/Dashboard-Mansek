'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { requireSessionUser, requireWorkspaceAccess } from '@/features/auth/server';
import { getActivityFormFieldMeta, computeEstimatedPoints } from '@/features/submissions/scoring';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { safeJakartaDateToUtcIso, toJakartaDateInputValue } from '@/lib/time/jakarta';

export interface SubmissionActionState {
  ok: boolean;
  error?: string;
}

function stripTrailingEvidenceLine(description: string): string {
  return description.replace(/\n+Referensi Bukti:\s*[^\n]*$/i, '').trim();
}

async function countEffectiveClaims(options: {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  userId: string;
  filterField: 'activity_id' | 'point_rule_id';
  filterValue: string;
}): Promise<number> {
  const { data: claimRows } = await options.supabase
    .from('submissions')
    .select('id, status')
    .eq('user_id', options.userId)
    .eq(options.filterField, options.filterValue)
    .in('status', ['submitted', 'under_review', 'revision_requested', 'approved']);

  const rows = claimRows ?? [];
  const approvedIds = rows.filter((row) => row.status === 'approved').map((row) => row.id);
  if (approvedIds.length === 0) {
    return rows.length;
  }

  const { data: awards } = await options.supabase
    .from('point_ledger')
    .select('id, submission_id')
    .in('submission_id', approvedIds)
    .eq('entry_type', 'submission_award');

  const awardIds = (awards ?? []).map((item) => item.id);
  if (awardIds.length === 0) {
    return rows.length;
  }

  const { data: reversals } = await options.supabase
    .from('point_ledger')
    .select('reverses_entry_id')
    .in('reverses_entry_id', awardIds)
    .eq('entry_type', 'reversal');

  const reversedAwardIds = new Set(
    (reversals ?? [])
      .map((item) => item.reverses_entry_id)
      .filter((id): id is string => Boolean(id)),
  );
  const reversedSubmissionCount = (awards ?? []).filter((award) =>
    reversedAwardIds.has(award.id),
  ).length;

  return Math.max(0, rows.length - reversedSubmissionCount);
}

function revalidateSubmissionDashboards(submissionId?: string) {
  revalidatePath('/employee/submissions');
  if (submissionId) {
    revalidatePath(`/employee/submissions/${submissionId}`);
  }
  revalidatePath('/employee');
  revalidatePath('/reviewer');
  revalidatePath('/reviewer/queue');
  revalidatePath('/admin');
  revalidatePath('/management');
  revalidatePath('/', 'layout');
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
      formData.get('declaredMetricValue') === null || formData.get('declaredMetricValue') === ''
        ? undefined
        : formData.get('declaredMetricValue'),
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
      'id, campaign_id, category_id, max_submissions_per_user, requires_attachment, is_active, categories(code, name, is_submittable), campaigns(starts_at, ends_at, status)',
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
  const campaign = !activity
    ? null
    : Array.isArray(activity.campaigns)
      ? activity.campaigns[0]
      : activity.campaigns;

  if (
    activityError ||
    !activity ||
    !campaign ||
    category?.is_submittable === false ||
    category?.code === 'MASTER_LEADERBOARD'
  ) {
    return { ok: false, error: 'Aktivitas atau kategori tidak tersedia untuk pengajuan langsung.' };
  }

  const occurredYmd = parsed.data.occurredAt.trim();
  const todayWib = toJakartaDateInputValue(new Date());
  const startWib = toJakartaDateInputValue(campaign.starts_at);
  const endWib = toJakartaDateInputValue(campaign.ends_at);
  if (occurredYmd < startWib || occurredYmd > endWib) {
    return {
      ok: false,
      error: 'Tanggal pencapaian harus berada di dalam rentang periode kompetisi aktif.',
    };
  }
  if (todayWib && occurredYmd > todayWib) {
    return {
      ok: false,
      error: 'Tanggal pencapaian tidak boleh melebihi tanggal hari ini (WIB).',
    };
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

  const fieldMeta = getActivityFormFieldMeta({
    categoryCode: category?.code,
    categoryName: category?.name,
    requiresAttachment: activity.requires_attachment,
    rule: {
      base_points: rule.base_points,
      max_points: rule.max_points,
      scoring_mode: rule.scoring_mode,
      rule_type: rule.rule_type,
      rounding_mode: rule.rounding_mode,
      max_claim_quantity: rule.max_claim_quantity,
      rule_config: rule.rule_config as Record<string, unknown> | null,
    },
  });

  if (fieldMeta.evidenceRequired && !parsed.data.evidenceReference) {
    return {
      ok: false,
      error: 'Referensi bukti internal wajib diisi untuk aktivitas ini.',
    };
  }
  if (fieldMeta.notesRequired && !parsed.data.description) {
    return {
      ok: false,
      error: 'Catatan tambahan wajib diisi untuk aktivitas ini.',
    };
  }

  if (activity.max_submissions_per_user !== null) {
    const activityCount = await countEffectiveClaims({
      supabase,
      userId: user.id,
      filterField: 'activity_id',
      filterValue: activity.id,
    });
    if (activityCount >= activity.max_submissions_per_user) {
      return {
        ok: false,
        error: `Batas maksimal pengajuan aktivitas ini (${activity.max_submissions_per_user} kali) sudah tercapai.`,
      };
    }
  }

  if (rule.claim_frequency_limit !== null) {
    const ruleCount = await countEffectiveClaims({
      supabase,
      userId: user.id,
      filterField: 'point_rule_id',
      filterValue: rule.id,
    });
    if (ruleCount >= rule.claim_frequency_limit) {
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

  revalidateSubmissionDashboards(insertedSubmission.id);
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
      formData.get('declaredMetricValue') === null || formData.get('declaredMetricValue') === ''
        ? undefined
        : formData.get('declaredMetricValue'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data revisi belum lengkap.' };
  }

  const supabase = await createSupabaseServerClient();
  const occurredAtIso = safeJakartaDateToUtcIso(parsed.data.occurredAt, '12:00:00');
  if (!occurredAtIso) {
    return { ok: false, error: 'Tanggal pencapaian tidak valid.' };
  }

  const { data: submission, error: lookupError } = await supabase
    .from('submissions')
    .select(
      'id, status, user_id, point_rule_id, campaigns(starts_at, ends_at), activities(requires_attachment, categories(code, name)), point_rules(base_points, max_points, scoring_mode, rule_type, rounding_mode, max_claim_quantity, rule_config)',
    )
    .eq('id', submissionId.data)
    .eq('user_id', user.id)
    .maybeSingle();

  if (lookupError) {
    return {
      ok: false,
      error: 'Gagal memeriksa status pengajuan saat ini.',
    };
  }

  if (!submission || submission.status !== 'revision_requested') {
    return {
      ok: false,
      error: 'Hanya pengajuan berstatus Perlu Revisi yang dapat diajukan ulang.',
    };
  }

  const campaignRel = Array.isArray(submission.campaigns)
    ? submission.campaigns[0]
    : submission.campaigns;
  if (campaignRel) {
    const revYmd = parsed.data.occurredAt.trim();
    const revTodayWib = toJakartaDateInputValue(new Date());
    const revStartWib = toJakartaDateInputValue(campaignRel.starts_at);
    const revEndWib = toJakartaDateInputValue(campaignRel.ends_at);
    if (revYmd < revStartWib || revYmd > revEndWib) {
      return {
        ok: false,
        error: 'Tanggal pencapaian harus berada di dalam rentang periode kompetisi aktif.',
      };
    }
    if (revTodayWib && revYmd > revTodayWib) {
      return {
        ok: false,
        error: 'Tanggal pencapaian tidak boleh melebihi tanggal hari ini (WIB).',
      };
    }
  }

  const activityRel = Array.isArray(submission.activities)
    ? submission.activities[0]
    : submission.activities;
  const catRel = activityRel
    ? Array.isArray(activityRel.categories)
      ? activityRel.categories[0]
      : activityRel.categories
    : null;
  const rule = Array.isArray(submission.point_rules)
    ? submission.point_rules[0]
    : submission.point_rules;
  const revFieldMeta = getActivityFormFieldMeta({
    categoryCode: catRel?.code,
    categoryName: catRel?.name,
    requiresAttachment: activityRel?.requires_attachment,
    rule: rule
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
  });

  if (revFieldMeta.evidenceRequired && !parsed.data.evidenceReference) {
    return {
      ok: false,
      error: 'Referensi bukti internal wajib diisi untuk pengajuan revisi ini.',
    };
  }
  if (revFieldMeta.notesRequired && !parsed.data.description) {
    return {
      ok: false,
      error: 'Deskripsi revisi wajib diisi untuk aktivitas ini.',
    };
  }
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

  const cleanDescription = stripTrailingEvidenceLine(parsed.data.description);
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

  revalidateSubmissionDashboards(submissionId.data);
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
    return {
      ok: false,
      error: 'Pengajuan tidak dapat dibatalkan saat ini atau kompetisi telah ditutup.',
    };
  }

  revalidateSubmissionDashboards(submissionId.data);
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

export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await requireSessionUser();
  const supabase = await createSupabaseServerClient();
  await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .eq('is_read', false);

  revalidatePath('/', 'layout');
}
