'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireWorkspaceAccess } from '@/features/auth/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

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
    .regex(/^[A-Z0-9_-]{3,40}$/, 'Kode campaign 3–40 karakter: huruf, angka, - atau _.'),
  title: z.string().trim().min(3, 'Nama campaign minimal 3 karakter.').max(160),
  description: z.string().trim().max(3000),
  startsAt: z.string().min(1, 'Tanggal mulai wajib diisi.'),
  endsAt: z.string().min(1, 'Tanggal selesai wajib diisi.'),
  submissionDeadlineAt: z.string().min(1, 'Batas pengajuan wajib diisi.'),
  reviewDeadlineAt: z.string().min(1, 'Batas review wajib diisi.'),
  eligibilityMode: z.enum(['open_all', 'enrolled_only']),
});

function toUtc(dateOnly: string, endOfDay = false): string {
  return new Date(`${dateOnly}T${endOfDay ? '23:59:59' : '00:00:00'}+07:00`).toISOString();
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
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data campaign tidak valid.' };
  }

  const startsAt = toUtc(parsed.data.startsAt);
  const endsAt = toUtc(parsed.data.endsAt, true);
  const submissionDeadlineAt = toUtc(parsed.data.submissionDeadlineAt, true);
  const reviewDeadlineAt = toUtc(parsed.data.reviewDeadlineAt, true);

  if (
    endsAt <= startsAt ||
    submissionDeadlineAt > endsAt ||
    reviewDeadlineAt < submissionDeadlineAt
  ) {
    return {
      ok: false,
      error:
        'Urutan waktu tidak valid: batas pengajuan harus dalam periode campaign dan batas review tidak boleh mendahului pengajuan.',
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
    return { ok: false, error: 'Campaign tidak dapat dibuat. Periksa data atau kode unik.' };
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
  return { ok: true, message: 'Campaign draft berhasil dibuat.' };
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
      error: parsed.error.issues[0]?.message ?? 'Perubahan campaign tidak valid.',
    };
  }

  const startsAt = toUtc(parsed.data.startsAt);
  const endsAt = toUtc(parsed.data.endsAt, true);
  const submissionDeadlineAt = toUtc(parsed.data.submissionDeadlineAt, true);
  const reviewDeadlineAt = toUtc(parsed.data.reviewDeadlineAt, true);

  if (
    endsAt <= startsAt ||
    submissionDeadlineAt > endsAt ||
    reviewDeadlineAt < submissionDeadlineAt
  ) {
    return { ok: false, error: 'Urutan tanggal campaign tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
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
    .eq('status', 'draft');

  if (error) {
    return { ok: false, error: 'Hanya campaign berstatus draft yang dapat diubah.' };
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
  return { ok: true, message: 'Campaign draft berhasil diperbarui.' };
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
      return { ok: false, error: 'Finalisasi campaign gagal. Pastikan campaign telah ditutup.' };
    }
  } else {
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id,status')
      .eq('id', campaignId.data)
      .single();
    if (!campaign) return { ok: false, error: 'Campaign tidak ditemukan.' };
    if (campaign.status === 'finalized' || campaign.status === 'archived') {
      return {
        ok: false,
        error: 'Campaign yang sudah difinalisasi atau diarsipkan tidak dapat diubah.',
      };
    }
    if (status.data === 'active' && !['draft', 'paused'].includes(campaign.status)) {
      return { ok: false, error: 'Hanya campaign draft atau dijeda yang dapat diaktifkan.' };
    }

    const { error } = await supabase
      .from('campaigns')
      .update({
        status: status.data,
        archived_at: status.data === 'archived' ? new Date().toISOString() : null,
      })
      .eq('id', campaignId.data);
    if (error) return { ok: false, error: 'Status campaign tidak dapat diperbarui.' };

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
  revalidatePath('/employee/campaigns');
  return { ok: true, message: `Status campaign diperbarui menjadi ${status.data}.` };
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
  const user = await requireWorkspaceAccess('/admin/campaigns');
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
      basePoints: z.coerce.number().int().min(0),
      maxPoints: z.coerce.number().int().min(0),
      pointsPerUnit: z.coerce.number().nonnegative().optional(),
      maxClaimQuantity: z.coerce.number().positive().optional(),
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
      ruleName: formData.get('ruleName'),
      ruleType: formData.get('ruleType'),
      roundingMode: formData.get('roundingMode') ?? 'nearest_integer',
      basePoints: formData.get('basePoints'),
      maxPoints: formData.get('maxPoints'),
      pointsPerUnit:
        formData.get('pointsPerUnit') === '' ? undefined : formData.get('pointsPerUnit'),
      maxClaimQuantity:
        formData.get('maxClaimQuantity') === '' ? undefined : formData.get('maxClaimQuantity'),
    });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Konfigurasi aktivitas tidak valid.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: activity, error: actErr } = await supabase
    .from('activities')
    .insert({
      campaign_id: parsed.data.campaignId,
      category_id: parsed.data.categoryId,
      code: parsed.data.code,
      name: parsed.data.name,
      description: parsed.data.description,
      requires_attachment: false,
      is_active: true,
    })
    .select('id')
    .single();

  if (actErr || !activity) {
    return {
      ok: false,
      error: 'Aktivitas gagal dibuat. Pastikan kode aktivitas unik per campaign.',
    };
  }

  const ruleConfig: Record<string, unknown> = {
    disclaimer: 'CONFIGURED_DEMO_OR_STAGING_RULE',
  };
  if (parsed.data.ruleType === 'points_per_quantity' && parsed.data.pointsPerUnit !== undefined) {
    ruleConfig.points_per_unit = parsed.data.pointsPerUnit;
  }

  const { error: ruleErr } = await supabase.from('point_rules').insert({
    activity_id: activity.id,
    version: 1,
    rule_name: parsed.data.ruleName,
    scoring_mode:
      parsed.data.ruleType === 'fixed'
        ? 'fixed'
        : parsed.data.ruleType === 'threshold' || parsed.data.ruleType === 'milestone'
          ? 'tiered_placeholder'
          : 'manual_bounded',
    rule_type: parsed.data.ruleType,
    rounding_mode: parsed.data.roundingMode,
    base_points: parsed.data.basePoints,
    max_points: parsed.data.maxPoints,
    max_claim_quantity: parsed.data.maxClaimQuantity ?? null,
    rule_config: ruleConfig,
    is_placeholder_demo: true,
    is_active: true,
    created_by: user.id,
  });

  if (ruleErr) {
    return { ok: false, error: 'Aktivitas dibuat, namun aturan poin awal gagal disimpan.' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'ADMIN',
    action: 'activity_and_rule.created',
    entity_type: 'activity',
    entity_id: activity.id,
    metadata: {
      campaignId: parsed.data.campaignId,
      code: parsed.data.code,
      ruleType: parsed.data.ruleType,
    },
  });

  revalidatePath('/admin/campaigns');
  revalidatePath('/employee/submissions/new');
  return { ok: true, message: 'Aktivitas dan aturan poin v1 berhasil dikonfigurasi.' };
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
  const { data: profile } = await supabase
    .from('profiles')
    .select('region_id, team_id')
    .eq('id', parsed.data.userId)
    .maybeSingle();

  if (!profile?.region_id) {
    return { ok: false, error: 'Peserta wajib memiliki region pada profilnya.' };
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
    return { ok: false, error: 'Kepesertaan campaign gagal diperbarui.' };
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
  return { ok: true, message: 'Status kepesertaan campaign berhasil disimpan.' };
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

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      region_id: parsed.data.regionId,
      team_id: parsed.data.teamId,
      status: parsed.data.status,
    })
    .eq('id', parsed.data.userId);

  if (error) {
    return {
      ok: false,
      error: 'Profil peserta gagal diperbarui. Pastikan tim sesuai dengan region yang dipilih.',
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
    })
    .safeParse({
      userId: formData.get('userId'),
      roleId: formData.get('roleId'),
      regionId: formData.get('regionId') || null,
    });

  if (!parsed.success) {
    return { ok: false, error: 'Data penugasan peran tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('user_roles').insert({
    user_id: parsed.data.userId,
    role_id: parsed.data.roleId,
    region_id: parsed.data.regionId,
    team_id: null,
    assigned_by: admin.id,
    is_active: true,
  });

  if (error) {
    return {
      ok: false,
      error: 'Peran tidak dapat ditambahkan (mungkin peran dengan cakupan tersebut sudah ada).',
    };
  }

  await supabase.from('audit_logs').insert({
    actor_id: admin.id,
    actor_role: 'ADMIN',
    action: 'user_role.assigned',
    entity_type: 'profile',
    entity_id: parsed.data.userId,
    region_id: parsed.data.regionId,
    metadata: { roleId: parsed.data.roleId },
  });

  revalidatePath('/admin/participants');
  return { ok: true, message: 'Peran baru berhasil ditetapkan untuk pengguna.' };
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
    return {
      ok: false,
      error:
        'Koreksi ledger gagal diproses. Pastikan peserta aktif memiliki region & entri reversal valid.',
    };
  }

  revalidatePath('/admin/audit');
  revalidatePath('/admin');
  revalidatePath('/employee');
  revalidatePath('/employee/leaderboard');
  return { ok: true, message: 'Koreksi ledger berhasil dicatat sebagai entri append-only.' };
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
      minPointsRequired: z.coerce.number().int().nonnegative().optional(),
      quota: z.coerce.number().int().positive().optional(),
    })
    .safeParse({
      campaignId: formData.get('campaignId') || null,
      code: formData.get('code'),
      title: formData.get('title'),
      description: formData.get('description') ?? '',
      rewardType: formData.get('rewardType') ?? 'recognition',
      minPointsRequired:
        formData.get('minPointsRequired') === '' ? undefined : formData.get('minPointsRequired'),
      quota: formData.get('quota') === '' ? undefined : formData.get('quota'),
    });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data reward tidak valid.' };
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
    metadata: { code: parsed.data.code, title: parsed.data.title },
  });

  revalidatePath('/admin/rewards');
  revalidatePath('/employee/rewards');
  return { ok: true, message: 'Reward baru berhasil ditambahkan ke katalog.' };
}

