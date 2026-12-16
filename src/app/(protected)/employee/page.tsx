import { Award, CheckCircle2, Clock3, Gift, RotateCcw, Trophy } from 'lucide-react';
import Link from 'next/link';

import { ActivityTimeline, type TimelineEntry } from '@/components/arena/activity-timeline';
import { CompetitionCategoryGrid } from '@/components/arena/category-cards';
import { FeaturedCampaignHero } from '@/components/arena/featured-campaign-hero';
import {
  LeaderboardRowItem,
  type LeaderboardDisplayRow,
} from '@/components/arena/leaderboard-preview';
import { RewardRecognitionCard } from '@/components/arena/reward-recognition-card';
import { FirstUseGuide } from '@/components/help/first-use-guide';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { SectionHeader } from '@/components/ui/section-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  buildCategoryShowcase,
  isUserEligibleForCampaign,
  resolveCampaignRewardSummary,
} from '@/features/campaigns/contracts';
import {
  getCompetitionCatalog,
  getEmployeeSubmissions,
  getEmployeeVerifiedBalance,
  getLeaderboardData,
} from '@/features/employee/server';
import {
  canManageCommandCenter,
  canViewCommandCenter,
  getUniqueRoleCodes,
  isManagementOnlyUser,
} from '@/lib/auth/rbac';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';
import { formatPoints } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function formatSubmissionMetricText(
  submission: {
    status: string;
    claimed_points: number;
    awarded_points: number;
    occurred_at: string;
  },
  locale: 'id-ID' | 'en-US',
): { subtitle: string; valueLabel: string; valueSublabel: string } {
  const dateText = formatJakartaDateOnly(submission.occurred_at, locale);
  if (submission.status === 'approved') {
    return {
      subtitle: `${dateText} · Pencapaian terverifikasi`,
      valueLabel: `+${formatPoints(submission.awarded_points)} poin`,
      valueSublabel: 'Diperoleh',
    };
  }
  if (submission.status === 'rejected' || submission.status === 'withdrawn') {
    return {
      subtitle: `${dateText} · Tidak menghasilkan poin`,
      valueLabel: '0 poin',
      valueSublabel: submission.status === 'rejected' ? 'Ditolak' : 'Dibatalkan',
    };
  }
  if (submission.status === 'revision_requested') {
    return {
      subtitle: `${dateText} · Perlu diperbaiki sesuai catatan Reviewer`,
      valueLabel: `Est. ${formatPoints(submission.claimed_points)}`,
      valueSublabel: 'Perlu revisi',
    };
  }
  return {
    subtitle: `${dateText} · Menunggu verifikasi Reviewer`,
    valueLabel: `Est. ${formatPoints(submission.claimed_points)}`,
    valueSublabel: 'Menunggu',
  };
}

