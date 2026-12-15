import { ComparisonBarChart } from '@/components/charts/comparison-bar-chart';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import type { getReportingData } from '@/features/reporting/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

interface ReportingDashboardProps {
  basePath: '/admin' | '/management';
  result: Awaited<ReturnType<typeof getReportingData>>;
}

export function ReportingDashboard({ basePath, result }: ReportingDashboardProps) {
  if (result.error || !result.data) {
    return (
      <div>
        <PageHeader eyebrow="Laporan" title="Laporan Kinerja" />
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          {result.error ?? 'Data laporan tidak tersedia.'}
        </div>
      </div>
    );
  }

  const { data } = result;
  const exportQuery = new URLSearchParams();
  if (data.filters.campaignId) exportQuery.set('campaign', data.filters.campaignId);
  if (data.filters.regionId) exportQuery.set('region', data.filters.regionId);
  if (data.filters.categoryId) exportQuery.set('category', data.filters.categoryId);
  if (data.filters.status) exportQuery.set('status', data.filters.status);
  if (data.filters.dateFrom) exportQuery.set('dateFrom', data.filters.dateFrom);
  if (data.filters.dateTo) exportQuery.set('dateTo', data.filters.dateTo);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          basePath === '/management' ? 'Laporan Eksekutif (Read-Only)' : 'Laporan Operasional'
        }
        breadcrumbs={[{ label: 'Ringkasan', href: basePath }, { label: 'Laporan' }]}
        title="Kinerja &amp; Operasi Area 3"
        description="Metrik dihitung dari tabel submission, point_ledger, campaign_participants, dan reward_awards (maks. 500 entri terbaru per kueri). Ekspor CSV dilindungi anti-formula injection dan bebas bukti privat."
        actions={
          <a
            href={`/api/reports/submissions?${exportQuery.toString()}`}
            download
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Ekspor CSV Aman
          </a>
        }
      />

      <form
        action={`${basePath}/reports`}
        className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="space-y-1">
          <label htmlFor="campaign" className="text-xs font-medium text-muted-foreground">
            Campaign
          </label>
          <select
            id="campaign"
            name="campaign"
            defaultValue={data.filters.campaignId ?? ''}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Semua Campaign</option>
            {data.campaignOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="region" className="text-xs font-medium text-muted-foreground">
            Region
          </label>
          <select
            id="region"
            name="region"
            defaultValue={data.filters.regionId ?? ''}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Semua Region</option>
            {data.regionOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="category" className="text-xs font-medium text-muted-foreground">
            Kategori
          </label>
          <select
            id="category"
            name="category"
            defaultValue={data.filters.categoryId ?? ''}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Semua Kategori</option>
            {data.categoryOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="status" className="text-xs font-medium text-muted-foreground">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={data.filters.status ?? ''}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Semua Status</option>
            <option value="submitted">Menunggu review</option>
            <option value="under_review">Dalam review</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
            <option value="revision_requested">Perlu revisi</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="dateFrom" className="text-xs font-medium text-muted-foreground">
            Dari tanggal
          </label>
          <input
            id="dateFrom"
            name="dateFrom"
            type="date"
            defaultValue={data.filters.dateFrom ?? ''}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="dateTo" className="text-xs font-medium text-muted-foreground">
            Sampai tanggal
          </label>
          <input
            id="dateTo"
            name="dateTo"
            type="date"
            defaultValue={data.filters.dateTo ?? ''}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>

        <button
          type="submit"
          className="min-h-11 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground sm:col-span-2 lg:col-span-6"
        >
          Terapkan Filter Laporan
        </button>
      </form>

      <section
        aria-label="Metrik laporan"
        className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-4"
      >
        <MetricCard
          label="Peserta Eligible"
          value={String(data.metrics.eligibleParticipants)}
          detail="Denominator: membership eligible"
        />
        <MetricCard
          label="Partisipasi"
          value={`${data.metrics.participationRate}%`}
          detail="Peserta pengaju unik ÷ eligible"
        />
        <MetricCard
          label="Approval Rate"
          value={`${data.metrics.approvalRate}%`}
          detail="Approved ÷ seluruh submission"
          accent="success"
        />
        <MetricCard
          label="Menunggu Review"
          value={String(data.metrics.pendingSubmissions)}
          detail="Submitted + under review"
        />
        <MetricCard
          label="Poin Awarded"
          value={String(data.metrics.totalAwardedPoints)}
          detail="Jumlah ledger termasuk koreksi"
          accent="gold"
        />
        <MetricCard
          label="Waktu Review Rata-rata"
          value={`${data.metrics.averageTurnaroundHours} jam`}
          detail="Submitted → reviewed"
        />
        <MetricCard
          label="Reward Ditugaskan"
          value={String(data.metrics.rewardAssignments)}
          detail="Jumlah reward award"
        />
        <MetricCard
          label="Reward Didistribusi"
          value={String(data.metrics.rewardedDelivered)}
          detail="Status fulfilled"
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Poin per Region</CardTitle>
          </CardHeader>
          <CardContent>
            <ComparisonBarChart
              title="Perbandingan poin ledger antar region Area 3"
              data={data.regionalPoints}
              tone="gold"
              emptyMessage="Belum ada poin ledger pada filter ini."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Poin per Kategori</CardTitle>
          </CardHeader>
          <CardContent>
            <ComparisonBarChart
              title="Perbandingan poin ledger antar kategori"
              data={data.categoryPoints}
              tone="success"
              emptyMessage="Belum ada poin kategori pada filter ini."
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Rincian Submission ({data.submissions.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.submissions.length ? (
            <>
              {/* Mobile Cards */}
              <div className="divide-y divide-border md:hidden">
                {data.submissions.map((row) => {
                  const camp = Array.isArray(row.campaigns) ? row.campaigns[0] : row.campaigns;
                  const reg = Array.isArray(row.regions) ? row.regions[0] : row.regions;
                  const act = Array.isArray(row.activities) ? row.activities[0] : row.activities;
                  const cat = act
                    ? Array.isArray(act.categories)
                      ? act.categories[0]
                      : act.categories
                    : null;
                  return (
                    <div key={row.id} className="space-y-2 px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          {camp?.title ?? 'Campaign'} · {reg?.name ?? 'Region'}
                        </span>
                        <StatusBadge status={row.status} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {cat?.name ?? 'Kategori'} ·{' '}
                        {row.submitted_at ? formatJakartaDateTime(row.submitted_at) : '—'}
                      </p>
                      <p className="font-mono text-xs tabular-nums">
                        Claimed: {row.claimed_points} · Awarded: {row.awarded_points}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Campaign</th>
                      <th className="px-4 py-3 font-medium">Region</th>
                      <th className="px-4 py-3 font-medium">Kategori</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Dikirim (WIB)</th>
                      <th className="px-4 py-3 text-right font-medium">Claimed</th>
                      <th className="px-4 py-3 text-right font-medium">Awarded</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.submissions.map((row) => {
                      const camp = Array.isArray(row.campaigns) ? row.campaigns[0] : row.campaigns;
                      const reg = Array.isArray(row.regions) ? row.regions[0] : row.regions;
                      const act = Array.isArray(row.activities)
                        ? row.activities[0]
                        : row.activities;
                      const cat = act
                        ? Array.isArray(act.categories)
                          ? act.categories[0]
                          : act.categories
                        : null;
                      return (
                        <tr key={row.id}>
                          <td className="px-4 py-3 font-medium">{camp?.title ?? '—'}</td>
                          <td className="px-4 py-3 text-muted-foreground">{reg?.name ?? '—'}</td>
                          <td className="px-4 py-3 text-muted-foreground">{cat?.name ?? '—'}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={row.status} />
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                            {row.submitted_at ? formatJakartaDateTime(row.submitted_at) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {row.claimed_points}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                            {row.awarded_points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              Tidak ada submission pada filter ini.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
