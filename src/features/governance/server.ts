import { computeParticipationRate } from '@/features/reporting/metrics';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface CampaignAdminRow {
  id: string;
  code: string;
  title: string;
  description: string;
  status: string;
  starts_at: string;
  ends_at: string;
  submission_deadline_at: string;
  review_deadline_at: string | null;
  eligibility_mode: 'open_all' | 'enrolled_only';
  is_placeholder_demo: boolean;
}

export async function getAdminCampaigns() {
  const supabase = await createSupabaseServerClient();
  const [campaignsRes, categoriesRes, activitiesRes, rulesRes, profilesRes] = await Promise.all([
    supabase
      .from('campaigns')
      .select(
        'id, code, title, description, status, starts_at, ends_at, submission_deadline_at, review_deadline_at, eligibility_mode, is_placeholder_demo',
      )
      .order('starts_at', { ascending: false }),
    supabase
      .from('categories')
      .select('id, code, name, description, is_submittable, is_active, display_order')
      .order('display_order'),
    supabase
      .from('activities')
      .select(
        'id, campaign_id, category_id, code, name, description, requires_attachment, max_submissions_per_user, is_active, categories(name), campaigns(title)',
      )
      .order('created_at', { ascending: false }),
    supabase
      .from('point_rules')
      .select(
        'id, activity_id, version, rule_name, scoring_mode, rule_type, rounding_mode, base_points, max_points, max_claim_quantity, is_placeholder_demo, is_active',
      )
      .order('version', { ascending: false }),
    supabase
      .from('profiles')
      .select('id, employee_code, full_name, region_id, team_id, status')
      .eq('status', 'active')
      .order('full_name'),
  ]);

  return {
    data: (campaignsRes.data ?? []) as CampaignAdminRow[],
    categories: categoriesRes.data ?? [],
    activities: activitiesRes.data ?? [],
    pointRules: rulesRes.data ?? [],
    profiles: profilesRes.data ?? [],
    error:
      campaignsRes.error?.message ??
      categoriesRes.error?.message ??
      activitiesRes.error?.message ??
      rulesRes.error?.message ??
      null,
  };
}

export async function getAdminMetrics() {
  const supabase = await createSupabaseServerClient();
  const [campaigns, submissions, ledger, participants, rewards, audit, regions, categories] =
    await Promise.all([
      supabase.from('campaigns').select('id,status'),
      supabase
        .from('submissions')
        .select('id,campaign_id,user_id,status')
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('point_ledger')
        .select('points_delta,entry_type,region_id,category_id,created_at')
        .order('created_at', { ascending: false })
        .limit(500),
      supabase.from('campaign_participants').select('campaign_id,user_id,eligibility_status'),
      supabase
        .from('rewards')
        .select('id,is_active', { count: 'exact', head: true })
        .eq('is_active', true),
      supabase
        .from('audit_logs')
        .select('id,action,entity_type,actor_id,created_at')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase.from('regions').select('id,name').order('name'),
      supabase.from('categories').select('id,name').order('display_order'),
    ]);

  const submissionRows = submissions.data ?? [];
  const ledgerRows = ledger.data ?? [];
  const participantRows = participants.data ?? [];
  const allCampaigns = campaigns.data ?? [];

  const submissionsByStatus = submissionRows.reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status ?? 'unknown'] ?? 0) + 1;
    return acc;
  }, {});

  const regionalPoints = (regions.data ?? []).map((region) => ({
    name: region.name,
    points: ledgerRows
      .filter((row) => row.region_id === region.id)
      .reduce((sum, row) => sum + row.points_delta, 0),
  }));

  const categoryPoints = (categories.data ?? []).map((category) => ({
    name: category.name,
    points: ledgerRows
      .filter((row) => row.category_id === category.id)
      .reduce((sum, row) => sum + row.points_delta, 0),
  }));

  const eligibleParticipantRows = participantRows.filter(
    (row) => row.eligibility_status === 'eligible',
  );

  return {
    activeCampaigns: allCampaigns.filter((row) => row.status === 'active').length,
    eligibleParticipants: eligibleParticipantRows.length,
    participationRate: computeParticipationRate(eligibleParticipantRows, submissionRows),
    pendingSubmissions:
      (submissionsByStatus.submitted ?? 0) + (submissionsByStatus.under_review ?? 0),
    approvedSubmissions: submissionsByStatus.approved ?? 0,
    rejectedSubmissions: submissionsByStatus.rejected ?? 0,
    totalAwardedPoints: ledgerRows.reduce((sum, row) => sum + row.points_delta, 0),
    regionalPoints,
    categoryPoints,
    recentAudit: audit.data ?? [],
    activeRewards: rewards.count ?? 0,
    error:
      campaigns.error?.message ??
      submissions.error?.message ??
      ledger.error?.message ??
      participants.error?.message ??
      rewards.error?.message ??
      audit.error?.message ??
      null,
  };
}

