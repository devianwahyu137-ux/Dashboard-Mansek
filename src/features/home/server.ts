import { getCommandCenterOverview } from '@/features/command-center/server';
import {
  getCompetitionCatalog,
  getEmployeeSubmissions,
  getEmployeeVerifiedBalance,
  getLeaderboardData,
} from '@/features/employee/server';
import { getAdminMetrics, getReviewerQueue } from '@/features/governance/server';
import { getReportingData } from '@/features/reporting/server';
import { type AuthorizedUser, getUniqueRoleCodes, resolveModuleAccess } from '@/lib/auth/rbac';
import { unwrapRelation } from '@/lib/utils';

export interface UnifiedHomeSummary {
  access: ReturnType<typeof resolveModuleAccess>;
  roles: ReturnType<typeof getUniqueRoleCodes>;
  commandCenter: {
    executionRatePct: number;
    activeProgramCount: number;
    outstandingCount: number;
    marginPct: number | null;
    marginMet: boolean | null;
    alertsCount: number;
    topAlerts: Array<{ id: string; title: string; outstandingCount: number }>;
    nextAgenda: { title: string; isoDate: string; note: string } | null;
  } | null;
  employee: {
    activeCampaignId: string | null;
    activeCampaignTitle: string | null;
    verifiedPoints: number;
    rankPosition: number | null;
    revisionCount: number;
    pendingCount: number;
    approvedCount: number;
  } | null;
  governance: {
    pendingReviewCount: number;
    revisionReviewCount: number;
    completedReviewCount: number;
    pendingPreview: Array<{
      id: string;
      title: string;
      participantName: string;
      regionName: string;
      categoryName: string | null;
      claimedPoints: number;
      status: string;
      submittedAt: string | null;
    }>;
  } | null;
  admin: {
    activeCampaignTitle: string | null;
    activeCampaignStatus: string | null;
    activeCampaigns: number;
    eligibleParticipants: number;
    participationRate: number;
    totalAwardedPoints: number;
    activeRewards: number;
    pendingRewardFulfillments: number;
    recentAudit: Array<{
      id: string;
      action: string;
      actorName: string | null;
      createdAt: string;
    }>;
  } | null;
  management: {
    participationRate: number;
    approvalRate: number;
    totalAwardedPoints: number;
  } | null;
}

