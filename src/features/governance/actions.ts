'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireWorkspaceAccess } from '@/features/auth/server';
import { formatCampaignStatusLabel, formatRewardAwardStatusLabel } from '@/lib/presentation/labels';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { safeJakartaDateToUtcIso } from '@/lib/time/jakarta';

export interface GovernanceActionState {
  ok: boolean;
  message?: string;
  error?: string;
}

const campaignSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,40}$/, 'Kode kompetisi 3–40 karakter: huruf, angka, - atau _.'),
  title: z.string().trim().min(3, 'Nama kompetisi minimal 3 karakter.').max(160),
  description: z.string().trim().max(3000),
  startsAt: z.string().min(1, 'Tanggal mulai wajib diisi.'),
  endsAt: z.string().min(1, 'Tanggal selesai wajib diisi.'),
  submissionDeadlineAt: z.string().min(1, 'Batas pengajuan wajib diisi.'),
  reviewDeadlineAt: z.string().min(1, 'Batas review wajib diisi.'),
  eligibilityMode: z.enum(['open_all', 'enrolled_only']),
});

function toUtc(dateOnly: string, endOfDay = false): string | null {
  return safeJakartaDateToUtcIso(dateOnly, endOfDay ? '23:59:59.999' : '00:00:00');
}

function optionalFormValue(entry: FormDataEntryValue | null): FormDataEntryValue | undefined {
  return entry === null || entry === '' ? undefined : entry;
}

const ALLOWED_CAMPAIGN_TRANSITIONS: Record<string, readonly string[]> = {
  draft: ['active', 'archived'],
  active: ['paused', 'closed', 'finalized'],
  paused: ['active', 'closed'],
  closed: ['finalized', 'archived'],
  finalized: ['archived'],
  archived: [],
};

const ALLOWED_REWARD_AWARD_TRANSITIONS: Record<string, readonly string[]> = {
  pending_fulfillment: ['awarded', 'fulfilled', 'revoked'],
  awarded: ['fulfilled', 'revoked'],
  fulfilled: [],
  revoked: [],
};

const PG_INT4_MAX = 2_000_000_000;

const milestoneEntrySchema = z.object({
  threshold: z.coerce.number().positive('Nilai ambang target harus lebih dari 0.'),
  points: z.coerce
    .number()
    .int()
    .positive('Poin target harus lebih dari 0.')
    .max(PG_INT4_MAX, 'Poin melebihi batas maksimum integer sistem.'),
});

function parseMilestonesJson(
  raw: FormDataEntryValue | null,
): Array<{ threshold: number; points: number }> {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = z.array(milestoneEntrySchema).safeParse(JSON.parse(raw));
    if (!parsed.success) return [];
    return [...parsed.data].sort((a, b) => a.threshold - b.threshold);
  } catch {
    return [];
  }
}

function buildRuleConfig(options: {
  ruleType: string;
  pointsPerUnit?: number;
  milestones?: Array<{ threshold: number; points: number }>;
}): Record<string, unknown> {
  const config: Record<string, unknown> = {
    disclaimer: 'CONFIGURED_DEMO_OR_STAGING_RULE',
  };
  if (options.ruleType === 'points_per_quantity' && options.pointsPerUnit !== undefined) {
    config.points_per_unit = options.pointsPerUnit;
  }
  if (
    (options.ruleType === 'threshold' || options.ruleType === 'milestone') &&
    options.milestones?.length
  ) {
    config.milestones = options.milestones;
  }
  return config;
}

export async function createCampaignAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const user = await requireWorkspaceAccess('/admin/campaigns');
  const parsed = campaignSchema.safeParse({
    code: formData.get('code'),
    title: formData.get('title'),
    description: formData.get('description') ?? '',
    startsAt: formData.get('startsAt'),
    endsAt: formData.get('endsAt'),
    submissionDeadlineAt: formData.get('submissionDeadlineAt'),
    reviewDeadlineAt: formData.get('reviewDeadlineAt'),
    eligibilityMode: formData.get('eligibilityMode'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data kompetisi tidak valid.' };
  }

  const startsAt = toUtc(parsed.data.startsAt);
  const endsAt = toUtc(parsed.data.endsAt, true);
  const submissionDeadlineAt = toUtc(parsed.data.submissionDeadlineAt, true);
  const reviewDeadlineAt = toUtc(parsed.data.reviewDeadlineAt, true);

  if (!startsAt || !endsAt || !submissionDeadlineAt || !reviewDeadlineAt) {
    return { ok: false, error: 'Format tanggal kompetisi tidak valid.' };
  }

  if (
    endsAt <= startsAt ||
    submissionDeadlineAt > endsAt ||
    submissionDeadlineAt < startsAt ||
    reviewDeadlineAt < submissionDeadlineAt
  ) {
    return {
      ok: false,
      error:
        'Urutan waktu tidak valid: batas pengajuan harus dalam periode kompetisi dan batas review tidak boleh mendahului pengajuan.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: campaign, error } = await supabase
    .from('campaigns')
    .insert({
      code: parsed.data.code,
      title: parsed.data.title,
      description: parsed.data.description,
      status: 'draft',
      starts_at: startsAt,
      ends_at: endsAt,
      submission_deadline_at: submissionDeadlineAt,
      review_deadline_at: reviewDeadlineAt,
      eligibility_mode: parsed.data.eligibilityMode,
      is_placeholder_demo: true,
      created_by: user.id,
    })
    .select('id')
    .single();

  if (error || !campaign) {
    return { ok: false, error: 'Kompetisi tidak dapat dibuat. Periksa data atau kode unik.' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'ADMIN',
    action: 'campaign.created',
    entity_type: 'campaign',
    entity_id: campaign.id,
    metadata: {
      code: parsed.data.code,
      status: 'draft',
      submissionDeadlineAt,
      reviewDeadlineAt,
    },
  });

  revalidatePath('/admin/campaigns');
  revalidatePath('/admin');
  return { ok: true, message: 'Draf kompetisi berhasil dibuat.' };
}

export async function editDraftCampaignAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const user = await requireWorkspaceAccess('/admin/campaigns');
  const parsed = z
    .object({
      campaignId: z.string().uuid(),
      title: z.string().trim().min(3).max(160),
      description: z.string().trim().max(3000),
      startsAt: z.string().min(1),
      endsAt: z.string().min(1),
      submissionDeadlineAt: z.string().min(1),
      reviewDeadlineAt: z.string().min(1),
      eligibilityMode: z.enum(['open_all', 'enrolled_only']),
    })
    .safeParse({
      campaignId: formData.get('campaignId'),
      title: formData.get('title'),
      description: formData.get('description') ?? '',
      startsAt: formData.get('startsAt'),
      endsAt: formData.get('endsAt'),
      submissionDeadlineAt: formData.get('submissionDeadlineAt'),
      reviewDeadlineAt: formData.get('reviewDeadlineAt'),
      eligibilityMode: formData.get('eligibilityMode'),
    });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Perubahan kompetisi tidak valid.',
    };
  }

  const startsAt = toUtc(parsed.data.startsAt);
  const endsAt = toUtc(parsed.data.endsAt, true);
  const submissionDeadlineAt = toUtc(parsed.data.submissionDeadlineAt, true);
  const reviewDeadlineAt = toUtc(parsed.data.reviewDeadlineAt, true);

  if (!startsAt || !endsAt || !submissionDeadlineAt || !reviewDeadlineAt) {
    return { ok: false, error: 'Format tanggal kompetisi tidak valid.' };
  }

  if (
    endsAt <= startsAt ||
    submissionDeadlineAt > endsAt ||
    submissionDeadlineAt < startsAt ||
    reviewDeadlineAt < submissionDeadlineAt
  ) {
    return { ok: false, error: 'Urutan tanggal kompetisi tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data: updatedDraft, error } = await supabase
    .from('campaigns')
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      starts_at: startsAt,
      ends_at: endsAt,
      submission_deadline_at: submissionDeadlineAt,
      review_deadline_at: reviewDeadlineAt,
      eligibility_mode: parsed.data.eligibilityMode,
    })
    .eq('id', parsed.data.campaignId)
    .eq('status', 'draft')
    .select('id')
    .maybeSingle();

  if (error || !updatedDraft) {
    return { ok: false, error: 'Hanya kompetisi berstatus draf yang dapat diubah.' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'ADMIN',
    action: 'campaign.updated',
    entity_type: 'campaign',
    entity_id: parsed.data.campaignId,
    metadata: { title: parsed.data.title },
  });

  revalidatePath('/admin/campaigns');
  revalidatePath('/employee/campaigns');
  return { ok: true, message: 'Detail draf kompetisi berhasil diperbarui.' };
}

