import { Award, Bell, CheckCircle2, Clock3, Gift, Plus, RotateCcw, Trophy } from 'lucide-react';
import Link from 'next/link';

import { ActivityTimeline, type TimelineEntry } from '@/components/arena/activity-timeline';
import {
  type CategoryShowcaseItem,
  CompetitionCategoryGrid,
} from '@/components/arena/category-cards';
import { FeaturedCampaignHero } from '@/components/arena/featured-campaign-hero';
import {
  LeaderboardRowItem,
  type LeaderboardDisplayRow,
} from '@/components/arena/leaderboard-preview';
import { RewardRecognitionCard } from '@/components/arena/reward-recognition-card';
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
  getCompetitionCatalog,
  getEmployeeNotifications,
  getEmployeeSubmissions,
  getEmployeeVerifiedBalance,
  getLeaderboardData,
} from '@/features/employee/server';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

function formatSubmissionMetricText(submission: {
  status: string;
  claimed_points: number;
  awarded_points: number;
  occurred_at: string;
}): { subtitle: string; valueLabel: string; valueSublabel: string } {
  const dateText = formatJakartaDateOnly(submission.occurred_at);
  if (submission.status === 'approved') {
    return {
      subtitle: `${dateText} · Pencapaian terverifikasi`,
      valueLabel: `+${submission.awarded_points} poin`,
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
      valueLabel: `Est. ${submission.claimed_points}`,
      valueSublabel: 'Perlu revisi',
    };
  }
  return {
    subtitle: `${dateText} · Menunggu verifikasi Reviewer`,
    valueLabel: `Est. ${submission.claimed_points}`,
    valueSublabel: 'Menunggu',
  };
}