export async function getUnifiedHomeSummary(user: AuthorizedUser): Promise<UnifiedHomeSummary> {
  const access = resolveModuleAccess(user);
  const roles = getUniqueRoleCodes(user);
  const hasEmployee = roles.includes('EMPLOYEE');
  const canReview = roles.includes('REVIEWER') || roles.includes('ADMIN');
  const isAdmin = roles.includes('ADMIN');
  const hasManagement = roles.includes('MANAGEMENT');

  const [ccRes, catalogRes, subRes, balanceRes, queueRes, adminMetricsRes, reportRes] =
    await Promise.all([
      access.hasCommandCenter ? getCommandCenterOverview(user) : Promise.resolve(null),
      hasEmployee ? getCompetitionCatalog(user.id) : Promise.resolve(null),
      hasEmployee ? getEmployeeSubmissions(user.id) : Promise.resolve(null),
      hasEmployee ? getEmployeeVerifiedBalance(user.id) : Promise.resolve(null),
      canReview ? getReviewerQueue({ statusGroup: 'pending', pageSize: 5 }) : Promise.resolve(null),
      isAdmin ? getAdminMetrics() : Promise.resolve(null),
      hasManagement && !isAdmin ? getReportingData({}) : Promise.resolve(null),
    ]);

  let commandCenter: UnifiedHomeSummary['commandCenter'] = null;
  const ccData = ccRes?.data ?? null;
  if (ccData) {
    const marginKpi = ccData.kpis.find((k) => k.code === 'pre_eligible_margin') ?? null;
    const upcoming = ccData.radar.dates
      .filter((d) => d.iso >= ccData.radar.todayIso)
      .flatMap((d) => d.entries);

    commandCenter = {
      executionRatePct: ccData.scorecard.executionRatePct,
      activeProgramCount: ccData.scorecard.trackedItems,
      outstandingCount: ccData.scorecard.outstandingCount,
      marginPct: marginKpi?.areaAchievementPct ?? null,
      marginMet: marginKpi?.isAreaTargetMet ?? null,
      alertsCount: ccData.alerts.length,
      topAlerts: ccData.alerts.slice(0, 3).map((a) => ({
        id: a.programId,
        title: a.title,
        outstandingCount: a.outstandingCount,
      })),
      nextAgenda: upcoming[0]
        ? { title: upcoming[0].title, isoDate: upcoming[0].isoDate, note: upcoming[0].note }
        : null,
    };
  }

  let employee: UnifiedHomeSummary['employee'] = null;
  if (hasEmployee && catalogRes && subRes && balanceRes) {
    const activeRunning = catalogRes.campaigns.filter(
      (c) => c.status === 'active' && new Date(c.starts_at).getTime() <= catalogRes.serverNowMs,
    );
    const currentCamp =
      activeRunning[0] ?? catalogRes.campaigns.find((c) => c.status === 'active') ?? null;
    const leaderboardRes = currentCamp
      ? await getLeaderboardData({ campaignId: currentCamp.id, campaignStatus: currentCamp.status })
      : null;
    const personalRank = leaderboardRes?.entries.find(
      (r) => r.is_current_user || r.employee_code === user.employeeCode,
    );

    employee = {
      activeCampaignId: currentCamp?.id ?? null,
      activeCampaignTitle: currentCamp?.title ?? null,
      verifiedPoints: currentCamp
        ? (balanceRes.byCampaign[currentCamp.id] ?? 0)
        : balanceRes.totalPoints,
      rankPosition:
        personalRank &&
        (personalRank.total_points !== 0 || personalRank.approved_submission_count > 0)
          ? personalRank.rank_position
          : null,
      revisionCount: subRes.data.filter((s) => s.status === 'revision_requested').length,
      pendingCount: subRes.data.filter((s) => ['submitted', 'under_review'].includes(s.status))
        .length,
      approvedCount: subRes.data.filter((s) => s.status === 'approved').length,
    };
  }

  const governance: UnifiedHomeSummary['governance'] =
    canReview && queueRes
      ? {
          pendingReviewCount: queueRes.counts.pending,
          revisionReviewCount: queueRes.counts.revision,
          completedReviewCount: queueRes.counts.completed,
          pendingPreview: queueRes.data.slice(0, 5).map((row) => {
            const prof = unwrapRelation(row.profiles);
            const reg = unwrapRelation(row.regions);
            const act = unwrapRelation(row.activities);
            const cat = act ? unwrapRelation(act.categories) : undefined;
            return {
              id: row.id,
              title: row.title,
              participantName: prof?.full_name ?? 'Peserta',
              regionName: reg?.name ?? 'Wilayah',
              categoryName: cat?.name ?? null,
              claimedPoints: row.claimed_points,
              status: row.status,
              submittedAt: row.submitted_at,
            };
          }),
        }
      : null;

  const admin: UnifiedHomeSummary['admin'] =
    isAdmin && adminMetricsRes
      ? {
          activeCampaignTitle: adminMetricsRes.activeCampaign?.title ?? null,
          activeCampaignStatus: adminMetricsRes.activeCampaign?.status ?? null,
          activeCampaigns: adminMetricsRes.activeCampaigns,
          eligibleParticipants: adminMetricsRes.eligibleParticipants,
          participationRate: adminMetricsRes.participationRate,
          totalAwardedPoints: adminMetricsRes.totalAwardedPoints,
          activeRewards: adminMetricsRes.activeRewards,
          pendingRewardFulfillments: adminMetricsRes.pendingRewardFulfillments,
          recentAudit: adminMetricsRes.recentAudit.slice(0, 4).map((row) => {
            const actor = unwrapRelation(row.profiles);
            return {
              id: row.id,
              action: row.action,
              actorName: actor?.full_name ?? null,
              createdAt: row.created_at,
            };
          }),
        }
      : null;

  const management =
    hasManagement && !isAdmin && reportRes?.data?.metrics
      ? {
          participationRate: reportRes.data.metrics.participationRate,
          approvalRate: reportRes.data.metrics.approvalRate,
          totalAwardedPoints: reportRes.data.metrics.totalAwardedPoints,
        }
      : null;

  return {
    access,
    roles,
    commandCenter,
    employee,
    governance,
    admin,
    management,
  };
}