export async function updateCampaignStatusAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const user = await requireWorkspaceAccess('/admin/campaigns');
  const campaignId = z.string().uuid().safeParse(formData.get('campaignId'));
  const status = z
    .enum(['draft', 'active', 'paused', 'closed', 'finalized', 'archived'])
    .safeParse(formData.get('status'));
  if (!campaignId.success || !status.success) {
    return { ok: false, error: 'Perubahan status tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();

  if (status.data === 'finalized') {
    const snapshotKey = `final-${campaignId.data}-${Date.now()}`;
    const { error } = await supabase.rpc('finalize_campaign', {
      p_campaign_id: campaignId.data,
      p_snapshot_key: snapshotKey,
    });
    if (error) {
      return {
        ok: false,
        error: 'Finalisasi kompetisi gagal. Pastikan status saat ini berjalan atau sudah ditutup.',
      };
    }
  } else {
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id,status')
      .eq('id', campaignId.data)
      .single();
    if (!campaign) return { ok: false, error: 'Kompetisi tidak ditemukan.' };
    if (campaign.status === status.data) {
      return { ok: false, error: 'Kompetisi sudah berada pada status tersebut.' };
    }
    const allowedTargets = ALLOWED_CAMPAIGN_TRANSITIONS[campaign.status] ?? [];
    if (!allowedTargets.includes(status.data)) {
      return {
        ok: false,
        error: `Perubahan status kompetisi dari ${formatCampaignStatusLabel(campaign.status)} ke ${formatCampaignStatusLabel(status.data)} tidak diizinkan.`,
      };
    }

    const { data: updatedCampaign, error } = await supabase
      .from('campaigns')
      .update({
        status: status.data,
        archived_at: status.data === 'archived' ? new Date().toISOString() : null,
      })
      .eq('id', campaignId.data)
      .select('id')
      .maybeSingle();
    if (error || !updatedCampaign) {
      return { ok: false, error: 'Status kompetisi tidak dapat diperbarui.' };
    }

    await supabase.from('audit_logs').insert({
      actor_id: user.id,
      actor_role: 'ADMIN',
      action: 'campaign.status_changed',
      entity_type: 'campaign',
      entity_id: campaignId.data,
      metadata: { status: status.data },
    });
  }

  revalidatePath('/admin/campaigns');
  revalidatePath('/admin');
  revalidatePath('/admin/rewards');
  revalidatePath('/employee/campaigns');
  revalidatePath('/employee');
  revalidatePath('/employee/leaderboard');
  revalidatePath('/management');
  return { ok: true, message: 'Status kompetisi berhasil diperbarui.' };
}

export async function createCategoryAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const user = await requireWorkspaceAccess('/admin/campaigns');
  const parsed = z
    .object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9_]{2,40}$/, 'Kode kategori 2–40 karakter (huruf kapital, angka, _).')
        .refine(
          (val) => val !== 'MASTER_LEADERBOARD',
          'Master Leaderboard tidak boleh menjadi kategori pengajuan.',
        ),
      name: z.string().trim().min(2).max(100),
      description: z.string().trim().max(500).default(''),
    })
    .safeParse({
      code: formData.get('code'),
      name: formData.get('name'),
      description: formData.get('description') ?? '',
    });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data kategori tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data: cat, error } = await supabase
    .from('categories')
    .insert({
      code: parsed.data.code,
      name: parsed.data.name,
      description: parsed.data.description,
      is_submittable: true,
      is_active: true,
    })
    .select('id')
    .single();

  if (error || !cat) {
    return { ok: false, error: 'Kategori gagal ditambahkan. Pastikan kode & nama unik.' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'ADMIN',
    action: 'category.created',
    entity_type: 'category',
    entity_id: cat.id,
    metadata: { code: parsed.data.code, name: parsed.data.name },
  });

  revalidatePath('/admin/campaigns');
  return { ok: true, message: 'Kategori baru berhasil ditambahkan.' };
}

