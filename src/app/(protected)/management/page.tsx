import { Activity, CheckCircle2, Clock3, FileSpreadsheet, Trophy } from 'lucide-react';
import Link from 'next/link';

import { RegionalAccentMark } from '@/components/arena/illustrations';
import { LeaderboardRowItem } from '@/components/arena/leaderboard-preview';
import { ComparisonBarChart } from '@/components/charts/comparison-bar-chart';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Label, Select } from '@/components/ui/input';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { ProgressBar } from '@/components/ui/progress-bar';
import { SectionHeader } from '@/components/ui/section-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getLeaderboardData } from '@/features/employee/server';
import { getReportingData } from '@/features/reporting/server';
import { getUniqueRoleCodes } from '@/lib/auth/rbac';
import { formatPoints } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function ManagementWorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ campaign?: string; region?: string }>;
}) {
  const user = await requireWorkspaceAccess('/management');
  const params = await searchParams;
  const roles = getUniqueRoleCodes(user);

  const explicitCampaignId =
    params.campaign && params.campaign !== 'all' ? params.campaign : undefined;
  const selectedRegionId = params.region || undefined;

  let reportResult = await getReportingData({
    campaignId: explicitCampaignId,
    regionId: selectedRegionId,
  });

  const campaignOptions = reportResult.data?.campaignOptions ?? [];
  const defaultActiveCampaign =
    campaignOptions.find((c) => c.status === 'active') ?? campaignOptions[0];
  const selectedCampaignId =
    params.campaign === 'all'
      ? undefined
      : params.campaign || defaultActiveCampaign?.id || undefined;

  if (!explicitCampaignId && selectedCampaignId && params.campaign !== 'all') {
    reportResult = await getReportingData({
      campaignId: selectedCampaignId,
      regionId: selectedRegionId,
    });
  }

  const selectedCampaign = campaignOptions.find((c) => c.id === selectedCampaignId);
  const leaderboard = await getLeaderboardData({
    campaignId:
      params.campaign === 'all' ? undefined : (selectedCampaign?.id ?? defaultActiveCampaign?.id),
    campaignStatus:
      params.campaign === 'all'
        ? undefined
        : (selectedCampaign?.status ?? defaultActiveCampaign?.status),
    regionId: selectedRegionId,
  });

  const scoredLeaders = leaderboard.entries.filter((row) => row.total_points > 0).slice(0, 5);
  const metrics = reportResult.data?.metrics;

  return (
    <ContentContainer variant="dashboard" className="space-y-7">
      <PageHeader
        eyebrow="Ringkasan Eksekutif"
        title={`Intelijen Kinerja Area 3 — ${user.fullName}`}
        description="Analisis tingkat partisipasi lintas wilayah, reliabilitas persetujuan, posisi klasemen utama, dan rasio penyaluran reward (baca-saja)."
        status="Akses Baca-Saja"
        statusVariant="navy"
        actions={
          <div className="flex flex-wrap gap-2">
            {roles.includes('ADMIN') ? (
              <Link href="/admin" className={buttonVariants({ variant: 'outline' })}>
                Ringkasan Admin
              </Link>
            ) : roles.includes('REVIEWER') ? (
              <Link href="/reviewer/queue" className={buttonVariants({ variant: 'outline' })}>
                Antrean Review
              </Link>
            ) : null}
            <Link href="/management/reports" className={buttonVariants()}>
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>Laporan &amp; Ekspor CSV</span>
            </Link>
          </div>
        }
      />

      {/* Unified Scope Filter (Keeps KPIs, Charts, Scorecard & Leaderboard in Exact Context) */}
      {campaignOptions.length > 0 ? (
        <FilterBar
          key={`${selectedCampaignId ?? 'all'}:${selectedRegionId ?? ''}`}
          action="/management"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_auto]"
        >
          <div className="space-y-1.5">
            <Label htmlFor="mgmt-campaign" className="text-xs text-muted-foreground">
              Cakupan Kompetisi
            </Label>
            <Select
              id="mgmt-campaign"
              name="campaign"
              defaultValue={params.campaign === 'all' ? 'all' : (selectedCampaignId ?? 'all')}
            >
              <option value="all">Semua Kompetisi Area 3</option>
              {campaignOptions.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  {camp.title}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mgmt-region" className="text-xs text-muted-foreground">
              Filter Wilayah
            </Label>
            <Select id="mgmt-region" name="region" defaultValue={selectedRegionId ?? ''}>
              <option value="">Seluruh Area 3</option>
              {(reportResult.data?.regionOptions ?? []).map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {reg.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-end">
            <Button type="submit" size="lg" className="w-full lg:w-auto">
              Terapkan Cakupan
            </Button>
          </div>
        </FilterBar>
      ) : null}

      {reportResult.error || !reportResult.data || !metrics ? (
        <StateBanner
          tone="error"
          title="Data eksekutif belum dapat dimuat"
          description={reportResult.error ?? 'Data eksekutif tidak tersedia.'}
        />
      ) : (
        <>
          <section
            aria-label="Indikator kinerja utama eksekutif"
            className="grid grid-cols-1 gap-3.5 min-[360px]:grid-cols-2 lg:grid-cols-4"
          >
            <MetricCard
              label="Tingkat Partisipasi"
              value={`${metrics.participationRate}%`}
              detail={`Aktif dari ${metrics.eligibleCampaignMemberships} keikutsertaan eligible`}
              icon={Activity}
              accent="navy"
            />
            <MetricCard
              label="Laju Persetujuan"
              value={`${metrics.approvalRate}%`}
              detail={`${metrics.approvedSubmissions} disetujui dari ${metrics.decidedSubmissions} diputuskan`}
              icon={CheckCircle2}
              accent="success"
            />
            <MetricCard
              label="Poin Terverifikasi"
              value={formatPoints(metrics.totalAwardedPoints)}
              detail={
                selectedCampaign
                  ? `Konteks: ${selectedCampaign.title}`
                  : 'Akumulasi bersih lintas kompetisi'
              }
              icon={Trophy}
              accent="gold"
            />
            <MetricCard
              label="Waktu Putus Rata-Rata"
              value={
                metrics.averageTurnaroundHours !== null
                  ? `${metrics.averageTurnaroundHours} jam`
                  : '—'
              }
              detail={`${metrics.pendingSubmissions} klaim menunggu · Reward ${metrics.rewardedDelivered}/${metrics.rewardAssignments}`}
              icon={Clock3}
              accent="neutral"
            />
          </section>

          {/* Regional Executive Scorecard Matrix */}
          <section aria-label="Kartu skor regional" className="space-y-3.5">
            <SectionHeader
              title="Kartu Skor Regional Area 3"
              description="Perbandingan adopsi peserta aktif, efisiensi verifikasi, dan poin per pengaju di setiap wilayah."
            />
            <div className="grid gap-4 md:grid-cols-3">
              {reportResult.data.regionBreakdown.map((reg) => {
                const regionParticipation =
                  reg.eligibleCount > 0
                    ? Math.min(100, Math.round((reg.submittingUsers / reg.eligibleCount) * 100))
                    : 0;
                const avgPoints =
                  reg.submittingUsers > 0 ? Math.round(reg.points / reg.submittingUsers) : 0;
                return (
                  <Card key={reg.id} className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <RegionalAccentMark regionName={reg.name} />
                        <h3 className="text-base font-semibold text-foreground">{reg.name}</h3>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-foreground">
                        {formatPoints(reg.points)} poin
                      </span>
                    </div>
                    <ProgressBar
                      label="Adopsi peserta"
                      value={reg.submittingUsers}
                      max={Math.max(1, reg.eligibleCount)}
                      tone="navy"
                      showExceededNote={false}
                      valueLabel={`${reg.submittingUsers}/${reg.eligibleCount} (${regionParticipation}%)`}
                    />
                    <div className="flex items-center justify-between border-t border-border/70 pt-2.5 text-xs text-muted-foreground tabular-nums">
                      <span>{reg.approvedCount} klaim disetujui</span>
                      <span>Rata-rata {formatPoints(avgPoints)} poin/pengaju</span>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>

          <section aria-label="Perbandingan wilayah dan kategori" className="space-y-4">
            <SectionHeader
              title="Distribusi Poin Wilayah & Kategori"
              description={
                selectedCampaign
                  ? `Cakupan aktif: ${selectedCampaign.title}`
                  : 'Cakupan seluruh kompetisi Area 3.'
              }
            />
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Poin Terverifikasi per Wilayah</CardTitle>
                </CardHeader>
                <CardContent>
                  <ComparisonBarChart
                    title="Perbandingan poin resmi antar wilayah Area 3"
                    data={reportResult.data.regionalPoints}
                    tone="gold"
                    emptyMessage="Belum ada poin regional yang disetujui pada cakupan ini."
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Poin Terverifikasi per Kategori</CardTitle>
                </CardHeader>
                <CardContent>
                  <ComparisonBarChart
                    title="Perbandingan poin resmi per kategori"
                    data={reportResult.data.categoryPoints}
                    tone="navy"
                    emptyMessage="Belum ada poin kategori yang disetujui pada cakupan ini."
                  />
                </CardContent>
              </Card>
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle>Ringkasan Master Leaderboard</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Konteks:{' '}
                    {selectedCampaign?.title ?? defaultActiveCampaign?.title ?? 'Kompetisi Aktif'}
                  </p>
                </div>
                <Link
                  href="/management/reports"
                  className="inline-flex min-h-9 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
                >
                  Lihat rincian laporan →
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {scoredLeaders.length ? (
                  <div className="space-y-1">
                    {scoredLeaders.map((row) => (
                      <LeaderboardRowItem
                        key={row.user_id}
                        row={{
                          userId: row.user_id,
                          rank: row.rank_position,
                          fullName: row.full_name,
                          employeeCode: row.employee_code,
                          regionName: row.region_name,
                          points: row.total_points,
                          approvedCount: row.approved_submission_count,
                          isCurrentUser: false,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={Trophy}
                    illustration="empty-competitions"
                    title="Belum ada perolehan poin"
                    description="Peringkat akan terisi setelah klaim peserta disetujui peninjau."
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Kualitas Operasional &amp; Reward</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated px-3.5 py-2.5">
                  <span className="text-muted-foreground">Total pengajuan masuk</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatPoints(metrics.totalSubmissions)} klaim
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated px-3.5 py-2.5">
                  <span className="text-muted-foreground">Menunggu keputusan reviewer</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatPoints(metrics.pendingSubmissions)} klaim
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated px-3.5 py-2.5">
                  <span className="text-muted-foreground">Dikembalikan untuk revisi</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatPoints(metrics.revisionRequestedSubmissions)} klaim
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated px-3.5 py-2.5">
                  <span className="text-muted-foreground">Reward disalurkan / ditetapkan</span>
                  <span className="font-semibold tabular-nums text-success">
                    {metrics.rewardedDelivered} / {metrics.rewardAssignments} penerima
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </ContentContainer>
  );
}
