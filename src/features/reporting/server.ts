import { z } from 'zod';

import { getSessionUser } from '@/features/auth/server';
import {
  computeParticipationRate,
  resolveEligibleCampaignPairs,
} from '@/features/reporting/metrics';
import { getUniqueRoleCodes } from '@/lib/auth/rbac';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { safeJakartaDateToUtcIso } from '@/lib/time/jakarta';

export interface ReportingFilters {
  campaignId?: string;
  regionId?: string;
  categoryId?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
}

const REPORT_TABLE_PAGE_SIZE = 25;

const filterSchema = z.object({
  campaignId: z.string().uuid().optional(),
  regionId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  status: z
    .enum([
      'draft',
      'submitted',
      'under_review',
      'revision_requested',
      'approved',
      'rejected',
      'withdrawn',
    ])
    .optional(),
  dateFrom: z.string().date().optional(),
  dateTo: z.string().date().optional(),
  page: z.coerce.number().int().min(1).optional(),
});

export interface RegionBreakdownRow {
  id: string;
  name: string;
  eligibleCount: number;
  submittingUsers: number;
  approvedCount: number;
  points: number;
}

export async function getReportingData(rawFilters: ReportingFilters) {
  const sessionUser = await getSessionUser();
  const roleCodes = sessionUser ? getUniqueRoleCodes(sessionUser) : [];
  if (!sessionUser || (!roleCodes.includes('ADMIN') && !roleCodes.includes('MANAGEMENT'))) {
    return { error: 'Akses laporan memerlukan peran Administrator atau Management.', data: null };
  }

  const cleanOpt = (value: string | undefined) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  };
  const parsed = filterSchema.safeParse({
    campaignId: cleanOpt(rawFilters.campaignId),
    regionId: cleanOpt(rawFilters.regionId),
    categoryId: cleanOpt(rawFilters.categoryId),
    status: cleanOpt(rawFilters.status),
    dateFrom: cleanOpt(rawFilters.dateFrom),
    dateTo: cleanOpt(rawFilters.dateTo),
    page: rawFilters.page,
  });
  if (!parsed.success) {
    return { error: 'Filter laporan tidak valid.', data: null };
  }

  const filters = parsed.data;
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    return {
      error: 'Tanggal mulai tidak boleh lebih lambat dari tanggal akhir.',
      data: null,
    };
  }
  const fromUtcIso = filters.dateFrom
    ? safeJakartaDateToUtcIso(filters.dateFrom, '00:00:00')
    : null;
  const toUtcIso = filters.dateTo ? safeJakartaDateToUtcIso(filters.dateTo, '23:59:59.999') : null;
  if ((filters.dateFrom && !fromUtcIso) || (filters.dateTo && !toUtcIso)) {
    return { error: 'Rentang tanggal laporan tidak valid.', data: null };
  }

  const supabase = await createSupabaseServerClient();

  // Build SQL-pushed queries so limits apply AFTER filters rather than truncating recent filtered records
  const activityJoin = filters.categoryId
    ? 'activities!inner(name,category_id,categories(name))'
    : 'activities(name,category_id,categories(name))';

  let submissionQuery = supabase
    .from('submissions')
    .select(
      `id,campaign_id,activity_id,user_id,region_id,title,claimed_points,awarded_points,status,submitted_at,reviewed_at,${activityJoin},campaigns(title),regions(name)`,
    )
    .neq('status', 'draft')
    .order('submitted_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(1000);

  if (filters.campaignId) submissionQuery = submissionQuery.eq('campaign_id', filters.campaignId);
  if (filters.regionId) submissionQuery = submissionQuery.eq('region_id', filters.regionId);
  if (filters.status) submissionQuery = submissionQuery.eq('status', filters.status);
  if (filters.categoryId) {
    submissionQuery = submissionQuery.eq('activities.category_id', filters.categoryId);
  }
  if (fromUtcIso) submissionQuery = submissionQuery.gte('submitted_at', fromUtcIso);
  if (toUtcIso) submissionQuery = submissionQuery.lte('submitted_at', toUtcIso);

  let ledgerQuery = supabase
    .from('point_ledger')
    .select('campaign_id,region_id,category_id,entry_type,points_delta,created_at')
    .order('created_at', { ascending: false })
    .limit(2000);

  if (filters.campaignId) ledgerQuery = ledgerQuery.eq('campaign_id', filters.campaignId);
  if (filters.regionId) ledgerQuery = ledgerQuery.eq('region_id', filters.regionId);
  if (filters.categoryId) ledgerQuery = ledgerQuery.eq('category_id', filters.categoryId);
  if (fromUtcIso) ledgerQuery = ledgerQuery.gte('created_at', fromUtcIso);
  if (toUtcIso) ledgerQuery = ledgerQuery.lte('created_at', toUtcIso);

  let participantQuery = supabase
    .from('campaign_participants')
    .select('campaign_id,user_id,region_id,eligibility_status')
    .limit(2000);
  if (filters.campaignId) participantQuery = participantQuery.eq('campaign_id', filters.campaignId);
  if (filters.regionId) participantQuery = participantQuery.eq('region_id', filters.regionId);

  let rewardQuery = supabase
    .from('reward_awards')
    .select('reward_id,campaign_id,region_id,status,awarded_at')
    .order('awarded_at', { ascending: false })
    .limit(1000);
  if (filters.campaignId) rewardQuery = rewardQuery.eq('campaign_id', filters.campaignId);
  if (filters.regionId) rewardQuery = rewardQuery.eq('region_id', filters.regionId);
  if (fromUtcIso) rewardQuery = rewardQuery.gte('awarded_at', fromUtcIso);
  if (toUtcIso) rewardQuery = rewardQuery.lte('awarded_at', toUtcIso);

  const [
    campaignsRes,
    regionsRes,
    categoriesRes,
    submissionsRes,
    ledgerRes,
    participantsRes,
    rewardsRes,
    profilesRes,
  ] = await Promise.all([
    supabase
      .from('campaigns')
      .select('id,title,status,eligibility_mode,target_region_id,starts_at,ends_at')
      .order('starts_at', { ascending: false }),
    supabase.from('regions').select('id,name').eq('is_active', true).order('name'),
    supabase
      .from('categories')
      .select('id,name')
      .eq('is_active', true)
      .eq('is_submittable', true)
      .order('display_order'),
    submissionQuery,
    ledgerQuery,
    participantQuery,
    rewardQuery,
    supabase
      .from('profiles')
      .select('id,region_id,status,user_roles!user_roles_user_id_fkey(is_active,roles(code))')
      .eq('status', 'active')
      .limit(2000),
  ]);

  const queryError =
    campaignsRes.error?.message ??
    regionsRes.error?.message ??
    categoriesRes.error?.message ??
    submissionsRes.error?.message ??
    ledgerRes.error?.message ??
    participantsRes.error?.message ??
    rewardsRes.error?.message ??
    profilesRes.error?.message;

  if (queryError) {
    return { error: 'Data laporan tidak dapat dimuat saat ini.', data: null };
  }

  const campaignOptions = campaignsRes.data ?? [];
  const regionOptions = regionsRes.data ?? [];
  const categoryOptions = categoriesRes.data ?? [];
  const submissionRows = submissionsRes.data ?? [];
  const ledgerRows = ledgerRes.data ?? [];
  const participantRows = participantsRes.data ?? [];
  const rewardRows = rewardsRes.data ?? [];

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
    campaigns: campaignOptions,
    participants: participantRows,
    employeeProfiles,
    campaignFilterId: filters.campaignId,
    regionFilterId: filters.regionId,
  });

  const eligibleUniqueUsers = new Set(eligiblePairs.map((pair) => pair.user_id)).size;

  const statusCounts = submissionRows.reduce<Record<string, number>>((counts, row) => {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    return counts;
  }, {});

  const totalSubmissions = submissionRows.length;
  const approvedSubmissions = statusCounts.approved ?? 0;
  const rejectedSubmissions = statusCounts.rejected ?? 0;
  const revisionRequestedSubmissions = statusCounts.revision_requested ?? 0;
  const pendingSubmissions = (statusCounts.submitted ?? 0) + (statusCounts.under_review ?? 0);
  const decidedSubmissions = approvedSubmissions + rejectedSubmissions;

  const reviewedDurations = submissionRows
    .filter((row) => row.submitted_at && row.reviewed_at)
    .map((row) => {
      const start = new Date(row.submitted_at as string).getTime();
      const end = new Date(row.reviewed_at as string).getTime();
      return Math.max(0, (end - start) / 3_600_000);
    });

  const averageTurnaroundHours = reviewedDurations.length
    ? Math.round(
        (reviewedDurations.reduce((sum, value) => sum + value, 0) / reviewedDurations.length) * 10,
      ) / 10
    : null;

  const categoryPoints = categoryOptions.map((category) => ({
    id: category.id,
    name: category.name,
    points: ledgerRows
      .filter((row) => row.category_id === category.id)
      .reduce((sum, row) => sum + row.points_delta, 0),
  }));

  const regionalPoints = regionOptions.map((region) => ({
    id: region.id,
    name: region.name,
    points: ledgerRows
      .filter((row) => row.region_id === region.id)
      .reduce((sum, row) => sum + row.points_delta, 0),
  }));

  const regionBreakdown: RegionBreakdownRow[] = regionOptions.map((region) => {
    const eligibleInRegion = new Set(
      eligiblePairs.filter((p) => p.region_id === region.id).map((p) => p.user_id),
    ).size;
    const submittingInRegion = new Set(
      submissionRows
        .filter(
          (row) => row.region_id === region.id && !['draft', 'withdrawn'].includes(row.status),
        )
        .map((row) => row.user_id),
    ).size;
    const approvedInRegion = submissionRows.filter(
      (row) => row.region_id === region.id && row.status === 'approved',
    ).length;
    const pointsInRegion = ledgerRows
      .filter((row) => row.region_id === region.id)
      .reduce((sum, row) => sum + row.points_delta, 0);

    return {
      id: region.id,
      name: region.name,
      eligibleCount: eligibleInRegion,
      submittingUsers: submittingInRegion,
      approvedCount: approvedInRegion,
      points: pointsInRegion,
    };
  });

  const currentPage = filters.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(submissionRows.length / REPORT_TABLE_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedSubmissions = submissionRows.slice(
    (safePage - 1) * REPORT_TABLE_PAGE_SIZE,
    safePage * REPORT_TABLE_PAGE_SIZE,
  );

  return {
    error: null,
    data: {
      filters,
      campaignOptions,
      regionOptions,
      categoryOptions,
      metrics: {
        eligibleParticipants: eligibleUniqueUsers,
        eligibleCampaignMemberships: eligiblePairs.length,
        totalSubmissions,
        approvedSubmissions,
        rejectedSubmissions,
        revisionRequestedSubmissions,
        pendingSubmissions,
        decidedSubmissions,
        approvalRate:
          decidedSubmissions === 0
            ? 0
            : Math.round((approvedSubmissions / decidedSubmissions) * 100),
        participationRate: computeParticipationRate(eligiblePairs, submissionRows),
        averageTurnaroundHours,
        rewardAssignments: rewardRows.filter((row) => row.status !== 'revoked').length,
        rewardedDelivered: rewardRows.filter((row) => row.status === 'fulfilled').length,
        totalAwardedPoints: ledgerRows.reduce((sum, row) => sum + row.points_delta, 0),
      },
      statusCounts,
      categoryPoints,
      regionalPoints,
      regionBreakdown,
      submissions: pagedSubmissions,
      page: safePage,
      totalPages,
      exportSubmissions: submissionRows,
    },
  };
}
