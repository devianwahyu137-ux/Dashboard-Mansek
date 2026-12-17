import { z } from 'zod';

import { isUserEligibleForCampaign } from '@/features/campaigns/contracts';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const uuidSchema = z.string().uuid();

export interface CampaignRow {
  id: string;
  code: string;
  title: string;
  description: string;
  status: 'draft' | 'active' | 'paused' | 'closed' | 'finalized' | 'archived';
  starts_at: string;
  ends_at: string;
  submission_deadline_at: string;
  review_deadline_at?: string | null;
  eligibility_mode: 'open_all' | 'enrolled_only';
  target_region_id?: string | null;
  is_placeholder_demo: boolean;
}

export interface ActivityOption {
  id: string;
  campaign_id: string;
  category_id: string;
  code: string;
  name: string;
  description: string;
  requires_attachment: boolean;
  categories:
    | { id: string; code?: string; name: string; is_active?: boolean; is_submittable?: boolean }
    | Array<{
        id: string;
        code?: string;
        name: string;
        is_active?: boolean;
        is_submittable?: boolean;
      }>
    | null;
  point_rules: Array<{
    id: string;
    rule_name: string;
    base_points: number;
    max_points: number;
    scoring_mode: 'fixed' | 'tiered_placeholder' | 'manual_bounded';
    rule_type?: string | null;
    rounding_mode?: string | null;
    max_claim_quantity?: number | null;
    rule_config?: Record<string, unknown> | null;
    is_placeholder_demo: boolean;
    is_active: boolean;
    effective_from?: string | null;
    effective_to?: string | null;
  }>;
}

export interface SubmissionPointRuleSummary {
  id: string;
  rule_name: string;
  base_points: number;
  max_points: number;
  scoring_mode: 'fixed' | 'tiered_placeholder' | 'manual_bounded';
  rule_type?: string | null;
  rounding_mode?: string | null;
  max_claim_quantity?: number | null;
  rule_config?: Record<string, unknown> | null;
  is_placeholder_demo: boolean;
  is_active: boolean;
}

export interface SubmissionRow {
  id: string;
  campaign_id: string;
  point_rule_id?: string | null;
  title: string;
  description: string;
  occurred_at: string;
  declared_metric_value: number | null;
  claimed_points: number;
  awarded_points: number;
  status: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  created_at: string;
  campaigns:
    | { id?: string; title: string; status?: string; starts_at?: string; ends_at?: string }
    | Array<{ id?: string; title: string; status?: string; starts_at?: string; ends_at?: string }>
    | null;
  activities:
    | {
        id?: string;
        name: string;
        requires_attachment?: boolean;
        categories:
          | { id?: string; code?: string; name: string }
          | Array<{ id?: string; code?: string; name: string }>
          | null;
      }
    | Array<{
        id?: string;
        name: string;
        requires_attachment?: boolean;
        categories:
          | { id?: string; code?: string; name: string }
          | Array<{ id?: string; code?: string; name: string }>
          | null;
      }>
    | null;
  point_rules?: SubmissionPointRuleSummary | SubmissionPointRuleSummary[] | null;
  submission_reviews: Array<{
    decision: string;
    points_decided: number | null;
    notes: string;
    created_at: string;
  }>;
}

export interface LedgerRow {
  points_delta: number;
  campaign_id: string;
  created_at: string;
  entry_type: string;
  reason?: string;
}

export interface LeaderboardEntry {
  rank_position: number;
  user_id: string;
  full_name: string;
  employee_code: string;
  region_id: string | null;
  region_name: string;
  total_points: number;
  approved_submission_count: number;
  is_current_user: boolean;
}

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
}

export async function getEmployeeCampaigns(): Promise<{
  data: CampaignRow[];
  error: string | null;
}> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('campaigns')
    .select(
      'id, code, title, description, status, starts_at, ends_at, submission_deadline_at, review_deadline_at, eligibility_mode, target_region_id, is_placeholder_demo',
    )
    .in('status', ['active', 'closed', 'finalized'])
    .order('starts_at', { ascending: false });
  return {
    data: (data ?? []) as CampaignRow[],
    error: error ? 'Daftar kompetisi belum dapat dimuat.' : null,
  };
}