export async function createActivityWithRuleAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  await requireWorkspaceAccess('/admin/campaigns');
  const parsed = z
    .object({
      campaignId: z.string().uuid(),
      categoryId: z.string().uuid(),
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9_-]{2,50}$/, 'Kode aktivitas 2–50 karakter.'),
      name: z.string().trim().min(2).max(140),
      description: z.string().trim().max(1000).default(''),
      requiresAttachment: z.boolean().default(false),
      maxSubmissionsPerUser: z.coerce.number().int().positive().optional(),
      ruleName: z.string().trim().min(2).max(140),
      ruleType: z.enum([
        'fixed',
        'points_per_quantity',
        'threshold',
        'milestone',
        'authorized_bonus',
        'authorized_penalty',
      ]),
      roundingMode: z.enum(['nearest_integer', 'floor', 'ceiling']),
      basePoints: z.coerce.number().int().min(0).max(PG_INT4_MAX, 'Poin melebihi batas sistem.'),
      maxPoints: z.coerce.number().int().min(0).max(PG_INT4_MAX, 'Poin melebihi batas sistem.'),
      pointsPerUnit: z.coerce.number().nonnegative().optional(),
      maxClaimQuantity: z.coerce.number().positive().optional(),
      claimFrequencyLimit: z.coerce.number().int().positive().optional(),
    })
    .refine((v) => v.maxPoints >= v.basePoints, {
      message: 'Poin maksimal tidak boleh lebih kecil dari poin dasar.',
    })
    .safeParse({
      campaignId: formData.get('campaignId'),
      categoryId: formData.get('categoryId'),
      code: formData.get('code'),
      name: formData.get('name'),
      description: formData.get('description') ?? '',
      requiresAttachment: formData.get('requiresAttachment') === 'true',
      maxSubmissionsPerUser: optionalFormValue(formData.get('maxSubmissionsPerUser')),
      ruleName: formData.get('ruleName'),
      ruleType: formData.get('ruleType'),
      roundingMode: formData.get('roundingMode') ?? 'nearest_integer',
      basePoints: formData.get('basePoints'),
      maxPoints: formData.get('maxPoints'),
      pointsPerUnit: optionalFormValue(formData.get('pointsPerUnit')),
      maxClaimQuantity: optionalFormValue(formData.get('maxClaimQuantity')),
      claimFrequencyLimit: optionalFormValue(formData.get('claimFrequencyLimit')),
    });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Konfigurasi aktivitas tidak valid.',
    };
  }

  const milestones = parseMilestonesJson(formData.get('milestonesJson'));
  if (
    (parsed.data.ruleType === 'threshold' || parsed.data.ruleType === 'milestone') &&
    milestones.length === 0
  ) {
    return {
      ok: false,
      error: 'Aturan bertingkat/milestone memerlukan minimal 1 tingkatan target dan poin.',
    };
  }
  if (parsed.data.ruleType === 'points_per_quantity' && !(parsed.data.pointsPerUnit ?? 0)) {
    return {
      ok: false,
      error: 'Aturan berbasis kuantitas memerlukan nilai poin per unit lebih dari 0.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: targetCampaign }, { data: targetCategory }] = await Promise.all([
    supabase.from('campaigns').select('id, status').eq('id', parsed.data.campaignId).maybeSingle(),
    supabase
      .from('categories')
      .select('id, code, is_submittable, is_active')
      .eq('id', parsed.data.categoryId)
      .maybeSingle(),
  ]);

  if (!targetCampaign || ['finalized', 'archived'].includes(targetCampaign.status)) {
    return {
      ok: false,
      error:
        'Aktivitas tidak dapat ditambahkan ke kompetisi yang sudah difinalisasi atau diarsipkan.',
    };
  }
  if (
    !targetCategory ||
    !targetCategory.is_active ||
    !targetCategory.is_submittable ||
    targetCategory.code === 'MASTER_LEADERBOARD'
  ) {
    return {
      ok: false,
      error: 'Kategori target tidak aktif atau tidak dapat menerima pengajuan.',
    };
  }

  const ruleConfig = buildRuleConfig({
    ruleType: parsed.data.ruleType,
    pointsPerUnit: parsed.data.pointsPerUnit,
    milestones,
  });

  const { error: createErr } = await supabase.rpc('create_activity_with_rule', {
    p_campaign_id: parsed.data.campaignId,
    p_category_id: parsed.data.categoryId,
    p_code: parsed.data.code,
    p_name: parsed.data.name,
    p_description: parsed.data.description,
    p_requires_attachment: parsed.data.requiresAttachment,
    p_max_submissions_per_user: parsed.data.maxSubmissionsPerUser ?? null,
    p_rule_name: parsed.data.ruleName,
    p_rule_type: parsed.data.ruleType,
    p_rounding_mode: parsed.data.roundingMode,
    p_base_points: parsed.data.basePoints,
    p_max_points: parsed.data.maxPoints,
    p_max_claim_quantity: parsed.data.maxClaimQuantity ?? null,
    p_claim_frequency_limit: parsed.data.claimFrequencyLimit ?? null,
    p_rule_config: ruleConfig,
  });

  if (createErr) {
    const raw = createErr.message.toLowerCase();
    return {
      ok: false,
      error:
        raw.includes('duplicate') || createErr.code === '23505'
          ? 'Kode aktivitas sudah dipakai dalam kompetisi ini.'
          : 'Aktivitas dan aturan poin gagal disimpan. Periksa parameter yang dimasukkan.',
    };
  }

  revalidatePath('/admin/campaigns');
  revalidatePath('/employee/campaigns');
  revalidatePath('/employee/submissions/new');
  return { ok: true, message: 'Aktivitas dan aturan poin versi 1 berhasil dikonfigurasi.' };
}

