import { Activity, CheckCircle2, Clock3, FileSpreadsheet, Trophy } from 'lucide-react';
import Link from 'next/link';

import { RegionalAccentMark } from '@/components/arena/illustrations';
import { ComparisonBarChart } from '@/components/charts/comparison-bar-chart';
import { ControlSubnav } from '@/components/layout/control-subnav';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { DataTable, type DataTableColumn, TablePagination } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input, Label, Select } from '@/components/ui/input';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { SectionHeader } from '@/components/ui/section-header';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import type { getReportingData, RegionBreakdownRow } from '@/features/reporting/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';
import { formatPoints, unwrapRelation } from '@/lib/utils';

interface ReportingDashboardProps {
  basePath: '/admin' | '/management';
  result: Awaited<ReturnType<typeof getReportingData>>;
}

export function ReportingDashboard({ basePath, result }: ReportingDashboardProps) {
  const headerEyebrow =
    basePath === '/management' ? 'Laporan Eksekutif (Baca-Saja)' : 'Administrasi Laporan';

  if (result.error || !result.data) {
    return (
      <ContentContainer variant="wide" className="space-y-6">
        <PageHeader
          eyebrow={headerEyebrow}
          breadcrumbs={[{ label: 'Ringkasan', href: basePath }, { label: 'Laporan' }]}
          title="Laporan Kinerja Area 3"
          actions={
            <Link href={`${basePath}/reports`} className={buttonVariants({ variant: 'outline' })}>
              Reset Filter Laporan
            </Link>
          }
        />
        <StateBanner tone="error" description={result.error ?? 'Data laporan tidak tersedia.'} />
      </ContentContainer>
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

  const hasActiveFilters = Boolean(
    data.filters.campaignId ||
    data.filters.regionId ||
    data.filters.categoryId ||
    data.filters.status ||
    data.filters.dateFrom ||
    data.filters.dateTo,
  );

  function buildPageUrl(nextPage: number) {
    const query = new URLSearchParams(exportQuery);
    if (nextPage > 1) query.set('page', String(nextPage));
    const qs = query.toString();
    return qs ? `${basePath}/reports?${qs}` : `${basePath}/reports`;
  }

  type ReportRow = (typeof data.submissions)[number];

  function resolveRelationNames(row: ReportRow) {
    const camp = unwrapRelation(row.campaigns);
    const reg = unwrapRelation(row.regions);
    const act = unwrapRelation(row.activities);
    const cat = act ? unwrapRelation(act.categories) : undefined;
    return {
      campaignTitle: camp?.title ?? '—',
      regionName: reg?.name ?? '—',
      categoryName: cat?.name ?? '—',
      activityName: act?.name ?? row.title ?? '—',
    };
  }

  const columns: DataTableColumn<ReportRow>[] = [
    {
      key: 'title',
      header: 'Aktivitas & Klaim',
      render: (row) => {
        const rel = resolveRelationNames(row);
        return (
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{row.title || rel.activityName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {rel.campaignTitle} · {rel.categoryName}
            </p>
          </div>
        );
      },
    },
    {
      key: 'region',
      header: 'Wilayah',
      render: (row) => {
        const regName = resolveRelationNames(row).regionName;
        return (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <RegionalAccentMark regionName={regName} />
            <span>{regName}</span>
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'submitted_at',
      header: 'Dikirim (WIB)',
      render: (row) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {row.submitted_at ? formatJakartaDateTime(row.submitted_at) : '—'}
        </span>
      ),
    },
    {
      key: 'claimed',
      header: 'Estimasi',
      align: 'right',
      render: (row) => <span className="tabular-nums">{formatPoints(row.claimed_points)}</span>,
    },
    {
      key: 'awarded',
      header: 'Poin Resmi',
      align: 'right',
      render: (row) => (
        <span className="font-semibold tabular-nums text-foreground">
          {formatPoints(row.awarded_points)}
        </span>
      ),
    },
  ];

  const regionColumns: DataTableColumn<RegionBreakdownRow>[] = [
    {
      key: 'region',
      header: 'Wilayah Area 3',
      render: (row) => (
        <span className="inline-flex items-center gap-2 font-semibold text-foreground">
          <RegionalAccentMark regionName={row.name} />
          <span>{row.name}</span>
        </span>
      ),
    },
    {
      key: 'eligible',
      header: 'Eligible',
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.eligibleCount}</span>,
    },
    {
      key: 'submitting',
      header: 'Aktif (% Partisipasi)',
      align: 'right',
      render: (row) => {
        const pct =
          row.eligibleCount > 0
            ? Math.min(100, Math.round((row.submittingUsers / row.eligibleCount) * 100))
            : 0;
        return (
          <span className="tabular-nums">
            {row.submittingUsers} <span className="text-xs text-muted-foreground">({pct}%)</span>
          </span>
        );
      },
    },
    {
      key: 'approved',
      header: 'Disetujui',
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.approvedCount}</span>,
    },
    {
      key: 'points',
      header: 'Total Poin Resmi',
      align: 'right',
      render: (row) => (
        <span className="font-semibold tabular-nums text-foreground">
          {formatPoints(row.points)}
        </span>
      ),
    },
  ];

  return (
    <ContentContainer variant="wide" className="space-y-7">
      <PageHeader
        eyebrow={headerEyebrow}
        breadcrumbs={[{ label: 'Beranda', href: '/home' }, { label: 'Laporan' }]}
        title="Laporan Kinerja & Operasi Area 3"
        description="Analisis partisipasi, laju persetujuan, kinerja wilayah, dan ekspor CSV aman sesuai filter aktif."
        status={basePath === '/management' ? 'Akses Baca-Saja' : undefined}
        statusVariant="navy"
        actions={
          <div className="flex flex-wrap gap-2">
            {basePath === '/admin' ? (
              <Link href="/admin/audit" className={buttonVariants({ variant: 'outline' })}>
                Jejak Audit &amp; Koreksi
              </Link>
            ) : null}
            <a
              href={
                exportQuery.toString()
                  ? `/api/reports/submissions?${exportQuery.toString()}`
                  : '/api/reports/submissions'
              }
              download
              className={buttonVariants({ size: 'default' })}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>Ekspor CSV Aman</span>
            </a>
          </div>
        }
      />

      {basePath === '/admin' ? (
        <ControlSubnav
          items={[
            { label: 'Laporan Area 3', href: '/admin/reports', active: true },
            { label: 'Jejak Audit & Koreksi Poin', href: '/admin/audit', active: false },
          ]}
        />
      ) : null}

      <details
        open
        className="group rounded-xl border border-border bg-card shadow-[var(--surface-shadow)]"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-2.5 text-xs font-semibold text-foreground md:hidden">
          <span>Filter Laporan {hasActiveFilters ? '(Aktif)' : ''}</span>
          <span className="text-muted-foreground group-open:hidden">Buka</span>
          <span className="hidden text-muted-foreground group-open:inline">Tutup</span>
        </summary>
        <FilterBar
          key={`${data.filters.campaignId ?? ''}:${data.filters.regionId ?? ''}:${data.filters.categoryId ?? ''}:${data.filters.status ?? ''}:${data.filters.dateFrom ?? ''}:${data.filters.dateTo ?? ''}`}
          action={`${basePath}/reports`}
          className="grid gap-3 border-0 shadow-none sm:grid-cols-2 lg:grid-cols-6 [&>*]:min-w-0"
        >
          <div className="space-y-1.5">
            <Label htmlFor="campaign" className="text-xs text-muted-foreground">
              Kompetisi
            </Label>
            <Select id="campaign" name="campaign" defaultValue={data.filters.campaignId ?? ''}>
              <option value="">Semua Kompetisi</option>
              {data.campaignOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="region" className="text-xs text-muted-foreground">
              Wilayah
            </Label>
            <Select id="region" name="region" defaultValue={data.filters.regionId ?? ''}>
              <option value="">Semua Wilayah</option>
              {data.regionOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="category" className="text-xs text-muted-foreground">
              Kategori
            </Label>
            <Select id="category" name="category" defaultValue={data.filters.categoryId ?? ''}>
              <option value="">Semua Kategori</option>
              {data.categoryOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="status" className="text-xs text-muted-foreground">
              Status Klaim
            </Label>
            <Select id="status" name="status" defaultValue={data.filters.status ?? ''}>
              <option value="">Semua Status</option>
              <option value="submitted">Menunggu verifikasi</option>
              <option value="under_review">Dalam review</option>
              <option value="approved">Disetujui</option>
              <option value="rejected">Ditolak</option>
              <option value="revision_requested">Perlu revisi</option>
              <option value="withdrawn">Dibatalkan</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dateFrom" className="text-xs text-muted-foreground">
              Dari tanggal (WIB)
            </Label>
            <Input
              id="dateFrom"
              name="dateFrom"
              type="date"
              defaultValue={data.filters.dateFrom ?? ''}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dateTo" className="text-xs text-muted-foreground">
              Sampai tanggal (WIB)
            </Label>
            <Input id="dateTo" name="dateTo" type="date" defaultValue={data.filters.dateTo ?? ''} />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2 lg:col-span-6">
            {hasActiveFilters ? (
              <Link href={`${basePath}/reports`} className={buttonVariants({ variant: 'outline' })}>
                Reset Filter
              </Link>
            ) : null}
            <Button type="submit" size="lg">
              Terapkan Filter Laporan
            </Button>
          </div>
        </FilterBar>
      </details>

      {data.filters.status ? (
        <StateBanner
          tone="info"
          description="Filter status menyaring daftar & metrik pengajuan, sementara total Poin Terverifikasi serta grafik dihitung dari catatan poin resmi dalam cakupan kompetisi, wilayah, kategori, dan tanggal."
        />
      ) : null}

      {/* Primary KPIs + Clear Operational Summary Strip */}
      <section aria-label="Metrik laporan utama" className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 min-[360px]:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Tingkat Partisipasi"
            value={`${data.metrics.participationRate}%`}
            detail={`Aktif dari ${data.metrics.eligibleCampaignMemberships} keikutsertaan eligible (${data.metrics.eligibleParticipants} unik)`}
            icon={Activity}
            accent="navy"
          />
          <MetricCard
            label="Tingkat Persetujuan"
            value={`${data.metrics.approvalRate}%`}
            detail={`${data.metrics.approvedSubmissions} disetujui dari ${data.metrics.decidedSubmissions} keputusan`}
            icon={CheckCircle2}
            accent="success"
          />
          <MetricCard
            label="Beban Antrean Review"
            value={String(data.metrics.pendingSubmissions)}
            detail={`${data.metrics.revisionRequestedSubmissions} klaim menunggu revisi`}
            icon={Clock3}
          />
          <MetricCard
            label="Poin Terverifikasi"
            value={formatPoints(data.metrics.totalAwardedPoints)}
            detail={
              data.metrics.averageTurnaroundHours !== null
                ? `Rata-rata review: ${data.metrics.averageTurnaroundHours} jam`
                : 'Belum ada review selesai'
            }
            icon={Trophy}
            accent="gold"
          />
        </div>

        <Card variant="subtle" className="px-4 py-3.5 sm:px-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Total Pengajuan</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
                {formatPoints(data.metrics.totalSubmissions)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Disetujui</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-success">
                {formatPoints(data.metrics.approvedSubmissions)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Ditolak</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
                {formatPoints(data.metrics.rejectedSubmissions)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Reward Terkirim</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
                {data.metrics.rewardedDelivered} / {data.metrics.rewardAssignments}
              </p>
            </div>
          </div>
        </Card>
      </section>

      {/* Regional & Category Comparisons */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Poin Terverifikasi per Wilayah</CardTitle>
          </CardHeader>
          <CardContent className="min-w-0">
            <ComparisonBarChart
              title="Perbandingan poin resmi antar wilayah Area 3"
              data={data.regionalPoints}
              tone="navy"
              emptyMessage="Belum ada poin tercatat pada filter ini."
            />
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Poin Terverifikasi per Kategori</CardTitle>
          </CardHeader>
          <CardContent className="min-w-0">
            <ComparisonBarChart
              title="Perbandingan poin resmi per kategori"
              data={data.categoryPoints}
              tone="success"
              emptyMessage="Belum ada poin kategori pada filter ini."
            />
          </CardContent>
        </Card>
      </div>

      {/* Regional Participation Breakdown Table */}
      <section aria-label="Partisipasi per wilayah" className="space-y-3.5">
        <SectionHeader
          title="Ringkasan Partisipasi per Wilayah"
          description="Perbandingan peserta eligible, persentase keaktifan, klaim disetujui, dan total poin resmi."
        />
        <Card className="overflow-hidden">
          <DataTable
            rows={data.regionBreakdown}
            rowKey={(row) => row.id}
            columns={regionColumns}
            caption="Tabel ringkasan performa per wilayah Area 3"
            emptyState={
              <EmptyState
                icon={Activity}
                illustration="empty-chart"
                title="Data wilayah tidak ditemukan"
                description="Belum ada data regional yang sesuai dengan filter laporan aktif."
                className="m-4"
              />
            }
            renderMobileCard={(row) => {
              const pct =
                row.eligibleCount > 0
                  ? Math.min(100, Math.round((row.submittingUsers / row.eligibleCount) * 100))
                  : 0;
              return (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <RegionalAccentMark regionName={row.name} />
                      <span>{row.name}</span>
                    </span>
                    <span className="text-sm font-bold tabular-nums text-foreground">
                      {formatPoints(row.points)} poin
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {row.submittingUsers} pengaju aktif dari {row.eligibleCount} eligible ({pct}%) ·{' '}
                    {row.approvedCount} disetujui
                  </p>
                </div>
              );
            }}
          />
        </Card>
      </section>

      {/* Submissions Detail Table */}
      <section aria-label="Rincian pengajuan" className="space-y-3.5">
        <SectionHeader
          title={`Rincian Pengajuan (${formatPoints(data.metrics.totalSubmissions)})`}
          description={`Menampilkan ${data.submissions.length} dari ${formatPoints(data.metrics.totalSubmissions)} entri pengajuan sesuai filter aktif.`}
        />

        {data.submissions.length ? (
          <Card className="overflow-hidden">
            <DataTable
              rows={data.submissions}
              rowKey={(row) => row.id}
              columns={columns}
              minWidthClassName="min-w-[680px]"
              caption="Tabel rincian pengajuan laporan Area 3"
              renderMobileCard={(row) => {
                const rel = resolveRelationNames(row);
                return (
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {row.title || rel.activityName}
                      </span>
                      <StatusBadge status={row.status} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {rel.campaignTitle} · {rel.regionName} · {rel.categoryName}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {row.submitted_at ? formatJakartaDateTime(row.submitted_at) : '—'} · Estimasi{' '}
                      {formatPoints(row.claimed_points)} · Resmi {formatPoints(row.awarded_points)}{' '}
                      poin
                    </p>
                  </div>
                );
              }}
            />
            <TablePagination
              page={data.page}
              totalPages={data.totalPages}
              prevHref={buildPageUrl(data.page - 1)}
              nextHref={buildPageUrl(data.page + 1)}
              summaryText={`Halaman ${data.page} dari ${data.totalPages}`}
            />
          </Card>
        ) : (
          <EmptyState
            icon={FileSpreadsheet}
            illustration="empty-filter"
            title="Tidak ada pengajuan pada filter ini"
            description="Ubah rentang tanggal, wilayah, kategori, atau status untuk menampilkan data."
            action={
              hasActiveFilters ? (
                <Link
                  href={`${basePath}/reports`}
                  className={buttonVariants({ variant: 'outline' })}
                >
                  Reset Filter Laporan
                </Link>
              ) : undefined
            }
          />
        )}
      </section>
    </ContentContainer>
  );
}