export async function assignRewardAction(
  _previous: GovernanceActionState,
  formData: FormData,
): Promise<GovernanceActionState> {
  const user = await requireWorkspaceAccess('/admin/rewards');
  const schema = z.object({
    rewardId: z.string().uuid(),
    campaignId: z.string().uuid(),
    participantId: z.string().uuid(),
    notes: z.string().trim().max(2000),
  });
  const parsed = schema.safeParse({
    rewardId: formData.get('rewardId'),
    campaignId: formData.get('campaignId'),
    participantId: formData.get('participantId'),
    notes: formData.get('notes') ?? '',
  });
  if (!parsed.success) return { ok: false, error: 'Data penugasan reward tidak valid.' };

  const supabase = await createSupabaseServerClient();
  const { data: reward } = await supabase
    .from('rewards')
    .select('id,min_points_required,campaign_id,is_active,title')
    .eq('id', parsed.data.rewardId)
    .maybeSingle();
  if (!reward || !reward.is_active) return { ok: false, error: 'Reward tidak aktif.' };

  const participantProfile = await supabase
    .from('profiles')
    .select('region_id')
    .eq('id', parsed.data.participantId)
    .maybeSingle();

  if (!participantProfile.data?.region_id) {
    return { ok: false, error: 'Peserta tidak memiliki region yang valid.' };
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
    return {
      ok: false,
      error: 'Reward tidak dapat ditetapkan. Reward duplikat untuk peserta & campaign ini dicegah.',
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
  revalidatePath('/employee/rewards');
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
    })
    .safeParse({
      awardId: formData.get('awardId'),
      status: formData.get('status'),
    });

  if (!parsed.success) {
    return { ok: false, error: 'Status distribusi reward tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('reward_awards')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.awardId);

  if (error) {
    return { ok: false, error: 'Status penghargaan gagal diperbarui.' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: admin.id,
    actor_role: 'ADMIN',
    action: 'reward_award.status_changed',
    entity_type: 'reward_award',
    entity_id: parsed.data.awardId,
    metadata: { status: parsed.data.status },
  });

  revalidatePath('/admin/rewards');
  revalidatePath('/employee/rewards');
  return { ok: true, message: 'Status distribusi reward berhasil diperbarui.' };
}
