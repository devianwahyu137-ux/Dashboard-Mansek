import Link from 'next/link';

import { ComparisonBarChart } from '@/components/charts/comparison-bar-chart';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getLeaderboardData } from '@/features/employee/server';
import { getReportingData } from '@/features/reporting/server';

export const dynamic = 'force-dynamic';

export default async function ManagementWorkspacePage() {
  const user = await requireWorkspaceAccess('/management');
  const [result, leaderboard] = await Promise.all([getReportingData({}), getLeaderboardData()]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace Management"
        title={`Ringkasan Eksekutif — ${user.fullName}`}
        description="Tampilan baca-saja lintas campaign, region Area 3, submission, Master Leaderboard, dan distribusi reward."
        status="Read-Only"
        actions={
          <Link
            href="/management/reports"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Buka Laporan &amp; Ekspor
          </Link>
        }
      />

      {result.error || !result.data ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          {result.error ?? 'Data eksekutif tidak tersedia.'}
        </div>
      ) : (
        <>
          <section
            className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-4"
            aria-label="Ringkasan eksekutif"
          >
            <MetricCard
              label="Peserta Eligible"
              value={String(result.data.metrics.eligibleParticipants)}
              detail="Membership eligible"
            />
            <MetricCard
              label="Total Submission"
              value={String(result.data.metrics.totalSubmissions)}
              detail="Hasil filter berjalan"
            />
            <MetricCard
              label="Approval Rate"
              value={`${result.data.metrics.approvalRate}%`}
              detail="Approved ÷ submission"
              accent="success"
            />
            <MetricCard
              label="Poin Terverifikasi"
              value={String(result.data.metrics.totalAwardedPoints)}
              detail="Jumlah delta ledger"
              accent="gold"
            />
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Perbandingan Region Area 3</CardTitle>
              </CardHeader>
              <CardContent>
                <ComparisonBarChart
                  title="Perbandingan poin ledger antar region Area 3"
                  data={result.data.regionalPoints}
                  tone="gold"
                  emptyMessage="Belum ada poin regional untuk ditampilkan."
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Ringkasan Master Leaderboard</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {leaderboard.entries.length ? (
                  <ol className="space-y-2">
                    {leaderboard.entries.slice(0, 5).map((row) => (
                      <li
                        key={row.user_id}
                        className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border px-3 py-2.5"
                      >
                        <span className="font-mono text-xs font-semibold">
                          #{row.rank_position}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{row.full_name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {row.region_name}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums">
                          {row.total_points} poin
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Belum ada peringkat terverifikasi pada Point Ledger.
                  </p>
                )}

                <div className="border-t border-border pt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Reward ditugaskan</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {result.data.metrics.rewardAssignments}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Sudah didistribusi</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {result.data.metrics.rewardedDelivered}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Menunggu review</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {result.data.metrics.pendingSubmissions}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