export async function getEmployeeCampaign(
  id: string,
): Promise<{ data: CampaignRow | null; error: string | null }> {
  if (!uuidSchema.safeParse(id).success) {
    return { data: null, error: null };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('campaigns')
    .select(
      'id, code, title, description, status, starts_at, ends_at, submission_deadline_at, review_deadline_at, eligibility_mode, target_region_id, is_placeholder_demo',
    )
    .eq('id', id)
    .maybeSingle();
  return {
    data: data as CampaignRow | null,
    error: error ? 'Data kompetisi tidak dapat dimuat.' : null,
  };
}

export async function getSubmissionOptions(
  campaignId?: string,
  eligibilityContext?: { userId: string; userRegionId: string | null },
): Promise<{ campaigns: CampaignRow[]; activities: ActivityOption[]; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  const campaignQuery = supabase
    .from('campaigns')
    .select(
      'id, code, title, description, status, starts_at, ends_at, submission_deadline_at, review_deadline_at, eligibility_mode, target_region_id, is_placeholder_demo',
    )
    .eq('status', 'active')
    .order('starts_at', { ascending: false });

  const enrollmentQuery = eligibilityContext
    ? supabase
        .from('campaign_participants')
        .select('campaign_id, eligibility_status')
        .eq('user_id', eligibilityContext.userId)
    : Promise.resolve({ data: null, error: null });

  const [campaignResult, activityResult, enrollmentResult] = await Promise.all([
    campaignQuery,
    supabase
      .from('activities')
      .select(
        'id, campaign_id, category_id, code, name, description, requires_attachment, categories(id, code, name, is_active, is_submittable), point_rules(id, rule_name, base_points, max_points, scoring_mode, rule_type, rounding_mode, max_claim_quantity, rule_config, is_placeholder_demo, is_active, effective_from, effective_to)',
      )
      .eq('is_active', true),
    enrollmentQuery,
  ]);

  if (campaignResult.error || activityResult.error || enrollmentResult.error) {
    return {
      campaigns: [],
      activities: [],
      error: 'Data kompetisi dan aktivitas tidak dapat dimuat.',
    };
  }

  let campaigns = (campaignResult.data ?? []) as CampaignRow[];
  if (eligibilityContext) {
    const nowMs = Date.now();
    const enrolledIds = (enrollmentResult.data ?? [])
      .filter((row) => (row as { eligibility_status: string }).eligibility_status === 'eligible')
      .map((row) => (row as { campaign_id: string }).campaign_id);
    const excludedIds = (enrollmentResult.data ?? [])
      .filter((row) => (row as { eligibility_status: string }).eligibility_status !== 'eligible')
      .map((row) => (row as { campaign_id: string }).campaign_id);

    campaigns = campaigns.filter((camp) => {
      const startMs = new Date(camp.starts_at).getTime();
      const deadlineMs = new Date(camp.submission_deadline_at).getTime();
      const withinWindow = nowMs >= startMs && nowMs <= deadlineMs;
      return (
        withinWindow &&
        isUserEligibleForCampaign({
          campaign: camp,
          userRegionId: eligibilityContext.userRegionId,
          enrolledCampaignIds: enrolledIds,
          excludedCampaignIds: excludedIds,
        })
      );
    });
  }
  let activities = ((activityResult.data ?? []) as ActivityOption[])
    .filter((activity) => {
      const cat = Array.isArray(activity.categories) ? activity.categories[0] : activity.categories;
      return (
        cat?.is_active !== false &&
        cat?.is_submittable !== false &&
        cat?.code !== 'MASTER_LEADERBOARD'
      );
    })
    .map((activity) => {
      const nowIso = new Date().toISOString();
      return {
        ...activity,
        point_rules: activity.point_rules.filter(
          (rule) =>
            rule.is_active &&
            (!rule.effective_from || nowIso >= rule.effective_from) &&
            (!rule.effective_to || nowIso <= rule.effective_to),
        ),
      };
    });

  if (campaignId) {
    activities = activities.filter((activity) => activity.campaign_id === campaignId);
  }
  return { campaigns, activities, error: null };
}

export async function getEmployeeSubmissions(
  userId: string,
  status?: string,
): Promise<{ data: SubmissionRow[]; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from('submissions')
    .select(
      'id, campaign_id, point_rule_id, title, description, occurred_at, declared_metric_value, claimed_points, awarded_points, status, submitted_at, reviewed_at, created_at, campaigns(id, title, status), activities(id, name, requires_attachment, categories(id, code, name)), point_rules(id, rule_name, base_points, max_points, scoring_mode, rule_type, rounding_mode, max_claim_quantity, rule_config, is_placeholder_demo, is_active), submission_reviews(decision, points_decided, notes, created_at)',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (status && status !== 'all') {
    query = query.eq('status', status);
  }
  const { data, error } = await query;
  return {
    data: (data ?? []) as SubmissionRow[],
    error: error ? 'Riwayat pengajuan belum dapat dimuat.' : null,
  };
}

export async function getEmployeeSubmission(
  id: string,
  userId: string,
): Promise<{ data: SubmissionRow | null; error: string | null }> {
  if (!uuidSchema.safeParse(id).success) {
    return { data: null, error: null };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('submissions')
    .select(
      'id, campaign_id, point_rule_id, title, description, occurred_at, declared_metric_value, claimed_points, awarded_points, status, submitted_at, reviewed_at, created_at, campaigns(id, title, status, starts_at, ends_at), activities(id, name, requires_attachment, categories(id, code, name)), point_rules(id, rule_name, base_points, max_points, scoring_mode, rule_type, rounding_mode, max_claim_quantity, rule_config, is_placeholder_demo, is_active), submission_reviews(decision, points_decided, notes, created_at)',
    )
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  return {
    data: data as SubmissionRow | null,
    error: error ? 'Detail pengajuan belum dapat dimuat.' : null,
  };
}

export async function getEmployeeLedger(
  userId: string,
): Promise<{ data: LedgerRow[]; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('point_ledger')
    .select('points_delta, campaign_id, created_at, entry_type, reason')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  return {
    data: (data ?? []) as LedgerRow[],
    error: error ? 'Riwayat poin belum dapat dimuat.' : null,
  };
}

export async function getEmployeeVerifiedBalance(
  userId: string,
): Promise<{ totalPoints: number; byCampaign: Record<string, number>; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('v_user_point_balances')
    .select('campaign_id, total_points')
    .eq('user_id', userId);
  const byCampaign: Record<string, number> = {};
  const totalPoints = (data ?? []).reduce((sum, row) => {
    const item = row as { campaign_id?: string | null; total_points?: number | null };
    const pts = Number(item.total_points ?? 0);
    if (item.campaign_id) {
      byCampaign[item.campaign_id] = (byCampaign[item.campaign_id] ?? 0) + pts;
    }
    return sum + pts;
  }, 0);
  return {
    totalPoints,
    byCampaign,
    error: error ? 'Saldo poin terverifikasi belum dapat dimuat.' : null,
  };
}

export async function getEmployeeNotifications(
  userId: string,
): Promise<{ data: NotificationRow[]; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, title, body, entity_type, entity_id, is_read, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(6);
  return {
    data: (data ?? []) as NotificationRow[],
    error: error ? 'Notifikasi belum dapat dimuat.' : null,
  };
}

export async function getLeaderboardData(options?: {
  campaignId?: string;
  campaignStatus?: string;
  regionId?: string;
  categoryId?: string;
}): Promise<{
  entries: LeaderboardEntry[];
  categories: Array<{ id: string; code: string; name: string }>;
  regions: Array<{ id: string; name: string }>;
  source: 'live_ledger' | 'snapshot';
  error: string | null;
}> {
  const supabase = await createSupabaseServerClient();
  const safeCampaignId =
    options?.campaignId && uuidSchema.safeParse(options.campaignId).success
      ? options.campaignId
      : undefined;
  const safeRegionId =
    options?.regionId && uuidSchema.safeParse(options.regionId).success
      ? options.regionId
      : undefined;
  const safeCategoryId =
    options?.categoryId && uuidSchema.safeParse(options.categoryId).success
      ? options.categoryId
      : undefined;

  const scopeType: 'master_overall' | 'regional' | 'category' = safeCategoryId
    ? 'category'
    : safeRegionId
      ? 'regional'
      : 'master_overall';
  const effectiveRegionId = scopeType === 'regional' ? safeRegionId : undefined;

  const [catResult, regionResult, rpcResult, campaignStatusResult] = await Promise.all([
    supabase
      .from('categories')
      .select('id, code, name')
      .eq('is_active', true)
      .eq('is_submittable', true)
      .order('display_order'),
    supabase.from('regions').select('id, name').eq('is_active', true).order('name'),
    supabase.rpc('get_campaign_leaderboard', {
      p_campaign_id: safeCampaignId ?? null,
      p_scope_type: scopeType,
      p_region_id: effectiveRegionId ?? null,
      p_category_id: safeCategoryId ?? null,
    }),
    safeCampaignId && !options?.campaignStatus
      ? supabase.from('campaigns').select('status').eq('id', safeCampaignId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const effectiveStatus = options?.campaignStatus ?? campaignStatusResult.data?.status;

  if (!rpcResult.error && Array.isArray(rpcResult.data)) {
    return {
      entries: rpcResult.data as LeaderboardEntry[],
      categories: catResult.data ?? [],
      regions: regionResult.data ?? [],
      source: effectiveStatus === 'finalized' ? 'snapshot' : 'live_ledger',
      error: null,
    };
  }

  // Fallback to latest leaderboard_snapshots batch if live RPC is unavailable
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let latestKeyQuery = supabase
    .from('leaderboard_snapshots')
    .select('snapshot_key')
    .eq('scope_type', scopeType)
    .order('snapshot_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1);

  if (safeCampaignId) latestKeyQuery = latestKeyQuery.eq('campaign_id', safeCampaignId);
  if (effectiveRegionId) latestKeyQuery = latestKeyQuery.eq('region_id', effectiveRegionId);
  if (safeCategoryId) latestKeyQuery = latestKeyQuery.eq('category_id', safeCategoryId);

  const latestKeyResult = await latestKeyQuery.maybeSingle<{ snapshot_key: string }>();
  const latestSnapshotKey = latestKeyResult.data?.snapshot_key ?? null;

  if (!latestSnapshotKey) {
    return {
      entries: [],
      categories: catResult.data ?? [],
      regions: regionResult.data ?? [],
      source: 'snapshot',
      error: 'Peringkat klasemen belum dapat dimuat.',
    };
  }

  let snapshotQuery = supabase
    .from('leaderboard_snapshots')
    .select(
      'rank_position, user_id, total_points, approved_submission_count, region_id, profiles(full_name, employee_code), regions(name)',
    )
    .eq('scope_type', scopeType)
    .eq('snapshot_key', latestSnapshotKey)
    .order('rank_position', { ascending: true })
    .limit(100);

  if (safeCampaignId) snapshotQuery = snapshotQuery.eq('campaign_id', safeCampaignId);
  if (effectiveRegionId) snapshotQuery = snapshotQuery.eq('region_id', effectiveRegionId);
  if (safeCategoryId) snapshotQuery = snapshotQuery.eq('category_id', safeCategoryId);

  const snapshotResult = await snapshotQuery;
  const fallbackEntries: LeaderboardEntry[] = (snapshotResult.data ?? []).map((row) => {
    const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const reg = Array.isArray(row.regions) ? row.regions[0] : row.regions;
    return {
      rank_position: row.rank_position,
      user_id: row.user_id,
      full_name: prof?.full_name ?? 'Peserta',
      employee_code: prof?.employee_code ?? '—',
      region_id: row.region_id,
      region_name: reg?.name ?? 'Area 3',
      total_points: row.total_points,
      approved_submission_count: row.approved_submission_count,
      is_current_user: Boolean(authUser && row.user_id === authUser.id),
    };
  });

  return {
    entries: fallbackEntries,
    categories: catResult.data ?? [],
    regions: regionResult.data ?? [],
    source: 'snapshot',
    error: snapshotResult.error ? 'Peringkat klasemen belum dapat dimuat.' : null,
  };
}

export interface RewardCatalogItem {
  id: string;
  campaign_id: string | null;
  code: string;
  title: string;
  description: string;
  reward_type: string;
  min_points_required: number | null;
  max_rank_required?: number | null;
  requires_finalized_campaign?: boolean;
  quota: number | null;
  is_placeholder_demo: boolean;
  campaigns?:
    | { id: string; title: string; status: string; starts_at: string; ends_at: string }
    | Array<{ id: string; title: string; status: string; starts_at: string; ends_at: string }>
    | null;
}

export async function getRewards(userId: string): Promise<{
  rewards: RewardCatalogItem[];
  awards: Array<{
    reward_id: string;
    status: string;
    awarded_at: string;
    notes: string;
  }>;
  error: string | null;
}> {
  const supabase = await createSupabaseServerClient();
  const [rewardRes, awardRes] = await Promise.all([
    supabase
      .from('rewards')
      .select(
        'id, campaign_id, code, title, description, reward_type, min_points_required, max_rank_required, requires_finalized_campaign, quota, is_placeholder_demo, is_active, campaigns(id, title, status, starts_at, ends_at)',
      )
      .eq('is_active', true)
      .order('min_points_required', { ascending: true }),
    supabase
      .from('reward_awards')
      .select('reward_id, status, awarded_at, notes')
      .eq('user_id', userId)
      .order('awarded_at', { ascending: false }),
  ]);

  if (rewardRes.error) {
    return { rewards: [], awards: [], error: 'Katalog reward belum dapat dimuat.' };
  }

  return {
    rewards: (rewardRes.data ?? []) as RewardCatalogItem[],
    awards: awardRes.data ?? [],
    error: awardRes.error ? 'Status penghargaan Anda belum dapat dimuat.' : null,
  };
}

export interface CompetitionCategoryRow {
  id: string;
  code: string;
  name: string;
  description: string;
  display_order: number;
}

export async function getCompetitionCatalog(userId: string): Promise<{
  campaigns: CampaignRow[];
  categories: CompetitionCategoryRow[];
  activities: ActivityOption[];
  rewards: RewardCatalogItem[];
  awards: Array<{ reward_id: string; status: string; awarded_at: string; notes: string }>;
  enrolledCampaignIds: string[];
  excludedCampaignIds: string[];
  serverNowMs: number;
  error: string | null;
}> {
  const supabase = await createSupabaseServerClient();
  const [campaignRes, categoryRes, activityRes, rewardRes, awardRes, enrollmentRes] =
    await Promise.all([
      supabase
        .from('campaigns')
        .select(
          'id, code, title, description, status, starts_at, ends_at, submission_deadline_at, review_deadline_at, eligibility_mode, target_region_id, is_placeholder_demo',
        )
        .in('status', ['active', 'closed', 'finalized'])
        .order('starts_at', { ascending: false }),
      supabase
        .from('categories')
        .select('id, code, name, description, display_order')
        .eq('is_active', true)
        .eq('is_submittable', true)
        .order('display_order'),
      supabase
        .from('activities')
        .select(
          'id, campaign_id, category_id, code, name, description, requires_attachment, categories(id, code, name, is_submittable), point_rules(id, rule_name, base_points, max_points, scoring_mode, rule_type, rounding_mode, max_claim_quantity, rule_config, is_placeholder_demo, is_active)',
        )
        .eq('is_active', true),
      supabase
        .from('rewards')
        .select(
          'id, campaign_id, code, title, description, reward_type, min_points_required, max_rank_required, requires_finalized_campaign, quota, is_placeholder_demo, campaigns(id, title, status, starts_at, ends_at)',
        )
        .eq('is_active', true)
        .order('min_points_required', { ascending: true }),
      supabase
        .from('reward_awards')
        .select('reward_id, status, awarded_at, notes')
        .eq('user_id', userId)
        .order('awarded_at', { ascending: false }),
      supabase
        .from('campaign_participants')
        .select('campaign_id, eligibility_status')
        .eq('user_id', userId),
    ]);

  const hasError = Boolean(
    campaignRes.error ||
    categoryRes.error ||
    activityRes.error ||
    rewardRes.error ||
    awardRes.error ||
    enrollmentRes.error,
  );

  const categories = ((categoryRes.data ?? []) as CompetitionCategoryRow[]).filter(
    (cat) => cat.code !== 'MASTER_LEADERBOARD',
  );

  const activities = ((activityRes.data ?? []) as ActivityOption[])
    .filter((activity) => {
      const cat = Array.isArray(activity.categories) ? activity.categories[0] : activity.categories;
      return cat?.is_submittable !== false && cat?.code !== 'MASTER_LEADERBOARD';
    })
    .map((activity) => ({
      ...activity,
      point_rules: activity.point_rules.filter((rule) => rule.is_active),
    }));

  const enrolledCampaignIds = (enrollmentRes.data ?? [])
    .filter((row) => (row as { eligibility_status: string }).eligibility_status === 'eligible')
    .map((row) => (row as { campaign_id: string }).campaign_id);
  const excludedCampaignIds = (enrollmentRes.data ?? [])
    .filter((row) => (row as { eligibility_status: string }).eligibility_status !== 'eligible')
    .map((row) => (row as { campaign_id: string }).campaign_id);

  return {
    campaigns: (campaignRes.data ?? []) as CampaignRow[],
    categories,
    activities,
    rewards: (rewardRes.data ?? []) as RewardCatalogItem[],
    awards: awardRes.data ?? [],
    enrolledCampaignIds,
    excludedCampaignIds,
    serverNowMs: Date.now(),
    error: hasError ? 'Katalog kompetisi belum dapat dimuat lengkap.' : null,
  };
}
