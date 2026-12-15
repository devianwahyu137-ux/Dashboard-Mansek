import { Activity, CheckCircle2, FileSpreadsheet, Gift, Trophy } from 'lucide-react';
import Link from 'next/link';

import { LeaderboardRowItem } from '@/components/arena/leaderboard-preview';
import { ComparisonBarChart } from '@/components/charts/comparison-bar-chart';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { SectionHeader } from '@/components/ui/section-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getLeaderboardData } from '@/features/employee/server';
import { getReportingData } from '@/features/reporting/server';
import { getUniqueRoleCodes } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function ManagementWorkspacePage() {
  const user = await requireWorkspaceAccess('/management');
  const roles = getUniqueRoleCodes(user);
  const reportResult = await getReportingData({});

  const activeCampaign =
    reportResult.data?.campaignOptions.find((c) => c.status === 'active') ??
    reportResult.data?.campaignOptions[0];

  const leaderboard = await getLeaderboardData({
    campaignId: activeCampaign?.id,
  });

  const scoredLeaders = leaderboard.entries.filter((row) => row.total_points > 0).slice(0, 5);

  return (
    <ContentContainer variant="dashboard" className="space-y-7">
      <PageHeader
        eyebrow="Ringkasan Eksekutif"
        title={`Ikhtisar Kinerja Area 3 — ${user.fullName}`}
        description="Pemantauan tingkat partisipasi, keandalan verifikasi, peringkat klasemen kompetisi, dan distribusi reward secara baca-saja."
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
              <span>Buka Laporan &amp; Ekspor CSV</span>
            </Link>
          </div>
        }
      />

      {reportResult.error || !reportResult.data ? (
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
              value={`${reportResult.data.metrics.participationRate}%`}
              detail={`Pengaju unik dari ${reportResult.data.metrics.eligibleParticipants} peserta eligible`}
              icon={Activity}
              accent="navy"
            />
            <MetricCard
              label="Tingkat Persetujuan"
              value={`${reportResult.data.metrics.approvalRate}%`}
              detail={`${reportResult.data.metrics.approvedSubmissions} disetujui dari ${reportResult.data.metrics.decidedSubmissions} diputuskan`}
              icon={CheckCircle2}
              accent="success"
            />
            <MetricCard
              label="Poin Terverifikasi"
              value={String(reportResult.data.metrics.totalAwardedPoints)}
              detail="Akumulasi bersih poin resmi"
              icon={Trophy}
              accent="gold"
            />
            <MetricCard
              label="Reward Terkirim"
              value={`${reportResult.data.metrics.rewardedDelivered}/${reportResult.data.metrics.rewardAssignments}`}
              detail={`${reportResult.data.metrics.pendingSubmissions} klaim menunggu verifikasi`}
              icon={Gift}
              accent="neutral"
            />
          </section>

          <section aria-label="Perbandingan wilayah dan kategori" className="space-y-4">
            <SectionHeader
              title="Perbandingan Wilayah & Kategori"
              description="Distribusi poin resmi terverifikasi di seluruh Area 3."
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
                    emptyMessage="Belum ada poin regional yang disetujui."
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
                    emptyMessage="Belum ada poin kategori yang disetujui."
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
                    {activeCampaign ? `Konteks: ${activeCampaign.title}` : 'Kompetisi aktif'}
                  </p>
                </div>
                <Link
                  href="/management/reports"
                  className="text-xs font-medium text-primary hover:underline dark:text-brand-gold"
                >
                  Lihat laporan →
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
                    title="Belum ada perolehan poin"
                    description="Peringkat akan terisi setelah klaim peserta disetujui peninjau."
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Status Operasional &amp; Reward</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated px-3.5 py-2.5">
                  <span className="text-muted-foreground">Menunggu review</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {reportResult.data.metrics.pendingSubmissions} klaim
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated px-3.5 py-2.5">
                  <span className="text-muted-foreground">Perlu revisi peserta</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {reportResult.data.metrics.revisionRequestedSubmissions} klaim
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated px-3.5 py-2.5">
                  <span className="text-muted-foreground">Reward ditetapkan</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {reportResult.data.metrics.rewardAssignments} penerima
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated px-3.5 py-2.5">
                  <span className="text-muted-foreground">Sudah didistribusi</span>
                  <span className="font-semibold tabular-nums text-success">
                    {reportResult.data.metrics.rewardedDelivered} selesai
                  </span>
                </div>
                <p className="pt-1 text-xs leading-5 text-muted-foreground">
                  Rata-rata waktu verifikasi:{' '}
                  <strong className="text-foreground">
                    {reportResult.data.metrics.averageTurnaroundHours !== null
                      ? `${reportResult.data.metrics.averageTurnaroundHours} jam`
                      : 'Belum ada keputusan selesai'}
                  </strong>
                </p>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </ContentContainer>
  );
}