export async function createPointRuleVersionAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  await requireWorkspaceAccess('/admin/campaigns');
  const parsed = z
    .object({
      activityId: z.string().uuid(),
      ruleName: z.string().trim().min(2).max(140),
      ruleType: z.enum([
        'fixed',
        'points_per_quantity',
        'threshold',
        'milestone',
        'authorized_bonus',
        'authorized_penalty',
      ]),
      roundingMode: z.enum(['nearest_integer', 'floor', 'ceiling']),
      basePoints: z.coerce.number().int().min(0).max(PG_INT4_MAX, 'Poin melebihi batas sistem.'),
      maxPoints: z.coerce.number().int().min(0).max(PG_INT4_MAX, 'Poin melebihi batas sistem.'),
      pointsPerUnit: z.coerce.number().nonnegative().optional(),
      maxClaimQuantity: z.coerce.number().positive().optional(),
      claimFrequencyLimit: z.coerce.number().int().positive().optional(),
    })
    .refine((v) => v.maxPoints >= v.basePoints, {
      message: 'Poin maksimal tidak boleh lebih kecil dari poin dasar.',
    })
    .safeParse({
      activityId: formData.get('activityId'),
      ruleName: formData.get('ruleName'),
      ruleType: formData.get('ruleType'),
      roundingMode: formData.get('roundingMode') ?? 'nearest_integer',
      basePoints: formData.get('basePoints'),
      maxPoints: formData.get('maxPoints'),
      pointsPerUnit: optionalFormValue(formData.get('pointsPerUnit')),
      maxClaimQuantity: optionalFormValue(formData.get('maxClaimQuantity')),
      claimFrequencyLimit: optionalFormValue(formData.get('claimFrequencyLimit')),
    });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Versi aturan tidak valid.' };
  }

  const milestones = parseMilestonesJson(formData.get('milestonesJson'));
  if (
    (parsed.data.ruleType === 'threshold' || parsed.data.ruleType === 'milestone') &&
    milestones.length === 0
  ) {
    return {
      ok: false,
      error: 'Aturan bertingkat/milestone memerlukan minimal 1 tingkatan target dan poin.',
    };
  }
  if (parsed.data.ruleType === 'points_per_quantity' && !(parsed.data.pointsPerUnit ?? 0)) {
    return {
      ok: false,
      error: 'Aturan berbasis kuantitas memerlukan nilai poin per unit lebih dari 0.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: activity } = await supabase
    .from('activities')
    .select('id, campaigns(status)')
    .eq('id', parsed.data.activityId)
    .maybeSingle();

  const campRel = Array.isArray(activity?.campaigns) ? activity.campaigns[0] : activity?.campaigns;
  const campStatus = campRel?.status;

  if (!activity || ['finalized', 'archived'].includes(campStatus ?? '')) {
    return {
      ok: false,
      error: 'Versi aturan baru tidak dapat diterbitkan untuk kompetisi yang sudah difinalisasi.',
    };
  }

  const ruleConfig = buildRuleConfig({
    ruleType: parsed.data.ruleType,
    pointsPerUnit: parsed.data.pointsPerUnit,
    milestones,
  });

  const { data: versionRes, error } = await supabase.rpc('create_point_rule_version', {
    p_activity_id: parsed.data.activityId,
    p_rule_name: parsed.data.ruleName,
    p_rule_type: parsed.data.ruleType,
    p_rounding_mode: parsed.data.roundingMode,
    p_base_points: parsed.data.basePoints,
    p_max_points: parsed.data.maxPoints,
    p_max_claim_quantity: parsed.data.maxClaimQuantity ?? null,
    p_claim_frequency_limit: parsed.data.claimFrequencyLimit ?? null,
    p_rule_config: ruleConfig,
  });

  if (error || !versionRes) {
    return { ok: false, error: 'Gagal menyimpan versi aturan baru.' };
  }

  const nextVersion =
    typeof versionRes === 'object' && versionRes && 'version' in versionRes
      ? Number((versionRes as { version?: number }).version ?? 1)
      : 1;

  revalidatePath('/admin/campaigns');
  revalidatePath('/employee/campaigns');
  revalidatePath('/employee/submissions/new');
  return {
    ok: true,
    message: `Aturan poin versi v${nextVersion} diterbitkan; klaim lama tetap mempertahankan riwayat versinya.`,
  };
}

export async function toggleActivityActiveAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const user = await requireWorkspaceAccess('/admin/campaigns');
  const parsed = z
    .object({
      activityId: z.string().uuid(),
      isActive: z.enum(['true', 'false']),
    })
    .safeParse({
      activityId: formData.get('activityId'),
      isActive: formData.get('isActive'),
    });

  if (!parsed.success) return { ok: false, error: 'Permintaan aktivitas tidak valid.' };
  const nextActive = parsed.data.isActive === 'true';

  const supabase = await createSupabaseServerClient();
  const { data: updated, error } = await supabase
    .from('activities')
    .update({ is_active: nextActive })
    .eq('id', parsed.data.activityId)
    .select('id')
    .maybeSingle();

  if (error || !updated) {
    return { ok: false, error: 'Status aktivitas tidak dapat diubah.' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'ADMIN',
    action: 'activity.status_changed',
    entity_type: 'activity',
    entity_id: parsed.data.activityId,
    metadata: { isActive: nextActive },
  });

  revalidatePath('/admin/campaigns');
  revalidatePath('/employee/campaigns');
  revalidatePath('/employee/submissions/new');
  return { ok: true, message: nextActive ? 'Aktivitas diaktifkan.' : 'Aktivitas dijeda.' };
}

export async function enrollCampaignParticipantAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const user = await requireWorkspaceAccess('/admin/campaigns');
  const parsed = z
    .object({
      campaignId: z.string().uuid(),
      userId: z.string().uuid(),
      eligibilityStatus: z.enum(['eligible', 'ineligible', 'withdrawn']),
    })
    .safeParse({
      campaignId: formData.get('campaignId'),
      userId: formData.get('userId'),
      eligibilityStatus: formData.get('eligibilityStatus') ?? 'eligible',
    });

  if (!parsed.success) {
    return { ok: false, error: 'Data kepesertaan tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: camp }, { data: profile }] = await Promise.all([
    supabase.from('campaigns').select('id, status').eq('id', parsed.data.campaignId).maybeSingle(),
    supabase
      .from('profiles')
      .select('region_id, team_id, status')
      .eq('id', parsed.data.userId)
      .maybeSingle(),
  ]);

  if (!camp || ['finalized', 'archived'].includes(camp.status)) {
    return {
      ok: false,
      error: 'Kepesertaan kompetisi yang sudah difinalisasi atau diarsipkan tidak dapat diubah.',
    };
  }
  if (!profile?.region_id || profile.status !== 'active') {
    return { ok: false, error: 'Peserta harus aktif dan memiliki wilayah pada profilnya.' };
  }

  const { error } = await supabase.from('campaign_participants').upsert(
    {
      campaign_id: parsed.data.campaignId,
      user_id: parsed.data.userId,
      region_id: profile.region_id,
      team_id: profile.team_id,
      eligibility_status: parsed.data.eligibilityStatus,
      enrolled_by: user.id,
    },
    { onConflict: 'campaign_id,user_id' },
  );

  if (error) {
    return { ok: false, error: 'Kepesertaan kompetisi gagal diperbarui.' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'ADMIN',
    action: 'campaign_participant.updated',
    entity_type: 'campaign',
    entity_id: parsed.data.campaignId,
    region_id: profile.region_id,
    metadata: {
      participantId: parsed.data.userId,
      eligibilityStatus: parsed.data.eligibilityStatus,
    },
  });

  revalidatePath('/admin/campaigns');
  revalidatePath('/admin/participants');
  revalidatePath('/employee/leaderboard');
  return { ok: true, message: 'Status kepesertaan kompetisi berhasil disimpan.' };
}

