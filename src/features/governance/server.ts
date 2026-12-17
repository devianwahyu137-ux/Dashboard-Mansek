import { getSessionUser } from '@/features/auth/server';
import {
  computeParticipationRate,
  resolveEligibleCampaignPairs,
} from '@/features/reporting/metrics';
import { getUniqueRoleCodes } from '@/lib/auth/rbac';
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
  target_region_id?: string | null;
  is_placeholder_demo: boolean;
}

export async function getAdminCampaigns() {
  const user = await getSessionUser();
  const roleCodes = user ? getUniqueRoleCodes(user) : [];
  if (!user || !roleCodes.includes('ADMIN')) {
    return {
      data: [] as CampaignAdminRow[],
      categories: [],
      activities: [],
      pointRules: [],
      profiles: [],
      enrollments: [],
      error: 'Akses Administrator diperlukan.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const [campaignsRes, categoriesRes, activitiesRes, rulesRes, profilesRes, enrollmentsRes] =
    await Promise.all([
      supabase
        .from('campaigns')
        .select(
          'id, code, title, description, status, starts_at, ends_at, submission_deadline_at, review_deadline_at, eligibility_mode, target_region_id, is_placeholder_demo',
        )
        .order('starts_at', { ascending: false }),
      supabase
        .from('categories')
        .select('id, code, name, description, is_submittable, is_active, display_order')
        .order('display_order'),
      supabase
        .from('activities')
        .select(
          'id, campaign_id, category_id, code, name, description, requires_attachment, max_submissions_per_user, is_active, categories(name, code), campaigns(title, status)',
        )
        .order('created_at', { ascending: false }),
      supabase
        .from('point_rules')
        .select(
          'id, activity_id, version, rule_name, scoring_mode, rule_type, rounding_mode, base_points, max_points, max_claim_quantity, claim_frequency_limit, rule_config, effective_from, effective_to, is_placeholder_demo, is_active',
        )
        .order('version', { ascending: false }),
      supabase
        .from('profiles')
        .select('id, employee_code, full_name, region_id, team_id, status')
        .eq('status', 'active')
        .order('full_name')
        .limit(500),
      supabase
        .from('campaign_participants')
        .select(
          'id, campaign_id, user_id, region_id, eligibility_status, enrolled_at, profiles!campaign_participants_user_id_fkey(full_name, employee_code), regions(name)',
        )
        .order('enrolled_at', { ascending: false })
        .limit(500),
    ]);

  const hasError = Boolean(
    campaignsRes.error ||
    categoriesRes.error ||
    activitiesRes.error ||
    rulesRes.error ||
    profilesRes.error ||
    enrollmentsRes.error,
  );
  return {
    data: (campaignsRes.data ?? []) as CampaignAdminRow[],
    categories: categoriesRes.data ?? [],
    activities: activitiesRes.data ?? [],
    pointRules: rulesRes.data ?? [],
    profiles: profilesRes.data ?? [],
    enrollments: enrollmentsRes.data ?? [],
    error: hasError ? 'Konfigurasi kompetisi belum dapat dimuat lengkap.' : null,
  };
}

export async function getAdminMetrics() {
  const user = await getSessionUser();
  const roleCodes = user ? getUniqueRoleCodes(user) : [];
  if (!user || !roleCodes.includes('ADMIN')) {
    return {
      activeCampaigns: 0,
      activeCampaign: null,
      eligibleParticipants: 0,
      participationRate: 0,
      pendingSubmissions: 0,
      revisionSubmissions: 0,
      approvedSubmissions: 0,
      rejectedSubmissions: 0,
      totalAwardedPoints: 0,
      regionalPoints: [],
      categoryPoints: [],
      recentAudit: [],
      pendingQueuePreview: [],
      activeRewards: 0,
      pendingRewardFulfillments: 0,
      error: 'Akses Administrator diperlukan.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const [
    campaigns,
    submissions,
    ledger,
    participants,
    profilesRes,
    rewards,
    rewardAwards,
    audit,
    regions,
    categories,
    queuePreviewRes,
  ] = await Promise.all([
    supabase
      .from('campaigns')
      .select(
        'id,title,status,eligibility_mode,target_region_id,starts_at,ends_at,submission_deadline_at,review_deadline_at,is_placeholder_demo',
      )
      .order('starts_at', { ascending: false }),
    supabase
      .from('submissions')
      .select('id,campaign_id,user_id,status')
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase
      .from('point_ledger')
      .select('points_delta,entry_type,region_id,category_id,created_at')
      .order('created_at', { ascending: false })
      .limit(2000),
    supabase
      .from('campaign_participants')
      .select('campaign_id,user_id,region_id,eligibility_status')
      .limit(2000),
    supabase
      .from('profiles')
      .select('id,region_id,status,user_roles!user_roles_user_id_fkey(is_active,roles(code))')
      .eq('status', 'active')
      .limit(2000),
    supabase
      .from('rewards')
      .select('id,is_active', { count: 'exact', head: true })
      .eq('is_active', true),
    supabase
      .from('reward_awards')
      .select('status')
      .in('status', ['pending_fulfillment', 'awarded']),
    supabase
      .from('audit_logs')
      .select(
        'id,action,entity_type,actor_id,created_at,profiles!audit_logs_actor_id_fkey(full_name)',
      )
      .order('created_at', { ascending: false })
      .limit(8),
    supabase.from('regions').select('id,name').eq('is_active', true).order('name'),
    supabase
      .from('categories')
      .select('id,name')
      .eq('is_active', true)
      .eq('is_submittable', true)
      .order('display_order'),
    supabase
      .from('submissions')
      .select(
        'id,title,status,claimed_points,submitted_at,profiles(full_name,employee_code),regions(name),activities(categories(name))',
      )
      .in('status', ['submitted', 'under_review'])
      .order('submitted_at', { ascending: true })
      .limit(5),
  ]);

  const submissionRows = submissions.data ?? [];
  const ledgerRows = ledger.data ?? [];
  const participantRows = participants.data ?? [];
  const allCampaigns = campaigns.data ?? [];

  const employeeProfiles = (profilesRes.data ?? []).map((p) => {
    const rolesArr = Array.isArray(p.user_roles) ? p.user_roles : [];
    const hasEmployeeRole = rolesArr.some((ur) => {
      if (!ur.is_active) return false;
      const roleRel = Array.isArray(ur.roles) ? ur.roles[0] : ur.roles;
      return roleRel?.code === 'EMPLOYEE';
    });
    return {
      id: p.id,
      region_id: p.region_id,
      status: p.status,
      hasEmployeeRole,
    };
  });

  const eligiblePairs = resolveEligibleCampaignPairs({
    campaigns: allCampaigns,
    participants: participantRows,
    employeeProfiles,
  });
  const eligibleUniqueCount = new Set(eligiblePairs.map((pair) => pair.user_id)).size;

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

  return {
    activeCampaigns: allCampaigns.filter((row) => row.status === 'active').length,
    activeCampaign: allCampaigns.find((row) => row.status === 'active') ?? allCampaigns[0] ?? null,
    eligibleParticipants: eligibleUniqueCount,
    participationRate: computeParticipationRate(eligiblePairs, submissionRows),
    pendingSubmissions:
      (submissionsByStatus.submitted ?? 0) + (submissionsByStatus.under_review ?? 0),
    revisionSubmissions: submissionsByStatus.revision_requested ?? 0,
    approvedSubmissions: submissionsByStatus.approved ?? 0,
    rejectedSubmissions: submissionsByStatus.rejected ?? 0,
    totalAwardedPoints: ledgerRows.reduce((sum, row) => sum + row.points_delta, 0),
    regionalPoints,
    categoryPoints,
    recentAudit: audit.data ?? [],
    pendingQueuePreview: queuePreviewRes.data ?? [],
    activeRewards: rewards.count ?? 0,
    pendingRewardFulfillments: (rewardAwards.data ?? []).length,
    error:
      campaigns.error ||
      submissions.error ||
      ledger.error ||
      participants.error ||
      profilesRes.error ||
      rewards.error ||
      rewardAwards.error ||
      audit.error ||
      regions.error ||
      categories.error ||
      queuePreviewRes.error
        ? 'Ringkasan admin belum dapat dimuat lengkap.'
        : null,
  };
}

export interface ReviewerQueueOptions {
  regionId?: string;
  categoryId?: string;
  campaignId?: string;
  statusGroup?: 'pending' | 'revision' | 'completed' | 'all';
  q?: string;
  page?: number;
  pageSize?: number;
}

export async function getReviewerQueue(arg1?: string | ReviewerQueueOptions, arg2?: string) {
  const user = await getSessionUser();
  const roleCodes = user ? getUniqueRoleCodes(user) : [];
  if (!user || (!roleCodes.includes('REVIEWER') && !roleCodes.includes('ADMIN'))) {
    return {
      data: [],
      campaigns: [],
      regions: [],
      categories: [],
      counts: { pending: 0, revision: 0, completed: 0, total: 0 },
      page: 1,
      totalPages: 1,
      error: 'Akses Reviewer atau Administrator diperlukan.',
    };
  }

  const opts: ReviewerQueueOptions =
    typeof arg1 === 'object' && arg1 !== null ? arg1 : { regionId: arg1, categoryId: arg2 };

  const statusGroup = opts.statusGroup ?? 'pending';
  const pageSize = opts.pageSize ?? 20;
  const page = Math.max(1, opts.page ?? 1);
  const searchQuery = opts.q?.trim().toLowerCase() ?? '';

  const supabase = await createSupabaseServerClient();

  const statusFilter: readonly string[] =
    statusGroup === 'revision'
      ? ['revision_requested']
      : statusGroup === 'completed'
        ? ['approved', 'rejected']
        : statusGroup === 'all'
          ? ['submitted', 'under_review', 'revision_requested', 'approved', 'rejected']
          : ['submitted', 'under_review'];

  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const safeRegionId = opts.regionId && uuidRe.test(opts.regionId) ? opts.regionId : undefined;
  const safeCampaignId =
    opts.campaignId && uuidRe.test(opts.campaignId) ? opts.campaignId : undefined;
  const safeCategoryId =
    opts.categoryId && uuidRe.test(opts.categoryId) ? opts.categoryId : undefined;

  let query = supabase
    .from('submissions')
    .select(
      `id,campaign_id,activity_id,user_id,region_id,team_id,title,description,occurred_at,declared_metric_value,claimed_points,awarded_points,status,submitted_at,reviewed_at,created_at,profiles(full_name,employee_code),${safeCategoryId ? 'activities!inner(name,category_id,categories(name))' : 'activities(name,category_id,categories(name))'},campaigns(title),regions(name)`,
    )
    .in('status', [...statusFilter])
    .neq('user_id', user.id)
    .order('submitted_at', { ascending: statusGroup === 'pending', nullsFirst: false })
    .limit(500);

  if (safeRegionId) query = query.eq('region_id', safeRegionId);
  if (safeCampaignId) query = query.eq('campaign_id', safeCampaignId);
  if (safeCategoryId) query = query.eq('activities.category_id', safeCategoryId);

  const [queueRes, countsRes, campaignsRes, regionsRes, categoriesRes] = await Promise.all([
    query,
    supabase
      .from('submissions')
      .select('id,user_id,region_id,team_id,status')
      .in('status', ['submitted', 'under_review', 'revision_requested', 'approved', 'rejected'])
      .neq('user_id', user.id)
      .limit(1000),
    supabase
      .from('campaigns')
      .select('id,title,status')
      .in('status', ['active', 'closed', 'finalized'])
      .order('starts_at', { ascending: false }),
    supabase.from('regions').select('id,name').eq('is_active', true).order('name'),
    supabase
      .from('categories')
      .select('id,name')
      .eq('is_active', true)
      .eq('is_submittable', true)
      .order('display_order'),
  ]);

  const isAdmin = roleCodes.includes('ADMIN');
  const reviewerScopes = user.roles.filter((r) => r.roleCode === 'REVIEWER');
  const effectiveRegionIds = reviewerScopes
    .map((s) => s.regionId ?? user.regionId)
    .filter((id): id is string => Boolean(id));
  const allowedRegionIds = !isAdmin ? Array.from(new Set(effectiveRegionIds)) : null;

  const isReviewableRow = (
    rowUserId: string,
    rowRegionId: string | null,
    rowTeamId: string | null,
  ): boolean => {
    if (rowUserId === user.id) return false;
    if (isAdmin) return true;
    return reviewerScopes.some((scope) => {
      const effectiveRegionId = scope.regionId ?? user.regionId;
      return (
        Boolean(effectiveRegionId && effectiveRegionId === rowRegionId) &&
        (scope.teamId === null || scope.teamId === rowTeamId)
      );
    });
  };

  const rawRows = (queueRes.data ?? []).filter((row) =>
    isReviewableRow(row.user_id, row.region_id, row.team_id),
  );
  const scopedCountRows = (countsRes.data ?? []).filter((row) =>
    isReviewableRow(row.user_id, row.region_id, row.team_id),
  );
  const filteredRows = searchQuery
    ? rawRows.filter((row) => {
        const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        return (
          row.title.toLowerCase().includes(searchQuery) ||
          (prof?.full_name ?? '').toLowerCase().includes(searchQuery) ||
          (prof?.employee_code ?? '').toLowerCase().includes(searchQuery)
        );
      })
    : rawRows;

  const scopedRegions = allowedRegionIds
    ? (regionsRes.data ?? []).filter((reg) => allowedRegionIds.includes(reg.id))
    : (regionsRes.data ?? []);

  const counts = {
    pending: scopedCountRows.filter((r) => r.status === 'submitted' || r.status === 'under_review')
      .length,
    revision: scopedCountRows.filter((r) => r.status === 'revision_requested').length,
    completed: scopedCountRows.filter((r) => r.status === 'approved' || r.status === 'rejected')
      .length,
    total: filteredRows.length,
  };

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  return {
    data: pagedRows,
    campaigns: campaignsRes.data ?? [],
    regions: scopedRegions,
    categories: categoriesRes.data ?? [],
    counts,
    page: safePage,
    totalPages,
    error:
      queueRes.error ||
      countsRes.error ||
      campaignsRes.error ||
      regionsRes.error ||
      categoriesRes.error
        ? 'Antrean pengajuan belum dapat dimuat.'
        : null,
  };
}

export async function getSubmissionReviewDetail(id: string) {
  const user = await getSessionUser();
  const roleCodes = user ? getUniqueRoleCodes(user) : [];
  if (!user || (!roleCodes.includes('REVIEWER') && !roleCodes.includes('ADMIN'))) {
    return { data: null, error: 'Akses Reviewer atau Administrator diperlukan.' };
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { data: null, error: null };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('submissions')
    .select(
      'id,campaign_id,activity_id,point_rule_id,user_id,region_id,team_id,title,description,occurred_at,declared_metric_value,claimed_points,awarded_points,status,submitted_at,reviewed_at,created_at,profiles(full_name,employee_code,job_title),activities(name,description,requires_attachment,categories(name,code),point_rules(id,rule_name,base_points,max_points,scoring_mode,rule_type,rule_config,rounding_mode,max_claim_quantity,is_placeholder_demo)),campaigns(id,title,status,submission_deadline_at,review_deadline_at,is_placeholder_demo),regions(name),teams(name),submission_reviews(decision,points_decided,notes,created_at,reviewer_id),submission_attachments(id,storage_bucket,storage_path,original_filename,mime_type,file_size_bytes,created_at)',
    )
    .eq('id', id)
    .maybeSingle();

  if (data && data.user_id === user.id) {
    return {
      data: null,
      error:
        'Konflik Kepentingan Diblokir — Anda tidak dapat memeriksa pengajuan milik Anda sendiri.',
      serverNowMs: Date.now(),
    };
  }

  if (data && !roleCodes.includes('ADMIN')) {
    const reviewerScopes = user.roles.filter((r) => r.roleCode === 'REVIEWER');
    const inReviewerScope = reviewerScopes.some((scope) => {
      const effectiveRegionId = scope.regionId ?? user.regionId;
      return (
        Boolean(effectiveRegionId && effectiveRegionId === data.region_id) &&
        (scope.teamId === null || scope.teamId === data.team_id)
      );
    });
    if (!inReviewerScope) {
      return { data: null, error: null, serverNowMs: Date.now() };
    }
  }

  return {
    data,
    error: error ? 'Detail pengajuan belum dapat dimuat.' : null,
    serverNowMs: Date.now(),
  };
}

export interface ParticipantFilterOptions {
  q?: string;
  regionId?: string;
  roleCode?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export async function getParticipantManagementRows(arg?: string | ParticipantFilterOptions) {
  const user = await getSessionUser();
  const roleCodes = user ? getUniqueRoleCodes(user) : [];
  if (!user || !roleCodes.includes('ADMIN')) {
    return {
      data: [],
      allProfiles: [],
      regions: [],
      teams: [],
      roles: [],
      campaigns: [],
      enrollments: [],
      totalCount: 0,
      page: 1,
      totalPages: 1,
      error: 'Akses Administrator diperlukan.',
    };
  }

  const opts: ParticipantFilterOptions = typeof arg === 'object' && arg !== null ? arg : { q: arg };
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const search = opts.q?.trim();

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from('profiles')
    .select(
      'id,employee_code,full_name,email,region_id,team_id,status,job_title,regions(name),teams(name),user_roles!user_roles_user_id_fkey(id,role_id,region_id,team_id,is_active,roles(code,name))',
    )
    .order('full_name')
    .limit(500);

  if (search) {
    const safeSearch = search.replaceAll(/[,()*%\\]/g, ' ').trim();
    if (safeSearch) {
      query = query.or(
        `full_name.ilike.%${safeSearch}%,employee_code.ilike.%${safeSearch}%,email.ilike.%${safeSearch}%`,
      );
    }
  }
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const validStatuses = new Set(['invited', 'active', 'suspended', 'deactivated']);
  if (opts.regionId && uuidRe.test(opts.regionId)) query = query.eq('region_id', opts.regionId);
  if (opts.status && validStatuses.has(opts.status)) query = query.eq('status', opts.status);

  const [
    profilesRes,
    allActiveProfilesRes,
    regionsRes,
    teamsRes,
    rolesRes,
    campaignsRes,
    enrollmentsRes,
  ] = await Promise.all([
    query,
    supabase
      .from('profiles')
      .select('id,employee_code,full_name,region_id,status')
      .eq('status', 'active')
      .order('full_name')
      .limit(500),
    supabase.from('regions').select('id,name').eq('is_active', true).order('name'),
    supabase.from('teams').select('id,region_id,name').eq('is_active', true).order('name'),
    supabase.from('roles').select('id,code,name').order('code'),
    supabase
      .from('campaigns')
      .select('id,title,status,eligibility_mode')
      .in('status', ['draft', 'active', 'paused', 'closed'])
      .order('starts_at', { ascending: false }),
    supabase
      .from('campaign_participants')
      .select('id,campaign_id,user_id,eligibility_status,campaigns(title)')
      .limit(500),
  ]);

  let filtered = profilesRes.data ?? [];
  if (opts.roleCode) {
    filtered = filtered.filter((profile) =>
      (profile.user_roles ?? []).some((ur) => {
        if (!ur.is_active) return false;
        const rel = Array.isArray(ur.roles) ? ur.roles[0] : ur.roles;
        return rel?.code === opts.roleCode;
      }),
    );
  }

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedData = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return {
    data: pagedData,
    allProfiles: allActiveProfilesRes.data ?? [],
    regions: regionsRes.data ?? [],
    teams: teamsRes.data ?? [],
    roles: rolesRes.data ?? [],
    campaigns: campaignsRes.data ?? [],
    enrollments: enrollmentsRes.data ?? [],
    totalCount,
    page: safePage,
    totalPages,
    error:
      profilesRes.error ||
      allActiveProfilesRes.error ||
      regionsRes.error ||
      teamsRes.error ||
      rolesRes.error ||
      campaignsRes.error ||
      enrollmentsRes.error
        ? 'Daftar peserta belum dapat dimuat.'
        : null,
  };
}

export async function getAdminAuditRows(options?: {
  page?: number;
  ledgerPage?: number;
  auditPage?: number;
  entryType?: string;
}) {
  const user = await getSessionUser();
  const roleCodes = user ? getUniqueRoleCodes(user) : [];
  if (!user || !roleCodes.includes('ADMIN')) {
    return {
      audit: [],
      ledger: [],
      campaigns: [],
      profiles: [],
      categories: [],
      page: 1,
      ledgerPage: 1,
      auditPage: 1,
      totalAuditPages: 1,
      totalLedgerPages: 1,
      error: 'Akses Administrator diperlukan.',
    };
  }

  const pageSize = 25;
  const fallbackPage = Math.max(1, options?.page ?? 1);
  const requestedLedgerPage = Math.max(1, options?.ledgerPage ?? fallbackPage);
  const requestedAuditPage = Math.max(1, options?.auditPage ?? fallbackPage);
  const supabase = await createSupabaseServerClient();

  let ledgerQuery = supabase
    .from('point_ledger')
    .select(
      'id,user_id,campaign_id,region_id,category_id,entry_type,points_delta,reason,reverses_entry_id,idempotency_key,created_by,created_at,profiles!point_ledger_user_id_fkey(full_name,employee_code),campaigns(title,status),categories(name)',
    )
    .order('created_at', { ascending: false })
    .limit(500);

  if (options?.entryType) ledgerQuery = ledgerQuery.eq('entry_type', options.entryType);

  const [audit, ledger, campaigns, profiles, categories] = await Promise.all([
    supabase
      .from('audit_logs')
      .select(
        'id,actor_id,actor_role,action,entity_type,entity_id,region_id,metadata,created_at,profiles!audit_logs_actor_id_fkey(full_name,employee_code)',
      )
      .order('created_at', { ascending: false })
      .limit(500),
    ledgerQuery,
    supabase.from('campaigns').select('id,title,status').order('starts_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id,full_name,employee_code,region_id')
      .eq('status', 'active')
      .order('full_name')
      .limit(500),
    supabase
      .from('categories')
      .select('id,name')
      .eq('is_active', true)
      .eq('is_submittable', true)
      .order('display_order'),
  ]);

  const allAudit = audit.data ?? [];
  const allLedger = ledger.data ?? [];
  const totalAuditPages = Math.max(1, Math.ceil(allAudit.length / pageSize));
  const totalLedgerPages = Math.max(1, Math.ceil(allLedger.length / pageSize));
  const auditPage = Math.min(requestedAuditPage, totalAuditPages);
  const ledgerPage = Math.min(requestedLedgerPage, totalLedgerPages);

  return {
    audit: allAudit.slice((auditPage - 1) * pageSize, auditPage * pageSize),
    allAuditCount: allAudit.length,
    ledger: allLedger.slice((ledgerPage - 1) * pageSize, ledgerPage * pageSize),
    reversiblePool: allLedger,
    allLedgerCount: allLedger.length,
    campaigns: campaigns.data ?? [],
    profiles: profiles.data ?? [],
    categories: categories.data ?? [],
    currentAdminId: user.id,
    page: auditPage,
    ledgerPage,
    auditPage,
    totalAuditPages,
    totalLedgerPages,
    error:
      audit.error || ledger.error || campaigns.error || profiles.error || categories.error
        ? 'Data audit atau catatan poin belum dapat dimuat.'
        : null,
  };
}

export async function getRewardManagementRows() {
  const user = await getSessionUser();
  const roleCodes = user ? getUniqueRoleCodes(user) : [];
  if (!user || !roleCodes.includes('ADMIN')) {
    return {
      rewards: [],
      campaigns: [],
      profiles: [],
      awards: [],
      balances: [],
      snapshots: [],
      error: 'Akses Administrator diperlukan.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const [rewards, campaigns, profiles, awards, balances, snapshots] = await Promise.all([
    supabase
      .from('rewards')
      .select(
        'id,campaign_id,code,title,description,reward_type,min_points_required,max_rank_required,requires_finalized_campaign,quota,is_placeholder_demo,is_active,campaigns(id,title,status)',
      )
      .order('created_at', { ascending: false }),
    supabase.from('campaigns').select('id,title,status').order('starts_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id,employee_code,full_name,region_id,status,regions(name)')
      .eq('status', 'active')
      .order('full_name')
      .limit(500),
    supabase
      .from('reward_awards')
      .select(
        'id,reward_id,campaign_id,user_id,status,awarded_at,notes,rewards(title,code),profiles!reward_awards_user_id_fkey(full_name,employee_code),campaigns(title)',
      )
      .order('awarded_at', { ascending: false })
      .limit(200),
    supabase.from('v_user_point_balances').select('user_id,campaign_id,total_points'),
    supabase
      .from('leaderboard_snapshots')
      .select('campaign_id,user_id,rank_position,total_points,snapshot_key')
      .eq('scope_type', 'master_overall')
      .order('snapshot_at', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  // Keep only the latest snapshot_key per campaign so interim snapshots do not mask latest rank
  const latestKeyByCampaign = new Map<string, string>();
  const latestSnapshots = (snapshots.data ?? []).filter((row) => {
    const key = (row as { snapshot_key?: string }).snapshot_key ?? '';
    const existingKey = latestKeyByCampaign.get(row.campaign_id);
    if (!existingKey) {
      latestKeyByCampaign.set(row.campaign_id, key);
      return true;
    }
    return existingKey === key;
  });

  return {
    rewards: rewards.data ?? [],
    campaigns: campaigns.data ?? [],
    profiles: profiles.data ?? [],
    awards: awards.data ?? [],
    balances: balances.data ?? [],
    snapshots: latestSnapshots,
    error:
      rewards.error ||
      campaigns.error ||
      profiles.error ||
      awards.error ||
      balances.error ||
      snapshots.error
        ? 'Data program reward belum dapat dimuat.'
        : null,
  };
}
