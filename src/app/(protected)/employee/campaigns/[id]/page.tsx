import { ArrowRight, CalendarClock, CheckCircle2, Gift, Plus, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { isUserEligibleForCampaign } from '@/features/campaigns/contracts';
import { getCompetitionCatalog } from '@/features/employee/server';
import { formatCampaignStatusLabel } from '@/lib/presentation/labels';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';
import { formatPoints, unwrapRelation } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireWorkspaceAccess('/employee/campaigns');
  const { id } = await params;
  const catalog = await getCompetitionCatalog(user.id);
  const campaign = catalog.campaigns.find((item) => item.id === id) ?? null;

  if (catalog.error || !campaign) {
    return (
      <ContentContainer variant="focused" className="space-y-6">
        <PageHeader
          eyebrow="Detail Kompetisi"
          breadcrumbs={[
            { label: 'Beranda', href: '/employee' },
            { label: 'Kompetisi', href: '/employee/campaigns' },
            { label: 'Tidak Ditemukan' },
          ]}
          title="Kompetisi tidak tersedia"
        />
        <StateBanner
          tone="denied"
          description={catalog.error ?? 'Kompetisi tidak ditemukan atau di luar akses Anda.'}
        />
      </ContentContainer>
    );
  }

  const campaignActivities = catalog.activities.filter((act) => act.campaign_id === campaign.id);
  const eligible = isUserEligibleForCampaign({
    campaign,
    userRegionId: user.regionId,
    enrolledCampaignIds: catalog.enrolledCampaignIds,
    excludedCampaignIds: catalog.excludedCampaignIds,
  });
  const startMs = new Date(campaign.starts_at).getTime();
  const deadlineMs = new Date(campaign.submission_deadline_at).getTime();
  const canSubmitNow =
    campaign.status === 'active' &&
    eligible &&
    Number.isFinite(startMs) &&
    Number.isFinite(deadlineMs) &&
    catalog.serverNowMs >= startMs &&
    catalog.serverNowMs <= deadlineMs;
  const campaignRewards = catalog.rewards.filter(
    (reward) => !reward.campaign_id || reward.campaign_id === campaign.id,
  );

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Detail Kompetisi"
        breadcrumbs={[
          { label: 'Beranda', href: '/employee' },
          { label: 'Kompetisi', href: '/employee/campaigns' },
          { label: campaign.title },
        ]}
        title={campaign.title}
        description={campaign.description}
        status={formatCampaignStatusLabel(campaign.status)}
        statusVariant={
          campaign.status === 'active'
            ? 'success'
            : campaign.status === 'finalized'
              ? 'gold'
              : 'default'
        }
        actions={
          canSubmitNow ? (
            <Link
              href={`/employee/submissions/new?campaign=${campaign.id}`}
              className={buttonVariants({ size: 'lg' })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ajukan Pencapaian</span>
            </Link>
          ) : undefined
        }
      />

      {campaign.is_placeholder_demo ? (
        <StateBanner
          tone="warning"
          title="Lingkungan Demonstrasi Sintetis"
          description="Aturan poin, bobot kategori, dan reward pada kompetisi ini adalah data contoh untuk simulasi—belum merupakan kebijakan resmi Mandiri Sekuritas."
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="order-2 min-w-0 space-y-6 lg:order-1">
          <Card>
            <CardHeader>
              <CardTitle>
                Aktivitas &amp; Aturan per Kategori ({campaignActivities.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {campaignActivities.length ? (
                <div className="divide-y divide-border/80">
                  {campaignActivities.map((activity) => {
                    const category = unwrapRelation(activity.categories);
                    const rule = activity.point_rules.filter((item) => item.is_active)[0];
                    const isTrading = category?.code === 'TRADING_SAHAM';

                    return (
                      <div key={activity.id} className="space-y-3 p-5">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="navy">{category?.name ?? 'Kategori'}</Badge>
                              {rule?.is_placeholder_demo ? (
                                <Badge variant="gold">Contoh Aturan</Badge>
                              ) : null}
                            </div>
                            <h3 className="mt-2 text-base font-semibold text-foreground">
                              {activity.name}
                            </h3>
                          </div>

                          {rule ? (
                            <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                              {rule.base_points === rule.max_points
                                ? `${formatPoints(rule.base_points)} poin`
                                : `${formatPoints(rule.base_points)}–${formatPoints(rule.max_points)} poin`}
                            </span>
                          ) : null}
                        </div>

                        <p className="text-sm leading-6 text-muted-foreground">
                          {activity.description}
                        </p>

                        {isTrading ? (
                          <p className="text-xs text-muted-foreground">
                            Catatan: Status perdagangan bursa (Open/Closed) tidak menentukan
                            persetujuan klaim; poin baru masuk setelah verifikasi Reviewer.
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-xs text-muted-foreground">
                            {rule ? rule.rule_name : 'Menunggu konfigurasi aturan poin'}
                          </span>
                          {canSubmitNow && category ? (
                            <Link
                              href={`/employee/submissions/new?campaign=${campaign.id}&category=${category.id}`}
                              className={buttonVariants({ variant: 'outline', size: 'sm' })}
                            >
                              <span>Ajukan di {category.name}</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="p-6 text-sm text-muted-foreground">
                  Belum ada aktivitas aktif pada kompetisi ini.
                </p>
              )}
            </CardContent>
          </Card>

          {campaignRewards.length > 0 ? (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle>Kondisi Reward Terhubung</CardTitle>
                <Link
                  href="/employee/rewards"
                  className="inline-flex min-h-10 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
                >
                  Cek progres saya
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {campaignRewards.map((reward) => (
                  <div
                    key={reward.id}
                    className="flex items-start gap-3 rounded-lg border border-border/80 bg-elevated/60 p-3.5"
                  >
                    <Gift className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" />
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-foreground">{reward.title}</p>
                      <p className="text-xs text-muted-foreground">{reward.description}</p>
                      {reward.min_points_required ? (
                        <p className="text-xs font-medium text-foreground tabular-nums">
                          Target minimum: {formatPoints(reward.min_points_required)} poin
                          terverifikasi
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <aside className="order-1 lg:order-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
              <CardTitle>Periode &amp; Kelayakan</CardTitle>
              <StatusBadge status={campaign.status} />
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-elevated/60 p-3">
                {eligible ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                )}
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    {eligible ? 'Anda Terdaftar Eligible' : 'Peserta Khusus Terundang'}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {campaign.eligibility_mode === 'open_all'
                      ? 'Terbuka untuk seluruh peserta aktif Area 3.'
                      : 'Khusus peserta yang terdaftar dalam daftar kompetisi.'}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Periode Kompetisi</p>
                <p className="mt-1 flex items-center gap-1.5 font-medium text-foreground">
                  <CalendarClock className="h-3.5 w-3.5 text-brand-gold" />
                  <span>
                    {formatJakartaDateOnly(campaign.starts_at, user.preferredLocale)} –{' '}
                    {formatJakartaDateOnly(campaign.ends_at, user.preferredLocale)}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Batas Akhir Pengajuan</p>
                <p className="mt-1 font-medium text-foreground tabular-nums">
                  {formatJakartaDateTime(campaign.submission_deadline_at, user.preferredLocale)}
                </p>
              </div>
              {campaign.review_deadline_at ? (
                <div>
                  <p className="text-xs text-muted-foreground">Batas Akhir Peninjauan</p>
                  <p className="mt-1 text-foreground tabular-nums">
                    {formatJakartaDateTime(campaign.review_deadline_at, user.preferredLocale)}
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </aside>
      </div>
    </ContentContainer>
  );
}
