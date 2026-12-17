import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Gift,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import Link from 'next/link';

import { CompetitionCategoryGrid } from '@/components/arena/category-cards';
import { ControlSubnav } from '@/components/layout/control-subnav';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SectionHeader } from '@/components/ui/section-header';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  buildCategoryShowcase,
  isUserEligibleForCampaign,
  resolveCampaignRewardSummary,
} from '@/features/campaigns/contracts';
import {
  type CampaignRow,
  getCompetitionCatalog,
  getEmployeeVerifiedBalance,
} from '@/features/employee/server';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';
import { cn, formatPoints } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function isSubmissionWindowOpen(campaign: CampaignRow, nowMs: number): boolean {
  if (campaign.status !== 'active') return false;
  const startMs = new Date(campaign.starts_at).getTime();
  const deadlineMs = new Date(campaign.submission_deadline_at).getTime();
  return Number.isFinite(startMs) && Number.isFinite(deadlineMs) && nowMs >= startMs && nowMs <= deadlineMs;
}

function CampaignArchiveGrid({
  campaigns,
  userRegionId,
  enrolledIds,
  excludedIds,
  locale,
  nowMs,
}: {
  campaigns: readonly CampaignRow[];
  userRegionId: string | null;
  enrolledIds: readonly string[];
  excludedIds: readonly string[];
  locale: 'id-ID' | 'en-US';
  nowMs: number;
}) {
  const gridColsClass =
    campaigns.length === 1
      ? 'md:grid-cols-1 max-w-xl'
      : campaigns.length === 2
        ? 'md:grid-cols-2'
        : 'md:grid-cols-2 xl:grid-cols-3';

  return (
    <div className={cn('grid gap-4', gridColsClass)}>
      {campaigns.map((campaign) => {
        const eligible = isUserEligibleForCampaign({
          campaign,
          userRegionId,
          enrolledCampaignIds: enrolledIds,
          excludedCampaignIds: excludedIds,
        });
        return (
          <Card
            key={campaign.id}
            variant="interactive"
            className="flex min-w-0 flex-col justify-between"
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base">{campaign.title}</CardTitle>
                <StatusBadge status={campaign.status} />
              </div>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between space-y-4">
              <div className="space-y-3">
                <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">
                  {campaign.description || 'Kompetisi pencapaian tim Area 3.'}
                </p>
                <div className="space-y-1.5 rounded-lg border border-border/80 bg-elevated/60 p-3 text-xs text-muted-foreground">
                  <p className="flex items-center gap-1.5 font-medium text-foreground">
                    <CalendarClock className="h-3.5 w-3.5 shrink-0 text-brand-gold" />
                    <span>
                      {formatJakartaDateOnly(campaign.starts_at, locale)} –{' '}
                      {formatJakartaDateOnly(campaign.ends_at, locale)}
                    </span>
                  </p>
                  <p>
                    Batas pengajuan:{' '}
                    {formatJakartaDateTime(campaign.submission_deadline_at, locale)}
                  </p>
                  <p className="flex items-center gap-1.5">
                    {eligible ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <span>{eligible ? 'Anda memenuhi syarat peserta' : 'Peserta khusus'}</span>
                  </p>
                </div>
                {campaign.is_placeholder_demo ? (
                  <Badge variant="gold">Aturan Demo Sintetis</Badge>
                ) : null}
              </div>

              <div className="flex gap-2 pt-2">
                <Link
                  href={`/employee/campaigns/${campaign.id}`}
                  className={buttonVariants({ variant: 'outline', className: 'flex-1' })}
                >
                  Lihat Aturan
                </Link>
                {isSubmissionWindowOpen(campaign, nowMs) && eligible ? (
                  <Link
                    href={`/employee/submissions/new?campaign=${campaign.id}`}
                    className={buttonVariants({ className: 'flex-1' })}
                  >
                    Ajukan
                  </Link>
                ) : null}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export default async function CampaignsPage() {
  const user = await requireWorkspaceAccess('/employee/campaigns');
  const [catalog, balanceResult] = await Promise.all([
    getCompetitionCatalog(user.id),
    getEmployeeVerifiedBalance(user.id),
  ]);

  const nowMs = catalog.serverNowMs;
  const activeRunning = catalog.campaigns.filter(
    (c) => c.status === 'active' && new Date(c.starts_at).getTime() <= nowMs,
  );
  const upcoming = catalog.campaigns.filter(
    (c) => c.status === 'active' && new Date(c.starts_at).getTime() > nowMs,
  );
  const completed = catalog.campaigns.filter((c) => c.status !== 'active');

  const featuredCampaign = activeRunning[0] ?? catalog.campaigns[0];
  const isFeaturedEligible = Boolean(
    featuredCampaign &&
    isUserEligibleForCampaign({
      campaign: featuredCampaign,
      userRegionId: user.regionId,
      enrolledCampaignIds: catalog.enrolledCampaignIds,
      excludedCampaignIds: catalog.excludedCampaignIds,
    }),
  );
  const verifiedPoints = featuredCampaign
    ? (balanceResult.byCampaign[featuredCampaign.id] ?? 0)
    : balanceResult.totalPoints;

  const rewardSummary = resolveCampaignRewardSummary(
    catalog.rewards,
    featuredCampaign?.id,
    verifiedPoints,
  );
  const rewardTarget = rewardSummary.targetPoints > 0 ? rewardSummary.targetPoints : null;

  const categoryCards = buildCategoryShowcase({
    categories: catalog.categories,
    activities: catalog.activities,
    campaignId: featuredCampaign?.id,
  });

  const isFeaturedSubmittable = Boolean(
    featuredCampaign && isSubmissionWindowOpen(featuredCampaign, nowMs) && isFeaturedEligible,
  );
  const isSingleFeaturedActive =
    activeRunning.length === 1 && upcoming.length === 0 && featuredCampaign;

  return (
    <ContentContainer variant="dashboard" className="space-y-7">
      <PageHeader
        eyebrow="Program & Reward"
        breadcrumbs={[{ label: 'Beranda', href: '/employee' }, { label: 'Program & Reward' }]}
        title="Kompetisi AREA 3"
        description="Jelajahi program berjalan, kategori pencapaian yang tersedia, ketentuan kepesertaan, serta target reward aktif."
        actions={
          !isSingleFeaturedActive && isFeaturedSubmittable && featuredCampaign ? (
            <Link
              href={`/employee/submissions/new?campaign=${featuredCampaign.id}`}
              className={buttonVariants({ size: 'lg' })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ajukan Pencapaian</span>
            </Link>
          ) : undefined
        }
      />

      <ControlSubnav
        ariaLabel="Submenu Program dan Reward"
        items={[
          { href: '/employee/campaigns', label: 'Daftar Program', active: true },
          { href: '/employee/rewards', label: 'Daftar Reward', active: false },
        ]}
      />

      {catalog.error ? (
        <StateBanner tone="error" description={`Kompetisi tidak dapat dimuat. ${catalog.error}`} />
      ) : null}

      {catalog.campaigns.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          illustration="empty-competitions"
          title="Belum ada kompetisi tersedia"
          description="Kompetisi aktif maupun arsip akan tampil setelah diumumkan oleh administrator."
        />
      ) : (
        <div className="space-y-8">
          {isSingleFeaturedActive && featuredCampaign ? (
            <>
              {/* Program Rules, Deadlines & Kepesertaan Summary (Distinct from Employee Home Hero) */}
              <Card variant="elevated" className="overflow-hidden border-[#1B3E5D]/20">
                <div
                  aria-hidden="true"
                  className="h-[3px] w-full bg-gradient-to-r from-[#10273D] via-[#C9A66B] to-[#16856E]"
                />
                <CardContent className="grid gap-4 pt-5 lg:grid-cols-[minmax(0,1.4fr)_auto] lg:items-center">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={featuredCampaign.status} />
                      {featuredCampaign.is_placeholder_demo ? (
                        <Badge variant="gold">Contoh Demo</Badge>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                        {isFeaturedEligible ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                        ) : (
                          <ShieldAlert
                            className="h-3.5 w-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {isFeaturedEligible ? 'Anda terdaftar sebagai peserta' : 'Peserta khusus'}
                        </span>
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                      {featuredCampaign.title}
                    </h2>
                    <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
                      {featuredCampaign.description}
                    </p>
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1 text-xs text-muted-foreground">
                      <span>
                        <strong className="text-foreground">Periode:</strong>{' '}
                        {formatJakartaDateOnly(featuredCampaign.starts_at, user.preferredLocale)} –{' '}
                        {formatJakartaDateOnly(featuredCampaign.ends_at, user.preferredLocale)}
                      </span>
                      <span className="flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5 text-brand-gold" aria-hidden="true" />
                        <strong className="text-foreground">Batas Klaim:</strong>{' '}
                        {formatJakartaDateTime(
                          featuredCampaign.submission_deadline_at,
                          user.preferredLocale,
                        )}
                      </span>
                      {rewardTarget ? (
                        <span>
                          <strong className="text-foreground">Poin Anda:</strong>{' '}
                          {formatPoints(verifiedPoints)} / {formatPoints(rewardTarget)} poin
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 lg:flex-col lg:items-end">
                    {isFeaturedSubmittable ? (
                      <Link
                        href={`/employee/submissions/new?campaign=${featuredCampaign.id}`}
                        className={buttonVariants({ size: 'default' })}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Ajukan Pencapaian</span>
                      </Link>
                    ) : null}
                    <Link
                      href={`/employee/campaigns/${featuredCampaign.id}`}
                      className={buttonVariants({ variant: 'outline', size: 'default' })}
                    >
                      <span>Lihat Aturan Rinci</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </CardContent>
              </Card>

              <section aria-label="Kategori dalam kompetisi" className="space-y-3.5">
                <SectionHeader
                  title="Kategori & Aktivitas Tersedia"
                  description="Pilih kategori untuk langsung mengisi form pencapaian dengan bidang yang relevan."
                />
                <CompetitionCategoryGrid
                  categories={categoryCards}
                  campaignId={featuredCampaign.id}
                  eligible={isFeaturedEligible}
                />
              </section>

              {rewardSummary.scopedRewards.length > 0 ? (
                <section aria-label="Ketentuan reward kompetisi" className="space-y-3.5">
                  <SectionHeader
                    title="Ketentuan Reward Kompetisi"
                    description="Reward bersifat apresiasi internal setelah hasil kompetisi difinalisasi."
                    action={
                      <Link
                        href="/employee/rewards"
                        className="inline-flex min-h-10 items-center gap-1 text-xs font-medium text-primary hover:underline dark:text-brand-gold"
                      >
                        <span>Lihat progres reward saya</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    }
                  />
                  <div
                    className={cn(
                      'grid gap-4',
                      rewardSummary.scopedRewards.length === 1
                        ? 'md:grid-cols-1 max-w-2xl'
                        : 'md:grid-cols-2',
                    )}
                  >
                    {rewardSummary.scopedRewards.map((reward) => (
                      <Card key={reward.id}>
                        <CardContent className="flex items-start gap-3.5 pt-5">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-accent text-accent-foreground">
                            <Gift className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-foreground">
                                {reward.title}
                              </h3>
                              {reward.is_placeholder_demo ? (
                                <Badge variant="gold">Contoh Demo</Badge>
                              ) : null}
                            </div>
                            <p className="text-xs leading-5 text-muted-foreground">
                              {reward.description}
                            </p>
                            {reward.min_points_required ? (
                              <p className="text-xs font-medium text-foreground tabular-nums">
                                Syarat minimum: {formatPoints(reward.min_points_required)} poin
                                terverifikasi
                              </p>
                            ) : null}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          ) : (
            <>
              <section className="space-y-3.5">
                <SectionHeader
                  title={`Kompetisi Berjalan (${activeRunning.length})`}
                  description="Kompetisi aktif yang saat ini menerima pengajuan pencapaian."
                />
                {activeRunning.length ? (
                  <CampaignArchiveGrid
                    campaigns={activeRunning}
                    userRegionId={user.regionId}
                    enrolledIds={catalog.enrolledCampaignIds}
                    excludedIds={catalog.excludedCampaignIds}
                    locale={user.preferredLocale}
                    nowMs={nowMs}
                  />
                ) : (
                  <StateBanner
                    tone="info"
                    description="Saat ini belum ada kompetisi berstatus aktif."
                  />
                )}
              </section>

              {upcoming.length > 0 ? (
                <section className="space-y-3.5">
                  <SectionHeader
                    title={`Kompetisi Akan Datang (${upcoming.length})`}
                    description="Periode kompetisi belum dimulai menurut waktu Jakarta (WIB)."
                  />
                  <CampaignArchiveGrid
                    campaigns={upcoming}
                    userRegionId={user.regionId}
                    enrolledIds={catalog.enrolledCampaignIds}
                    excludedIds={catalog.excludedCampaignIds}
                    locale={user.preferredLocale}
                    nowMs={nowMs}
                  />
                </section>
              ) : null}
            </>
          )}

          {completed.length > 0 ? (
            <section className="space-y-3.5">
              <SectionHeader
                title={`Kompetisi Selesai & Difinalisasi (${completed.length})`}
                description="Arsip kompetisi terdahulu beserta peringkat akhirnya."
              />
              <CampaignArchiveGrid
                campaigns={completed}
                userRegionId={user.regionId}
                enrolledIds={catalog.enrolledCampaignIds}
                excludedIds={catalog.excludedCampaignIds}
                locale={user.preferredLocale}
                nowMs={nowMs}
              />
            </section>
          ) : null}
        </div>
      )}
    </ContentContainer>
  );
}