export async function updateParticipantScopeAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const admin = await requireWorkspaceAccess('/admin/participants');
  const parsed = z
    .object({
      userId: z.string().uuid(),
      regionId: z.string().uuid().nullable(),
      teamId: z.string().uuid().nullable(),
      status: z.enum(['invited', 'active', 'suspended', 'deactivated']),
    })
    .safeParse({
      userId: formData.get('userId'),
      regionId: formData.get('regionId') || null,
      teamId: formData.get('teamId') || null,
      status: formData.get('status'),
    });

  if (!parsed.success) {
    return { ok: false, error: 'Data pembaruan peserta tidak valid.' };
  }
  if (parsed.data.userId === admin.id && parsed.data.status !== 'active') {
    return { ok: false, error: 'Administrator tidak dapat menonaktifkan akunnya sendiri.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data: updatedProfile, error } = await supabase
    .from('profiles')
    .update({
      region_id: parsed.data.regionId,
      team_id: parsed.data.teamId,
      status: parsed.data.status,
    })
    .eq('id', parsed.data.userId)
    .select('id')
    .maybeSingle();

  if (error || !updatedProfile) {
    return {
      ok: false,
      error: 'Profil peserta gagal diperbarui. Pastikan tim sesuai dengan wilayah yang dipilih.',
    };
  }

  await supabase.from('audit_logs').insert({
    actor_id: admin.id,
    actor_role: 'ADMIN',
    action: 'profile.admin_updated',
    entity_type: 'profile',
    entity_id: parsed.data.userId,
    region_id: parsed.data.regionId,
    metadata: { status: parsed.data.status, teamId: parsed.data.teamId },
  });

  revalidatePath('/admin/participants');
  revalidatePath('/admin');
  return { ok: true, message: 'Profil dan status peserta berhasil diperbarui.' };
}

export async function assignUserRoleAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const admin = await requireWorkspaceAccess('/admin/participants');
  const parsed = z
    .object({
      userId: z.string().uuid(),
      roleId: z.string().uuid(),
      regionId: z.string().uuid().nullable(),
      teamId: z.string().uuid().nullable().optional(),
    })
    .safeParse({
      userId: formData.get('userId'),
      roleId: formData.get('roleId'),
      regionId: formData.get('regionId') || null,
      teamId: formData.get('teamId') || null,
    });

  if (!parsed.success) {
    return { ok: false, error: 'Data penugasan peran tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: roleRow }, { data: targetProfile }] = await Promise.all([
    supabase.from('roles').select('id, code').eq('id', parsed.data.roleId).maybeSingle(),
    supabase
      .from('profiles')
      .select('id, status, region_id')
      .eq('id', parsed.data.userId)
      .maybeSingle(),
  ]);

  if (!targetProfile || targetProfile.status !== 'active') {
    return { ok: false, error: 'Peran hanya dapat diberikan kepada pengguna berstatus aktif.' };
  }
  if (!roleRow) {
    return { ok: false, error: 'Peran target tidak ditemukan.' };
  }

  const isGlobalRole = roleRow.code === 'ADMIN' || roleRow.code === 'MANAGEMENT';
  const effectiveRegionId = isGlobalRole ? null : (parsed.data.regionId ?? targetProfile.region_id);
  const effectiveTeamId = isGlobalRole ? null : (parsed.data.teamId ?? null);

  if (roleRow.code === 'REVIEWER' && !effectiveRegionId) {
    return { ok: false, error: 'Peran Reviewer wajib memiliki wilayah cakupan atau profil.' };
  }

  let existingQuery = supabase
    .from('user_roles')
    .select('id, is_active')
    .eq('user_id', parsed.data.userId)
    .eq('role_id', parsed.data.roleId);
  existingQuery = effectiveRegionId
    ? existingQuery.eq('region_id', effectiveRegionId)
    : existingQuery.is('region_id', null);
  existingQuery = effectiveTeamId
    ? existingQuery.eq('team_id', effectiveTeamId)
    : existingQuery.is('team_id', null);

  const { data: existingAssignment } = await existingQuery.maybeSingle();

  let error = null;
  if (existingAssignment) {
    if (existingAssignment.is_active) {
      return { ok: false, error: 'Peran dengan cakupan tersebut sudah aktif untuk pengguna ini.' };
    }
    const updateRes = await supabase
      .from('user_roles')
      .update({ is_active: true, assigned_by: admin.id })
      .eq('id', existingAssignment.id);
    error = updateRes.error;
  } else {
    const insertRes = await supabase.from('user_roles').insert({
      user_id: parsed.data.userId,
      role_id: parsed.data.roleId,
      region_id: effectiveRegionId,
      team_id: effectiveTeamId,
      assigned_by: admin.id,
      is_active: true,
    });
    error = insertRes.error;
  }

  if (error) {
    return {
      ok: false,
      error: 'Peran tidak dapat ditambahkan (mungkin peran dengan cakupan tersebut sudah aktif).',
    };
  }

  await supabase.from('audit_logs').insert({
    actor_id: admin.id,
    actor_role: 'ADMIN',
    action: 'user_role.assigned',
    entity_type: 'profile',
    entity_id: parsed.data.userId,
    region_id: effectiveRegionId,
    metadata: { roleCode: roleRow.code, roleId: parsed.data.roleId, teamId: effectiveTeamId },
  });

  revalidatePath('/admin/participants');
  revalidatePath('/admin');
  return { ok: true, message: 'Peran baru berhasil ditetapkan untuk pengguna.' };
}