export default async function EmployeeWorkspacePage() {
  const user = await requireWorkspaceAccess('/employee');
  const [catalog, submissionResult, balanceResult] = await Promise.all([
    getCompetitionCatalog(user.id),
    getEmployeeSubmissions(user.id),
    getEmployeeVerifiedBalance(user.id),
  ]);

  const activeRunning = catalog.campaigns.filter(
    (campaign) =>
      campaign.status === 'active' && new Date(campaign.starts_at).getTime() <= catalog.serverNowMs,
  );
  const activeCampaigns = catalog.campaigns.filter((campaign) => campaign.status === 'active');
  const currentCampaign = activeRunning[0] ?? activeCampaigns[0] ?? catalog.campaigns[0];

  const leaderboardResult = await getLeaderboardData({
    campaignId: currentCampaign?.id,
    campaignStatus: currentCampaign?.status,
  });

  const verifiedPoints = currentCampaign
    ? (balanceResult.byCampaign[currentCampaign.id] ?? 0)
    : balanceResult.totalPoints;
  const inReviewCount = submissionResult.data.filter((item) =>
    ['submitted', 'under_review'].includes(item.status),
  ).length;
  const revisionCount = submissionResult.data.filter(
    (item) => item.status === 'revision_requested',
  ).length;
  const approvedCount = submissionResult.data.filter((item) => item.status === 'approved').length;

  const isEligibleForCurrent = Boolean(
    currentCampaign &&
    isUserEligibleForCampaign({
      campaign: currentCampaign,
      userRegionId: user.regionId,
      enrolledCampaignIds: catalog.enrolledCampaignIds,
      excludedCampaignIds: catalog.excludedCampaignIds,
    }),
  );

  const personalRank = leaderboardResult.entries.find(
    (row) => row.is_current_user || row.employee_code === user.employeeCode,
  );
  const rewardSummary = resolveCampaignRewardSummary(
    catalog.rewards,
    currentCampaign?.id,
    verifiedPoints,
  );
  const activeRewardTarget = rewardSummary.targetPoints > 0 ? rewardSummary.targetPoints : null;
  const rewardPct =
    rewardSummary.targetPoints > 0
      ? Math.round((verifiedPoints / Math.max(1, rewardSummary.targetPoints)) * 100)
      : 0;

  const dataError =
    catalog.error ?? submissionResult.error ?? balanceResult.error ?? leaderboardResult.error;

  const categoryCards = buildCategoryShowcase({
    categories: catalog.categories,
    activities: catalog.activities,
    campaignId: currentCampaign?.id,
  });

  const timelineItems: TimelineEntry[] = submissionResult.data.slice(0, 5).map((submission) => {
    const formatted = formatSubmissionMetricText(submission, user.preferredLocale);
    return {
      id: submission.id,
      title: submission.title,
      subtitle: formatted.subtitle,
      status: submission.status,
      valueLabel: formatted.valueLabel,
      valueSublabel: formatted.valueSublabel,
      href: `/employee/submissions/${submission.id}`,
    };
  });

  const rankCounts = new Map<number, number>();
  for (const entry of leaderboardResult.entries) {
    rankCounts.set(entry.rank_position, (rankCounts.get(entry.rank_position) ?? 0) + 1);
  }

  const previewRows: LeaderboardDisplayRow[] = leaderboardResult.entries
    .filter((row) => row.total_points > 0)
    .slice(0, 5)
    .map((row) => ({
      userId: row.user_id,
      rank: row.rank_position,
      fullName: row.full_name,
      employeeCode: row.employee_code,
      regionName: row.region_name,
      points: row.total_points,
      approvedCount: row.approved_submission_count,
      isCurrentUser: row.is_current_user || row.employee_code === user.employeeCode,
      isTied: (rankCounts.get(row.rank_position) ?? 0) > 1,
    }));

  const isPersonalInTopFive =
    personalRank &&
    (personalRank.total_points !== 0 || personalRank.approved_submission_count > 0) &&
    previewRows.some((row) => row.userId === personalRank.user_id);

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Beranda Peserta"
        title={`Selamat datang, ${user.fullName}`}
        description={`${user.regionName ?? 'Wilayah Area 3'}${user.teamName ? ` · ${user.teamName}` : ''}`}
      />

      {dataError ? (
        <StateBanner tone="error" title="Sebagian data gagal dimuat" description={dataError} />
      ) : null}

      <FirstUseGuide
        userId={user.id}
        hasCommandCenter={canViewCommandCenter(user)}
        hasGamification
        hasEmployeeRole
        canReview={getUniqueRoleCodes(user).some((r) => r === 'REVIEWER' || r === 'ADMIN')}
        canManageAdmin={canManageCommandCenter(user)}
        isManagementOnly={isManagementOnlyUser(user)}
      />

      {/* Reserved exclusively for actionable revision alerts */}
      {revisionCount > 0 ? (
        <StateBanner
          tone="warning"
          title={`${revisionCount} pengajuan perlu perbaikan`}
          description="Reviewer meminta penyesuaian sebelum pengajuan dapat dinilai ulang."
          action={
            <Link
              href="/employee/submissions?status=action_required"
              className={buttonVariants({ variant: 'default', size: 'sm' })}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Perbaiki Sekarang</span>
            </Link>
          }
        />
      ) : null}

      {/* 1. Compact Asymmetric Featured Competition Hero */}
      {currentCampaign ? (
        <FeaturedCampaignHero
          campaignId={currentCampaign.id}
          title={currentCampaign.title}
          description={currentCampaign.description}
          periodLabel={`${formatJakartaDateOnly(currentCampaign.starts_at, user.preferredLocale)} – ${formatJakartaDateOnly(currentCampaign.ends_at, user.preferredLocale)}`}
          deadlineLabel={formatJakartaDateTime(
            currentCampaign.submission_deadline_at,
            user.preferredLocale,
          )}
          isDemo={currentCampaign.is_placeholder_demo}
          verifiedPoints={verifiedPoints}
          targetPoints={activeRewardTarget}
          targetLabel={
            rewardSummary.nextReward
              ? `Target Reward Berikutnya: ${rewardSummary.nextReward.title}`
              : rewardSummary.targetReward
                ? `Target Reward: ${rewardSummary.targetReward.title}`
                : 'Kualifikasi Kompetisi Aktif'
          }
          categories={categoryCards.map((cat) => cat.name)}
        />
      ) : (
        <EmptyState
          icon={Award}
          illustration="empty-competitions"
          title="Belum ada kompetisi berjalan"
          description="Kompetisi aktif akan muncul otomatis di sini setelah dibuka oleh administrator."
        />
      )}

      {/* 2. Non-Redundant Focused Metrics Below Hero */}
      <section
        aria-label="Ringkasan status pribadi"
        className="grid grid-cols-1 gap-3.5 min-[360px]:grid-cols-2 lg:grid-cols-4"
      >
        <MetricCard
          label="Peringkat Saat Ini"
          value={
            personalRank &&
            (personalRank.total_points !== 0 || personalRank.approved_submission_count > 0)
              ? `#${personalRank.rank_position}${(rankCounts.get(personalRank.rank_position) ?? 0) > 1 ? ' (Seri)' : ''}`
              : isEligibleForCurrent
                ? 'Belum Berpoin'
                : '—'
          }
          detail={
            personalRank &&
            (personalRank.total_points !== 0 || personalRank.approved_submission_count > 0)
              ? `${currentCampaign?.title ?? 'Kompetisi aktif'}`
              : isEligibleForCurrent
                ? 'Terdaftar di program · siap mengajukan'
                : 'Belum terdaftar pada peringkat'
          }
          icon={Trophy}
          accent="navy"
          href={
            currentCampaign
              ? `/employee/leaderboard?campaign=${currentCampaign.id}`
              : '/employee/leaderboard'
          }
        />
        <MetricCard
          label="Menunggu Verifikasi"
          value={String(inReviewCount)}
          detail={
            revisionCount > 0
              ? `${revisionCount} perlu revisi · lihat antrean`
              : 'Sedang ditinjau Reviewer'
          }
          icon={Clock3}
          accent={revisionCount > 0 ? 'gold' : 'neutral'}
          href="/employee/submissions?status=in_progress"
        />
        <MetricCard
          label="Pencapaian Disetujui"
          value={String(approvedCount)}
          detail="Klaim terverifikasi resmi"
          icon={CheckCircle2}
          accent="success"
          href="/employee/submissions?status=completed"
        />
        <MetricCard
          label="Target Reward"
          value={
            rewardSummary.targetPoints > 0
              ? `${rewardPct}%`
              : `${rewardSummary.scopedRewards.length} Program`
          }
          detail={
            rewardSummary.pointsNeeded > 0
              ? `${formatPoints(rewardSummary.pointsNeeded)} poin lagi ke target`
              : rewardSummary.targetMet
                ? 'Syarat poin tercapai · tunggu evaluasi'
                : `${rewardSummary.scopedRewards.length} program reward tersedia`
          }
          icon={Gift}
          accent="gold"
          href="/employee/rewards"
        />
      </section>

      {/* 3. Competition Category Entry Points */}
      {categoryCards.length > 0 ? (
        <section aria-label="Kategori kompetisi" className="space-y-3.5">
          <SectionHeader
            title="Pilih Kategori Pencapaian"
            description="Langsung ajukan pencapaian pada salah satu kategori kompetisi yang tersedia."
            action={
              <Link
                href="/employee/campaigns"
                className="inline-flex min-h-10 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
              >
                Lihat seluruh kompetisi
              </Link>
            }
          />
          <CompetitionCategoryGrid
            categories={categoryCards}
            campaignId={currentCampaign?.id}
            eligible={!currentCampaign || isEligibleForCurrent}
          />
        </section>
      ) : null}

      {/* 4. Asymmetric Arena Below */}
      <div className="grid gap-7 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.9fr)] xl:items-start">
        <section aria-label="Aktivitas terbaru" className="min-w-0 space-y-3.5">
          <SectionHeader
            title="Aktivitas Saya Terbaru"
            description="Pantau estimasi, hasil tinjauan, dan poin yang telah disetujui."
            action={
              <Link
                href="/employee/submissions"
                className="inline-flex min-h-10 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
              >
                Kelola semua aktivitas
              </Link>
            }
          />

          {timelineItems.length > 0 ? (
            <Card>
              <CardContent className="pt-2 pb-2">
                <ActivityTimeline items={timelineItems} />
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={Award}
              illustration="empty-filter"
              title="Belum ada pengajuan pencapaian"
              description="Ajukan pencapaian pertama Anda pada salah satu kategori di atas."
              action={
                <Link href="/employee/submissions/new" className={buttonVariants()}>
                  Ajukan Pencapaian
                </Link>
              }
            />
          )}
        </section>

        <aside className="grid gap-6 md:grid-cols-2 xl:grid-cols-1">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle>Klasemen Ringkas</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {currentCampaign?.title ?? 'Kompetisi Aktif'}
                </p>
              </div>
              <Link
                href={
                  currentCampaign
                    ? `/employee/leaderboard?campaign=${currentCampaign.id}`
                    : '/employee/leaderboard'
                }
                className="inline-flex min-h-10 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
              >
                Lihat klasemen
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {previewRows.length > 0 ? (
                <>
                  <div className="space-y-1">
                    {previewRows.map((row) => (
                      <LeaderboardRowItem key={row.userId} row={row} />
                    ))}
                  </div>
                  {personalRank &&
                  (personalRank.total_points !== 0 || personalRank.approved_submission_count > 0) &&
                  !isPersonalInTopFive ? (
                    <div className="border-t border-border/80 pt-2">
                      <LeaderboardRowItem
                        row={{
                          userId: personalRank.user_id,
                          rank: personalRank.rank_position,
                          fullName: personalRank.full_name,
                          employeeCode: personalRank.employee_code,
                          regionName: personalRank.region_name,
                          points: personalRank.total_points,
                          isCurrentUser: true,
                          isTied: (rankCounts.get(personalRank.rank_position) ?? 0) > 1,
                        }}
                      />
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="py-5 text-center text-sm text-muted-foreground">
                  Klasemen diperbarui setelah ada pengajuan yang disetujui.
                </div>
              )}
            </CardContent>
          </Card>

          <RewardRecognitionCard
            awardsCount={catalog.awards.filter((award) => award.status !== 'revoked').length}
            availableRewardsCount={rewardSummary.scopedRewards.length}
            nextRewardTitle={rewardSummary.nextReward?.title}
            pointsNeeded={rewardSummary.pointsNeeded}
            targetMet={rewardSummary.targetMet}
          />
        </aside>
      </div>
    </ContentContainer>
  );
}
