import { createSupabaseServerClient } from '@/lib/supabase/server';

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
    | { id: string; code?: string; name: string; is_submittable?: boolean }
    | Array<{ id: string; code?: string; name: string; is_submittable?: boolean }>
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
  }>;
}

export interface SubmissionRow {
  id: string;
  campaign_id: string;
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
  campaigns: { title: string } | Array<{ title: string }> | null;
  activities:
    | { name: string; categories: { name: string } | Array<{ name: string }> | null }
    | Array<{ name: string; categories: { name: string } | Array<{ name: string }> | null }>
    | null;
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
      'id, code, title, description, status, starts_at, ends_at, submission_deadline_at, review_deadline_at, eligibility_mode, is_placeholder_demo',
    )
    .in('status', ['active', 'closed', 'finalized'])
    .order('starts_at', { ascending: false });
  return { data: (data ?? []) as CampaignRow[], error: error?.message ?? null };
}

export async function getEmployeeCampaign(
  id: string,
): Promise<{ data: CampaignRow | null; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('campaigns')
    .select(
      'id, code, title, description, status, starts_at, ends_at, submission_deadline_at, review_deadline_at, eligibility_mode, is_placeholder_demo',
    )
    .eq('id', id)
    .maybeSingle();
  return { data: data as CampaignRow | null, error: error?.message ?? null };
}

export async function getSubmissionOptions(
  campaignId?: string,
): Promise<{ campaigns: CampaignRow[]; activities: ActivityOption[]; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  const campaignQuery = supabase
    .from('campaigns')
    .select(
      'id, code, title, description, status, starts_at, ends_at, submission_deadline_at, review_deadline_at, eligibility_mode, is_placeholder_demo',
    )
    .eq('status', 'active')
    .order('starts_at', { ascending: false });

  const [campaignResult, activityResult] = await Promise.all([
    campaignQuery,
    supabase
      .from('activities')
      .select(
        'id, campaign_id, category_id, code, name, description, requires_attachment, categories(id, code, name, is_submittable), point_rules(id, rule_name, base_points, max_points, scoring_mode, rule_type, rounding_mode, max_claim_quantity, rule_config, is_placeholder_demo, is_active)',
      )
      .eq('is_active', true),
  ]);

  if (campaignResult.error || activityResult.error) {
    return {
      campaigns: [],
      activities: [],
      error:
        campaignResult.error?.message ??
        activityResult.error?.message ??
        'Data kampanye tidak dapat dimuat.',
    };
  }

  const campaigns = (campaignResult.data ?? []) as CampaignRow[];
  let activities = ((activityResult.data ?? []) as ActivityOption[])
    .filter((activity) => {
      const cat = Array.isArray(activity.categories) ? activity.categories[0] : activity.categories;
      return cat?.is_submittable !== false && cat?.code !== 'MASTER_LEADERBOARD';
    })
    .map((activity) => ({
      ...activity,
      point_rules: activity.point_rules.filter((rule) => rule.is_active),
    }));

  if (campaignId) {
    activities = activities.filter((activity) => activity.campaign_id === campaignId);
  }
  return { campaigns, activities, error: null };
}

export async function getEmployeeSubmissions(
  status?: string,
): Promise<{ data: SubmissionRow[]; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from('submissions')
    .select(
      'id, campaign_id, title, description, occurred_at, declared_metric_value, claimed_points, awarded_points, status, submitted_at, reviewed_at, created_at, campaigns(title), activities(name, categories(name)), submission_reviews(decision, points_decided, notes, created_at)',
    )
    .order('created_at', { ascending: false })
    .limit(100);
  if (status && status !== 'all') {
    query = query.eq('status', status);
  }
  const { data, error } = await query;
  return { data: (data ?? []) as SubmissionRow[], error: error?.message ?? null };
}

export async function getEmployeeSubmission(
  id: string,
): Promise<{ data: SubmissionRow | null; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('submissions')
    .select(
      'id, campaign_id, title, description, occurred_at, declared_metric_value, claimed_points, awarded_points, status, submitted_at, reviewed_at, created_at, campaigns(title), activities(name, categories(name)), submission_reviews(decision, points_decided, notes, created_at)',
    )
    .eq('id', id)
    .maybeSingle();
  return { data: data as SubmissionRow | null, error: error?.message ?? null };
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
  return { data: (data ?? []) as LedgerRow[], error: error?.message ?? null };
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
  return { data: (data ?? []) as NotificationRow[], error: error?.message ?? null };
}

export async function getLeaderboardData(options?: {
  campaignId?: string;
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
  const scopeType: 'master_overall' | 'regional' | 'category' = options?.categoryId
    ? 'category'
    : options?.regionId
      ? 'regional'
      : 'master_overall';

  const [catResult, regionResult, rpcResult] = await Promise.all([
    supabase
      .from('categories')
      .select('id, code, name')
      .eq('is_active', true)
      .eq('is_submittable', true)
      .order('display_order'),
    supabase.from('regions').select('id, name').eq('is_active', true).order('name'),
    supabase.rpc('get_campaign_leaderboard', {
      p_campaign_id: options?.campaignId || null,
      p_scope_type: scopeType,
      p_region_id: options?.regionId || null,
      p_category_id: options?.categoryId || null,
    }),
  ]);

  if (!rpcResult.error && Array.isArray(rpcResult.data)) {
    return {
      entries: rpcResult.data as LeaderboardEntry[],
      categories: catResult.data ?? [],
      regions: regionResult.data ?? [],
      source: 'live_ledger',
      error: null,
    };
  }

  // Fallback to leaderboard_snapshots if live RPC is unavailable on an un-migrated preview DB
  let snapshotQuery = supabase
    .from('leaderboard_snapshots')
    .select(
      'rank_position, user_id, total_points, approved_submission_count, region_id, profiles(full_name, employee_code), regions(name)',
    )
    .eq('scope_type', scopeType)
    .order('rank_position', { ascending: true })
    .limit(100);

  if (options?.campaignId) snapshotQuery = snapshotQuery.eq('campaign_id', options.campaignId);
  if (options?.regionId) snapshotQuery = snapshotQuery.eq('region_id', options.regionId);
  if (options?.categoryId) snapshotQuery = snapshotQuery.eq('category_id', options.categoryId);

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
      is_current_user: false,
    };
  });

  return {
    entries: fallbackEntries,
    categories: catResult.data ?? [],
    regions: regionResult.data ?? [],
    source: 'snapshot',
    error: snapshotResult.error?.message ?? rpcResult.error?.message ?? null,
  };
}

export async function getRewards(userId: string): Promise<{
  rewards: Array<{
    id: string;
    code: string;
    title: string;
    description: string;
    reward_type: string;
    min_points_required: number | null;
    quota: number | null;
    is_placeholder_demo: boolean;
  }>;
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
        'id, code, title, description, reward_type, min_points_required, quota, is_placeholder_demo, is_active',
      )
      .eq('is_active', true)
      .order('min_points_required', { ascending: true }),
    supabase
      .from('reward_awards')
      .select('reward_id, status, awarded_at, notes')
      .eq('user_id', userId),
  ]);

  if (rewardRes.error) {
    return { rewards: [], awards: [], error: rewardRes.error.message };
  }

  return {
    rewards: rewardRes.data ?? [],
    awards: awardRes.data ?? [],
    error: awardRes.error?.message ?? null,
  };
}