export async function revokeUserRoleAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const admin = await requireWorkspaceAccess('/admin/participants');
  const parsed = z.object({ userRoleId: z.string().uuid() }).safeParse({
    userRoleId: formData.get('userRoleId'),
  });
  if (!parsed.success) return { ok: false, error: 'ID penugasan peran tidak valid.' };

  const supabase = await createSupabaseServerClient();
  const { data: targetRole } = await supabase
    .from('user_roles')
    .select('id, user_id, region_id, roles(code)')
    .eq('id', parsed.data.userRoleId)
    .eq('is_active', true)
    .maybeSingle();

  if (!targetRole) return { ok: false, error: 'Penugasan peran aktif tidak ditemukan.' };
  const roleCode = Array.isArray(targetRole.roles)
    ? targetRole.roles[0]?.code
    : (targetRole.roles as { code?: string } | null)?.code;

  if (targetRole.user_id === admin.id && roleCode === 'ADMIN') {
    return { ok: false, error: 'Administrator tidak dapat mencabut peran ADMIN miliknya sendiri.' };
  }

  const { error } = await supabase
    .from('user_roles')
    .update({ is_active: false })
    .eq('id', parsed.data.userRoleId);

  if (error) {
    return {
      ok: false,
      error: 'Peran tidak dapat dicabut (pastikan tersisa minimal satu Administrator aktif).',
    };
  }

  await supabase.from('audit_logs').insert({
    actor_id: admin.id,
    actor_role: 'ADMIN',
    action: 'user_role.revoked',
    entity_type: 'profile',
    entity_id: targetRole.user_id,
    region_id: targetRole.region_id,
    metadata: { roleCode, userRoleId: parsed.data.userRoleId },
  });

  revalidatePath('/admin/participants');
  revalidatePath('/admin');
  return { ok: true, message: 'Peran pengguna berhasil dinonaktifkan.' };
}

export async function adjustLedgerAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  await requireWorkspaceAccess('/admin/audit');
  const parsed = z
    .object({
      userId: z.string().uuid(),
      campaignId: z.string().uuid(),
      categoryId: z.string().uuid().optional(),
      delta: z.coerce
        .number()
        .int()
        .min(-PG_INT4_MAX, 'Nilai delta melebihi batas sistem.')
        .max(PG_INT4_MAX, 'Nilai delta melebihi batas sistem.')
        .refine((value) => value !== 0, 'Delta poin tidak boleh nol.'),
      reason: z.string().trim().min(3, 'Alasan koreksi minimal 3 karakter.').max(2000),
      reversesEntryId: z.string().uuid().optional(),
    })
    .safeParse({
      userId: formData.get('userId'),
      campaignId: formData.get('campaignId'),
      categoryId: formData.get('categoryId') || undefined,
      delta: formData.get('delta'),
      reason: formData.get('reason'),
      reversesEntryId: formData.get('reversesEntryId') || undefined,
    });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data koreksi tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('admin_adjust_point_ledger', {
    p_user_id: parsed.data.userId,
    p_campaign_id: parsed.data.campaignId,
    p_category_id: parsed.data.categoryId ?? null,
    p_delta: parsed.data.delta,
    p_reason: parsed.data.reason,
    p_idempotency_key: crypto.randomUUID(),
    p_reverses_entry_id: parsed.data.reversesEntryId ?? null,
  });
  if (error) {
    const raw = error.message.toLowerCase();
    return {
      ok: false,
      error: raw.includes('below zero')
        ? 'Saldo poin tidak mencukupi: penyesuaian/reversal ditolak karena akan membuat saldo kategori/kompetisi negatif.'
        : raw.includes('finalized') || raw.includes('archived') || raw.includes('status')
          ? 'Kompetisi yang sedang dijeda, draf, atau sudah difinalisasi tidak menerima koreksi poin baru.'
          : raw.includes('self')
            ? 'Administrator tidak dapat menyesuaikan atau membalik entri poin miliknya sendiri.'
            : 'Koreksi catatan poin gagal diproses. Pastikan peserta aktif & entri sumber valid.',
    };
  }

  revalidatePath('/admin/audit');
  revalidatePath('/admin');
  revalidatePath('/admin/reports');
  revalidatePath('/management');
  revalidatePath('/management/reports');
  revalidatePath('/employee');
  revalidatePath('/employee/leaderboard');
  revalidatePath('/employee/rewards');
  return { ok: true, message: 'Koreksi poin resmi berhasil dicatat secara permanen dan teraudit.' };
}