export async function getReviewerQueue(regionId?: string, categoryId?: string) {
  const supabase = await createSupabaseServerClient();
  const activityJoin = categoryId
    ? 'activities!inner(name,category_id,categories(name))'
    : 'activities(name,category_id,categories(name))';

  let query = supabase
    .from('submissions')
    .select(
      `id,campaign_id,activity_id,user_id,region_id,team_id,title,description,occurred_at,declared_metric_value,claimed_points,awarded_points,status,submitted_at,created_at,profiles(full_name,employee_code),${activityJoin},campaigns(title),regions(name)`,
    )
    .in('status', ['submitted', 'under_review', 'revision_requested'])
    .order('submitted_at', { ascending: true })
    .limit(100);

  if (regionId) query = query.eq('region_id', regionId);
  if (categoryId) query = query.eq('activities.category_id', categoryId);

  const [queueRes, regionsRes, categoriesRes] = await Promise.all([
    query,
    supabase.from('regions').select('id,name').eq('is_active', true).order('name'),
    supabase
      .from('categories')
      .select('id,name')
      .eq('is_active', true)
      .eq('is_submittable', true)
      .order('display_order'),
  ]);

  return {
    data: queueRes.data ?? [],
    regions: regionsRes.data ?? [],
    categories: categoriesRes.data ?? [],
    error: queueRes.error?.message ?? null,
  };
}

export async function getSubmissionReviewDetail(id: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('submissions')
    .select(
      'id,campaign_id,activity_id,point_rule_id,user_id,region_id,team_id,title,description,occurred_at,declared_metric_value,claimed_points,awarded_points,status,submitted_at,reviewed_at,created_at,profiles(full_name,employee_code,job_title),activities(name,description,requires_attachment,categories(name),point_rules(id,rule_name,base_points,max_points,scoring_mode,rule_type,rule_config,rounding_mode,max_claim_quantity,is_placeholder_demo)),campaigns(title,submission_deadline_at,review_deadline_at),regions(name),submission_reviews(decision,points_decided,notes,created_at,reviewer_id),submission_attachments(id,storage_bucket,storage_path,original_filename,mime_type,file_size_bytes,created_at)',
    )
    .eq('id', id)
    .maybeSingle();
  return { data, error: error?.message ?? null };
}

export async function getParticipantManagementRows(search?: string) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from('profiles')
    .select(
      'id,employee_code,full_name,email,region_id,team_id,status,job_title,regions(name),teams(name),user_roles!user_roles_user_id_fkey(id,role_id,region_id,team_id,is_active,roles(code,name))',
    )
    .order('full_name')
    .limit(200);
  if (search) query = query.or(`full_name.ilike.%${search}%,employee_code.ilike.%${search}%`);

  const [profilesRes, regionsRes, teamsRes, rolesRes] = await Promise.all([
    query,
    supabase.from('regions').select('id,name').eq('is_active', true).order('name'),
    supabase.from('teams').select('id,region_id,name').eq('is_active', true).order('name'),
    supabase.from('roles').select('id,code,name').order('code'),
  ]);

  return {
    data: profilesRes.data ?? [],
    regions: regionsRes.data ?? [],
    teams: teamsRes.data ?? [],
    roles: rolesRes.data ?? [],
    error: profilesRes.error?.message ?? null,
  };
}

export async function getAdminAuditRows() {
  const supabase = await createSupabaseServerClient();
  const [audit, ledger, campaigns, profiles, categories] = await Promise.all([
    supabase
      .from('audit_logs')
      .select('id,actor_id,actor_role,action,entity_type,entity_id,region_id,metadata,created_at')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('point_ledger')
      .select(
        'id,user_id,campaign_id,region_id,category_id,entry_type,points_delta,reason,reverses_entry_id,idempotency_key,created_by,created_at,profiles!point_ledger_user_id_fkey(full_name,employee_code),campaigns(title)',
      )
      .order('created_at', { ascending: false })
      .limit(200),
    supabase.from('campaigns').select('id,title,status').order('starts_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id,full_name,employee_code,region_id')
      .eq('status', 'active')
      .order('full_name'),
    supabase.from('categories').select('id,name').eq('is_active', true).order('display_order'),
  ]);
  return {
    audit: audit.data ?? [],
    ledger: ledger.data ?? [],
    campaigns: campaigns.data ?? [],
    profiles: profiles.data ?? [],
    categories: categories.data ?? [],
    error: audit.error?.message ?? ledger.error?.message ?? null,
  };
}

export async function getRewardManagementRows() {
  const supabase = await createSupabaseServerClient();
  const [rewards, campaigns, profiles, awards] = await Promise.all([
    supabase
      .from('rewards')
      .select(
        'id,campaign_id,code,title,description,reward_type,min_points_required,quota,is_placeholder_demo,is_active,campaigns(title)',
      )
      .order('created_at', { ascending: false }),
    supabase.from('campaigns').select('id,title,status').order('starts_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id,employee_code,full_name,region_id,status')
      .eq('status', 'active')
      .order('full_name'),
    supabase
      .from('reward_awards')
      .select(
        'id,reward_id,campaign_id,user_id,status,awarded_at,notes,rewards(title,code),profiles!reward_awards_user_id_fkey(full_name,employee_code),campaigns(title)',
      )
      .order('awarded_at', { ascending: false })
      .limit(100),
  ]);
  return {
    rewards: rewards.data ?? [],
    campaigns: campaigns.data ?? [],
    profiles: profiles.data ?? [],
    awards: awards.data ?? [],
    error:
      rewards.error?.message ??
      campaigns.error?.message ??
      profiles.error?.message ??
      awards.error?.message ??
      null,
  };
}
