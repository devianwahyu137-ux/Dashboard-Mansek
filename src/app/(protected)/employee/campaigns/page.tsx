import { ArrowRight, CalendarClock, CheckCircle2, ClipboardCheck, Gift, Plus } from 'lucide-react';
import Link from 'next/link';

import {
  type CategoryShowcaseItem,
  CompetitionCategoryGrid,
} from '@/components/arena/category-cards';
import { FeaturedCampaignHero } from '@/components/arena/featured-campaign-hero';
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
  type CampaignRow,
  getCompetitionCatalog,
  getEmployeeVerifiedBalance,
} from '@/features/employee/server';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

function CampaignArchiveGrid({
  campaigns,
  enrolledIds,
}: {
  campaigns: readonly CampaignRow[];
  enrolledIds: readonly string[];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {campaigns.map((campaign) => {
        const eligible =
          campaign.eligibility_mode === 'open_all' || enrolledIds.includes(campaign.id);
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
                      {formatJakartaDateOnly(campaign.starts_at)} –{' '}
                      {formatJakartaDateOnly(campaign.ends_at)}
                    </span>
                  </p>
                  <p>Batas pengajuan: {formatJakartaDateTime(campaign.submission_deadline_at)}</p>
                  <p className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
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
                {campaign.status === 'active' && eligible ? (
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
    (featuredCampaign.eligibility_mode === 'open_all' ||
      catalog.enrolledCampaignIds.includes(featuredCampaign.id)),
  );
  const verifiedPoints = featuredCampaign
    ? (balanceResult.byCampaign[featuredCampaign.id] ?? 0)
    : balanceResult.totalPoints;

  const featuredRewards = featuredCampaign
    ? catalog.rewards.filter(
        (reward) => !reward.campaign_id || reward.campaign_id === featuredCampaign.id,
      )
    : [];
  const nextReward = featuredRewards.find(
    (reward) => (reward.min_points_required ?? 0) > verifiedPoints,
  );
  const rewardTarget =
    nextReward?.min_points_required ?? featuredRewards[0]?.min_points_required ?? 100;

  const categoryCards: CategoryShowcaseItem[] = catalog.categories.map((cat) => {
    const acts = catalog.activities.filter(
      (a) =>
        a.category_id === cat.id && (!featuredCampaign || a.campaign_id === featuredCampaign.id),
    );
    const rules = acts
      .map((a) => a.point_rules[0])
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    const minP = rules.length ? Math.min(...rules.map((r) => r.base_points)) : 0;
    const maxP = rules.length ? Math.max(...rules.map((r) => r.max_points)) : 0;
    return {
      id: cat.id,
      code: cat.code,
      name: cat.name,
      description: cat.description,
      activitiesCount: acts.length,
      pointsRangeLabel:
        rules.length === 0
          ? 'Belum diatur'
          : minP === maxP
            ? `${minP} poin`
            : `${minP}–${maxP} poin`,
      contextNote: cat.description,
      isDemo: rules.some((r) => r.is_placeholder_demo),
    };
  });

  const isSingleFeaturedActive =
    activeRunning.length === 1 && upcoming.length === 0 && featuredCampaign;

  return (
    <ContentContainer variant="dashboard" className="space-y-7">
      <PageHeader
        eyebrow="Kompetisi"
        breadcrumbs={[{ label: 'Beranda', href: '/employee' }, { label: 'Kompetisi' }]}
        title="Kompetisi AREA 3"
        description="Jelajahi kompetisi berjalan, kategori pencapaian yang tersedia, ketentuan kelayakan, serta target reward aktif."
        actions={
          featuredCampaign?.status === 'active' && isFeaturedEligible ? (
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

      {catalog.error ? (
        <StateBanner tone="error" description={`Kompetisi tidak dapat dimuat. ${catalog.error}`} />
      ) : null}

      {catalog.campaigns.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Belum ada kompetisi tersedia"
          description="Kompetisi aktif maupun arsip akan tampil setelah diumumkan oleh administrator."
        />
      ) : (
        <div className="space-y-8">
          {/* Featured Single Active Competition Experience OR Running Group */}
          {isSingleFeaturedActive && featuredCampaign ? (
            <>
              <FeaturedCampaignHero
                campaignId={featuredCampaign.id}
                title={featuredCampaign.title}
                description={featuredCampaign.description}
                periodLabel={`${formatJakartaDateOnly(featuredCampaign.starts_at)} – ${formatJakartaDateOnly(featuredCampaign.ends_at)}`}
                deadlineLabel={formatJakartaDateTime(featuredCampaign.submission_deadline_at)}
                isDemo={featuredCampaign.is_placeholder_demo}
                verifiedPoints={verifiedPoints}
                targetPoints={rewardTarget}
                targetLabel={
                  nextReward
                    ? `Target Reward: ${nextReward.title}`
                    : 'Progres Target Reward Kompetisi'
                }
                categories={categoryCards.map((c) => c.name)}
              />

              <section aria-label="Kategori dalam kompetisi" className="space-y-3.5">
                <SectionHeader
                  title="Kategori & Aktivitas Tersedia"
                  description="Pilih kategori untuk langsung mengisi form pencapaian dengan bidang yang relevan."
                />
                <CompetitionCategoryGrid
                  categories={categoryCards}
                  campaignId={featuredCampaign.id}
                />
              </section>

              {featuredRewards.length > 0 ? (
                <section aria-label="Ketentuan reward kompetisi" className="space-y-3.5">
                  <SectionHeader
                    title="Ketentuan Reward Kompetisi"
                    description="Reward bersifat apresiasi internal setelah hasil kompetisi difinalisasi."
                    action={
                      <Link
                        href="/employee/rewards"
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline dark:text-brand-gold"
                      >
                        <span>Lihat progres reward saya</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    }
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    {featuredRewards.map((reward) => (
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
                                <Badge variant="gold">Demo</Badge>
                              ) : null}
                            </div>
                            <p className="text-xs leading-5 text-muted-foreground">
                              {reward.description}
                            </p>
                            {reward.min_points_required ? (
                              <p className="text-xs font-medium text-foreground tabular-nums">
                                Syarat minimum: {reward.min_points_required} poin terverifikasi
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
                    enrolledIds={catalog.enrolledCampaignIds}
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
                    enrolledIds={catalog.enrolledCampaignIds}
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
                enrolledIds={catalog.enrolledCampaignIds}
              />
            </section>
          ) : null}
        </div>
      )}
    </ContentContainer>
  );
}