export async function createRewardAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const admin = await requireWorkspaceAccess('/admin/rewards');
  const parsed = z
    .object({
      campaignId: z.string().uuid().nullable(),
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9_-]{3,40}$/, 'Kode reward 3–40 karakter.'),
      title: z.string().trim().min(2).max(140),
      description: z.string().trim().max(1000).default(''),
      rewardType: z.enum([
        'tier_badge',
        'recognition',
        'merchandise_placeholder',
        'incentive_placeholder',
      ]),
      minPointsRequired: z.coerce
        .number()
        .int()
        .nonnegative()
        .max(PG_INT4_MAX, 'Syarat poin melebihi batas sistem.')
        .optional(),
      maxRankRequired: z.coerce.number().int().positive().max(100_000).optional(),
      requiresFinalizedCampaign: z.boolean().default(false),
      quota: z.coerce.number().int().positive().max(PG_INT4_MAX).optional(),
    })
    .safeParse({
      campaignId: formData.get('campaignId') || null,
      code: formData.get('code'),
      title: formData.get('title'),
      description: formData.get('description') ?? '',
      rewardType: formData.get('rewardType') ?? 'recognition',
      minPointsRequired: optionalFormValue(formData.get('minPointsRequired')),
      maxRankRequired: optionalFormValue(formData.get('maxRankRequired')),
      requiresFinalizedCampaign: formData.get('requiresFinalizedCampaign') === 'true',
      quota: optionalFormValue(formData.get('quota')),
    });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data reward tidak valid.' };
  }
  if (parsed.data.maxRankRequired && !parsed.data.campaignId) {
    return {
      ok: false,
      error: 'Reward berbasis peringkat harus ditautkan ke kompetisi tertentu.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: reward, error } = await supabase
    .from('rewards')
    .insert({
      campaign_id: parsed.data.campaignId,
      code: parsed.data.code,
      title: parsed.data.title,
      description: parsed.data.description,
      reward_type: parsed.data.rewardType,
      min_points_required: parsed.data.minPointsRequired ?? null,
      max_rank_required: parsed.data.maxRankRequired ?? null,
      requires_finalized_campaign:
        parsed.data.requiresFinalizedCampaign || Boolean(parsed.data.maxRankRequired),
      quota: parsed.data.quota ?? null,
      is_placeholder_demo: true,
      is_active: true,
      created_by: admin.id,
    })
    .select('id')
    .single();

  if (error || !reward) {
    return { ok: false, error: 'Reward gagal dibuat. Periksa keunikan kode reward.' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: admin.id,
    actor_role: 'ADMIN',
    action: 'reward.created',
    entity_type: 'reward',
    entity_id: reward.id,
    metadata: {
      code: parsed.data.code,
      title: parsed.data.title,
      maxRankRequired: parsed.data.maxRankRequired ?? null,
    },
  });

  revalidatePath('/admin/rewards');
  revalidatePath('/employee/rewards');
  return { ok: true, message: 'Program reward baru berhasil ditambahkan ke katalog.' };
}

export async function toggleRewardActiveAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const admin = await requireWorkspaceAccess('/admin/rewards');
  const parsed = z
    .object({
      rewardId: z.string().uuid(),
      isActive: z.enum(['true', 'false']),
    })
    .safeParse({
      rewardId: formData.get('rewardId'),
      isActive: formData.get('isActive'),
    });

  if (!parsed.success) return { ok: false, error: 'Permintaan reward tidak valid.' };
  const nextActive = parsed.data.isActive === 'true';

  const supabase = await createSupabaseServerClient();
  const { data: updated, error } = await supabase
    .from('rewards')
    .update({ is_active: nextActive })
    .eq('id', parsed.data.rewardId)
    .select('id')
    .maybeSingle();

  if (error || !updated) {
    return { ok: false, error: 'Status reward katalog gagal diperbarui.' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: admin.id,
    actor_role: 'ADMIN',
    action: 'reward.updated',
    entity_type: 'reward',
    entity_id: parsed.data.rewardId,
    metadata: { isActive: nextActive },
  });

  revalidatePath('/admin/rewards');
  revalidatePath('/employee/rewards');
  return { ok: true, message: nextActive ? 'Reward diaktifkan kembali.' : 'Reward dinonaktifkan.' };
}

export async function assignRewardAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const user = await requireWorkspaceAccess('/admin/rewards');
  const parsed = z
    .object({
      rewardId: z.string().uuid(),
      campaignId: z.string().uuid(),
      participantId: z.string().uuid(),
      notes: z.string().trim().max(2000),
    })
    .safeParse({
      rewardId: formData.get('rewardId'),
      campaignId: formData.get('campaignId'),
      participantId: formData.get('participantId'),
      notes: formData.get('notes') ?? '',
    });
  if (!parsed.success) return { ok: false, error: 'Data penetapan reward tidak valid.' };

  if (parsed.data.participantId === user.id) {
    return {
      ok: false,
      error: 'Administrator tidak dapat menetapkan reward untuk dirinya sendiri.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: reward }, { data: campaign }, participantProfile] = await Promise.all([
    supabase
      .from('rewards')
      .select(
        'id,min_points_required,max_rank_required,requires_finalized_campaign,quota,campaign_id,is_active,title',
      )
      .eq('id', parsed.data.rewardId)
      .maybeSingle(),
    supabase
      .from('campaigns')
      .select('id,title,status')
      .eq('id', parsed.data.campaignId)
      .maybeSingle(),
    supabase
      .from('profiles')
      .select('region_id, status')
      .eq('id', parsed.data.participantId)
      .maybeSingle(),
  ]);

  if (!reward || !reward.is_active) return { ok: false, error: 'Reward tidak aktif.' };
  if (reward.campaign_id && reward.campaign_id !== parsed.data.campaignId) {
    return {
      ok: false,
      error: 'Reward hanya berlaku untuk kompetisi yang ditautkan pada katalog.',
    };
  }
  if (!campaign) return { ok: false, error: 'Kompetisi target tidak ditemukan.' };
  if (
    (reward.requires_finalized_campaign || reward.max_rank_required) &&
    campaign.status !== 'finalized'
  ) {
    return {
      ok: false,
      error: `Reward "${reward.title}" mensyaratkan kompetisi "${campaign.title}" difinalisasi terlebih dahulu.`,
    };
  }

  if (!participantProfile.data?.region_id || participantProfile.data.status !== 'active') {
    return { ok: false, error: 'Peserta harus memiliki akun aktif dan wilayah yang valid.' };
  }

  if (reward.quota !== null) {
    const { count: usedQuota } = await supabase
      .from('reward_awards')
      .select('id', { count: 'exact', head: true })
      .eq('reward_id', reward.id)
      .neq('status', 'revoked');
    if ((usedQuota ?? 0) >= reward.quota) {
      return { ok: false, error: `Kuota reward (${reward.quota}) sudah terpenuhi.` };
    }
  }

  if (reward.min_points_required !== null) {
    const { data: balances } = await supabase
      .from('v_user_point_balances')
      .select('total_points')
      .eq('user_id', parsed.data.participantId)
      .eq('campaign_id', parsed.data.campaignId);
    const verifiedCampaignPoints = (balances ?? []).reduce(
      (sum, row) => sum + Number((row as { total_points?: number | null }).total_points ?? 0),
      0,
    );
    if (verifiedCampaignPoints < reward.min_points_required) {
      return {
        ok: false,
        error: `Poin terverifikasi peserta (${verifiedCampaignPoints}) belum memenuhi syarat minimum reward (${reward.min_points_required}).`,
      };
    }
  }

  if (reward.max_rank_required) {
    const { data: latestSnap } = await supabase
      .from('leaderboard_snapshots')
      .select('snapshot_key')
      .eq('campaign_id', parsed.data.campaignId)
      .eq('scope_type', 'master_overall')
      .order('snapshot_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: snap } = latestSnap
      ? await supabase
          .from('leaderboard_snapshots')
          .select('rank_position')
          .eq('campaign_id', parsed.data.campaignId)
          .eq('scope_type', 'master_overall')
          .eq('snapshot_key', latestSnap.snapshot_key)
          .eq('user_id', parsed.data.participantId)
          .limit(1)
          .maybeSingle()
      : { data: null };

    if (!snap || snap.rank_position > reward.max_rank_required) {
      return {
        ok: false,
        error: `Peringkat final peserta (${snap ? `#${snap.rank_position}` : 'belum masuk peringkat'}) belum memenuhi syarat top ${reward.max_rank_required}.`,
      };
    }
  }

  const { data: award, error } = await supabase
    .from('reward_awards')
    .insert({
      reward_id: parsed.data.rewardId,
      campaign_id: parsed.data.campaignId,
      user_id: parsed.data.participantId,
      region_id: participantProfile.data.region_id,
      status: 'awarded',
      awarded_by: user.id,
      notes: parsed.data.notes,
      idempotency_key: crypto.randomUUID(),
    })
    .select('id')
    .single();

  if (error || !award) {
    const msg = error?.message.toLowerCase() ?? '';
    return {
      ok: false,
      error: msg.includes('eligible')
        ? 'Peserta tidak memenuhi syarat kepesertaan pada kompetisi ini.'
        : msg.includes('rank')
          ? 'Peringkat final peserta belum memenuhi persyaratan reward.'
          : msg.includes('finalized')
            ? 'Kompetisi harus difinalisasi sebelum menetapkan reward ini.'
            : 'Reward tidak dapat ditetapkan. Duplikasi penetapan untuk peserta & kompetisi ini dicegah.',
    };
  }

  await Promise.all([
    supabase.from('notifications').insert({
      user_id: parsed.data.participantId,
      type: 'reward_awarded',
      title: 'Penghargaan Ditetapkan',
      body: `Penghargaan "${reward.title}" telah ditetapkan untuk Anda.`,
      entity_type: 'reward_award',
      entity_id: award.id,
      is_read: false,
    }),
    supabase.from('audit_logs').insert({
      actor_id: user.id,
      actor_role: 'ADMIN',
      action: 'reward.assigned',
      entity_type: 'reward_award',
      entity_id: award.id,
      region_id: participantProfile.data.region_id,
      metadata: {
        rewardId: parsed.data.rewardId,
        campaignId: parsed.data.campaignId,
        participantId: parsed.data.participantId,
      },
    }),
  ]);

  revalidatePath('/admin/rewards');
  revalidatePath('/admin');
  revalidatePath('/employee/rewards');
  revalidatePath('/employee');
  revalidatePath('/management');
  revalidatePath('/management/reports');
  return { ok: true, message: 'Reward berhasil ditetapkan dan notifikasi terkirim.' };
}