export default async function EmployeeWorkspacePage() {
  const user = await requireWorkspaceAccess('/employee');
  const [catalog, submissionResult, balanceResult, notifResult] = await Promise.all([
    getCompetitionCatalog(user.id),
    getEmployeeSubmissions(user.id),
    getEmployeeVerifiedBalance(user.id),
    getEmployeeNotifications(user.id),
  ]);

  const activeCampaigns = catalog.campaigns.filter((campaign) => campaign.status === 'active');
  const currentCampaign = activeCampaigns[0] ?? catalog.campaigns[0];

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
  const unreadNotifs = notifResult.data.filter((item) => !item.is_read).length;

  const isEligibleForCurrent = Boolean(
    currentCampaign &&
    (currentCampaign.eligibility_mode === 'open_all' ||
      catalog.enrolledCampaignIds.includes(currentCampaign.id)),
  );

  const personalRank = leaderboardResult.entries.find(
    (row) => row.is_current_user || row.employee_code === user.employeeCode,
  );
  const nextReward = catalog.rewards.find(
    (reward) => (reward.min_points_required ?? 0) > verifiedPoints,
  );
  const activeRewardTarget =
    nextReward?.min_points_required ?? catalog.rewards[0]?.min_points_required ?? 100;
  const pointsNeeded = nextReward
    ? Math.max(0, (nextReward.min_points_required ?? 0) - verifiedPoints)
    : 0;

  const dataError =
    catalog.error ?? submissionResult.error ?? balanceResult.error ?? leaderboardResult.error;

  const categoryCards: CategoryShowcaseItem[] = catalog.categories.map((cat) => {
    const matchingActivities = catalog.activities.filter(
      (act) =>
        act.category_id === cat.id && (!currentCampaign || act.campaign_id === currentCampaign.id),
    );
    const rules = matchingActivities
      .map((act) => act.point_rules[0])
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    const minP = rules.length ? Math.min(...rules.map((r) => r.base_points)) : 0;
    const maxP = rules.length ? Math.max(...rules.map((r) => r.max_points)) : 0;
    const pointsRangeLabel =
      rules.length === 0 ? 'Belum diatur' : minP === maxP ? `${minP} poin` : `${minP}–${maxP} poin`;

    return {
      id: cat.id,
      code: cat.code,
      name: cat.name,
      description: cat.description,
      activitiesCount: matchingActivities.length,
      pointsRangeLabel,
      contextNote: cat.description,
      isDemo: rules.some((r) => r.is_placeholder_demo),
    };
  });

  const timelineItems: TimelineEntry[] = submissionResult.data.slice(0, 5).map((submission) => {
    const formatted = formatSubmissionMetricText(submission);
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
    }));

  const isPersonalInTopFive =
    personalRank &&
    personalRank.total_points > 0 &&
    previewRows.some((row) => row.userId === personalRank.user_id);

  return (
    <ContentContainer variant="dashboard" className="space-y-7">
      <PageHeader
        eyebrow="Beranda Peserta"
        title={`Selamat datang, ${user.fullName}`}
        description={`${user.regionName ?? 'Wilayah Area 3'}${user.teamName ? ` · ${user.teamName}` : ''}`}
        status={currentCampaign?.is_placeholder_demo ? 'Mode Demo Sintetis' : undefined}
        statusVariant="gold"
        actions={
          !currentCampaign || isEligibleForCurrent ? (
            <Link href="/employee/submissions/new" className={buttonVariants({ size: 'lg' })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ajukan Pencapaian</span>
            </Link>
          ) : undefined
        }
      />

      {dataError ? (
        <StateBanner tone="error" title="Sebagian data gagal dimuat" description={dataError} />
      ) : null}

      {/* Contextual Action Banners (Revision first, then unread notifications) */}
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
      ) : unreadNotifs > 0 ? (
        <StateBanner
          tone="info"
          title={`${unreadNotifs} pembaruan aktivitas belum dibaca`}
          description="Buka ikon notifikasi di bar atas atau periksa riwayat aktivitas terbaru Anda."
          action={
            <Link
              href="/employee/submissions"
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lihat Aktivitas</span>
            </Link>
          }
        />
      ) : null}

      {/* 1. Primary Hero First (Immediate competition, period, deadline, points, next action) */}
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
            nextReward
              ? `Target Reward Berikutnya: ${nextReward.title}`
              : 'Progres Target Reward Kompetisi'
          }
          categories={categoryCards.map((cat) => cat.name)}
        />
      ) : (
        <EmptyState
          icon={Award}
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
          label="Peringkat Anda"
          value={
            personalRank && personalRank.total_points > 0
              ? `#${personalRank.rank_position}`
              : isEligibleForCurrent
                ? '0 poin'
                : '—'
          }
          detail={
            personalRank && personalRank.total_points > 0
              ? `${currentCampaign?.title ?? 'Kompetisi aktif'}`
              : isEligibleForCurrent
                ? 'Terdaftar eligible · belum ada poin'
                : 'Belum terdaftar pada peringkat'
          }
          icon={Trophy}
          accent="navy"
        />
        <MetricCard
          label="Menunggu Verifikasi"
          value={String(inReviewCount)}
          detail="Sedang ditinjau Reviewer"
          icon={Clock3}
          accent="neutral"
        />
        {revisionCount > 0 ? (
          <MetricCard
            label="Perlu Perbaikan"
            value={String(revisionCount)}
            detail="Menunggu revisi dari Anda"
            icon={RotateCcw}
            accent="gold"
          />
        ) : (
          <MetricCard
            label="Pencapaian Disetujui"
            value={String(approvedCount)}
            detail="Klaim terverifikasi resmi"
            icon={CheckCircle2}
            accent="success"
          />
        )}
        <MetricCard
          label="Progres Reward"
          value={`${Math.min(100, Math.round((verifiedPoints / Math.max(1, activeRewardTarget)) * 100))}%`}
          detail={
            pointsNeeded > 0
              ? `${pointsNeeded} poin lagi menuju target`
              : `${catalog.rewards.length} program reward aktif`
          }
          icon={Gift}
          accent="gold"
        />
      </section>

      {/* 3. Three Category Cards */}
      {categoryCards.length > 0 ? (
        <section aria-label="Kategori kompetisi" className="space-y-3.5">
          <SectionHeader
            title="Pilih Kategori Pencapaian"
            description="Langsung ajukan pencapaian pada salah satu kategori kompetisi yang tersedia."
            action={
              <Link
                href="/employee/campaigns"
                className="text-xs font-medium text-primary hover:underline dark:text-brand-gold"
              >
                Lihat seluruh kompetisi
              </Link>
            }
          />
          <CompetitionCategoryGrid categories={categoryCards} campaignId={currentCampaign?.id} />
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
                className="text-xs font-medium text-primary hover:underline dark:text-brand-gold"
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
                className="text-xs font-medium text-primary hover:underline dark:text-brand-gold"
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
                  {personalRank && personalRank.total_points > 0 && !isPersonalInTopFive ? (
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
                        }}
                      />
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Klasemen diperbarui setelah ada pengajuan yang disetujui.
                </p>
              )}
            </CardContent>
          </Card>

          <RewardRecognitionCard
            awardsCount={catalog.awards.filter((award) => award.status !== 'revoked').length}
            availableRewardsCount={catalog.rewards.length}
            nextRewardTitle={nextReward?.title}
            pointsNeeded={pointsNeeded}
          />
        </aside>
      </div>
    </ContentContainer>
  );
}