export async function updateRewardAwardStatusAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const admin = await requireWorkspaceAccess('/admin/rewards');
  const parsed = z
    .object({
      awardId: z.string().uuid(),
      status: z.enum(['pending_fulfillment', 'awarded', 'fulfilled', 'revoked']),
      reason: z.string().trim().max(500).optional(),
    })
    .safeParse({
      awardId: formData.get('awardId'),
      status: formData.get('status'),
      reason: formData.get('reason') || undefined,
    });

  if (!parsed.success) {
    return { ok: false, error: 'Status distribusi reward tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existingAward } = await supabase
    .from('reward_awards')
    .select('id, status, user_id, region_id, notes, rewards(title)')
    .eq('id', parsed.data.awardId)
    .maybeSingle();

  if (!existingAward) {
    return { ok: false, error: 'Data pemberian reward tidak ditemukan.' };
  }

  const allowedNext = ALLOWED_REWARD_AWARD_TRANSITIONS[existingAward.status] ?? [];
  if (!allowedNext.includes(parsed.data.status)) {
    return {
      ok: false,
      error: `Perubahan status reward dari ${formatRewardAwardStatusLabel(existingAward.status)} ke ${formatRewardAwardStatusLabel(parsed.data.status)} tidak diizinkan.`,
    };
  }

  const nextNotes =
    parsed.data.status === 'revoked' && parsed.data.reason
      ? `${existingAward.notes ? `${existingAward.notes} · ` : ''}[Dicabut: ${parsed.data.reason}]`
      : existingAward.notes;

  const { data: updatedAward, error } = await supabase
    .from('reward_awards')
    .update({ status: parsed.data.status, notes: nextNotes })
    .eq('id', parsed.data.awardId)
    .select('id')
    .maybeSingle();

  if (error || !updatedAward) {
    return { ok: false, error: 'Status penghargaan gagal diperbarui.' };
  }

  const rewardRel = Array.isArray(existingAward.rewards)
    ? existingAward.rewards[0]
    : existingAward.rewards;
  const rewardTitle = rewardRel?.title;

  const auditAndNotif: Array<PromiseLike<unknown>> = [
    supabase.from('audit_logs').insert({
      actor_id: admin.id,
      actor_role: 'ADMIN',
      action: 'reward_award.status_changed',
      entity_type: 'reward_award',
      entity_id: parsed.data.awardId,
      region_id: existingAward.region_id,
      metadata: {
        previousStatus: existingAward.status,
        status: parsed.data.status,
        reason: parsed.data.reason ?? null,
      },
    }),
  ];

  if (parsed.data.status === 'fulfilled' || parsed.data.status === 'revoked') {
    auditAndNotif.push(
      supabase.from('notifications').insert({
        user_id: existingAward.user_id,
        type: 'reward_awarded',
        title:
          parsed.data.status === 'fulfilled'
            ? 'Reward Telah Didistribusikan'
            : 'Penghargaan Dicabut',
        body:
          parsed.data.status === 'fulfilled'
            ? `Penghargaan "${rewardTitle ?? 'Reward Area 3'}" telah ditandai terkirim/diterima.`
            : `Penghargaan "${rewardTitle ?? 'Reward Area 3'}" dicabut${parsed.data.reason ? `: ${parsed.data.reason}` : '.'}`,
        entity_type: 'reward_award',
        entity_id: parsed.data.awardId,
        is_read: false,
      }),
    );
  }

  await Promise.all(auditAndNotif);

  revalidatePath('/admin/rewards');
  revalidatePath('/admin');
  revalidatePath('/employee/rewards');
  revalidatePath('/employee');
  revalidatePath('/management');
  revalidatePath('/management/reports');
  return { ok: true, message: 'Status distribusi reward berhasil diperbarui.' };
}
