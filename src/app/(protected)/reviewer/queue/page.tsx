import { ArrowLeft, CheckSquare, ClipboardCheck, Search } from 'lucide-react';
import Link from 'next/link';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { TablePagination } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input, Label, Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getReviewerQueue, getSubmissionReviewDetail } from '@/features/governance/server';
import { SubmissionDetailPanel } from '@/features/reviews/components/submission-detail-panel';
import { formatJakartaDateTime } from '@/lib/time/jakarta';
import { cn, formatPoints, unwrapRelation } from '@/lib/utils';

export const dynamic = 'force-dynamic';

type QueueStatusGroup = 'pending' | 'revision' | 'completed';

export default async function ReviewerQueuePage({
  searchParams,
}: {
  searchParams: Promise<{
    region?: string;
    category?: string;
    campaign?: string;
    status?: string;
    q?: string;
    page?: string;
    selected?: string;
  }>;
}) {
  const reviewer = await requireWorkspaceAccess('/reviewer/queue');
  const params = await searchParams;
  const statusGroup: QueueStatusGroup =
    params.status === 'revision' || params.status === 'completed' ? params.status : 'pending';
  const currentPage = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);

  const result = await getReviewerQueue({
    regionId: params.region || undefined,
    categoryId: params.category || undefined,
    campaignId: params.campaign || undefined,
    statusGroup,
    q: params.q || undefined,
    page: currentPage,
    pageSize: 15,
  });

  const explicitSelectedId = params.selected?.trim() || undefined;
  const activeSelectedId = explicitSelectedId ?? result.data[0]?.id;
  const detailResult = activeSelectedId
    ? await getSubmissionReviewDetail(activeSelectedId)
    : { data: null, error: null };

  const currentIdx = result.data.findIndex((row) => row.id === activeSelectedId);
  const nextRow =
    currentIdx >= 0
      ? (result.data[currentIdx + 1] ?? (currentIdx > 0 ? result.data[0] : undefined))
      : result.data[0];

  function buildQueueUrl(overrides: {
    status?: QueueStatusGroup;
    page?: number;
    selected?: string | null;
  }) {
    const query = new URLSearchParams();
    const nextStatus = overrides.status ?? statusGroup;
    if (nextStatus !== 'pending') query.set('status', nextStatus);
    if (params.region) query.set('region', params.region);
    if (params.category) query.set('category', params.category);
    if (params.campaign) query.set('campaign', params.campaign);
    if (params.q) query.set('q', params.q);
    const nextPage = overrides.page ?? result.page;
    if (nextPage > 1) query.set('page', String(nextPage));
    const nextSelected =
      overrides.selected === null ? undefined : (overrides.selected ?? explicitSelectedId);
    if (nextSelected) query.set('selected', nextSelected);
    const qs = query.toString();
    return qs ? `/reviewer/queue?${qs}` : '/reviewer/queue';
  }

  const nextHref =
    nextRow && nextRow.id !== activeSelectedId
      ? buildQueueUrl({ selected: nextRow.id })
      : buildQueueUrl({ selected: null });

  const hasActiveFilters = Boolean(params.region || params.category || params.campaign || params.q);
  const hasExplicitSelection = Boolean(explicitSelectedId && detailResult.data);

  return (
    <ContentContainer variant="wide" className="space-y-5">
      <PageHeader
        eyebrow="Verifikasi Pencapaian"
        breadcrumbs={[{ label: 'Beranda', href: '/home' }, { label: 'Pengajuan' }]}
        title="Pengajuan Peserta"
        description="Periksa pengajuan, bukti aktivitas, dan hasil verifikasi poin dalam satu tampilan."
        status={
          result.counts.pending > 0 ? `${result.counts.pending} Antrean Baru` : 'Antrean Bersih'
        }
        statusVariant={result.counts.pending > 0 ? 'gold' : 'success'}
      />

      {result.error ? (
        <StateBanner tone="error" description={`Antrean tidak dapat dimuat. ${result.error}`} />
      ) : null}

      {/* Status Group Tabs */}
      <nav aria-label="Filter status antrean" className="flex flex-wrap gap-2">
        {(
          [
            { id: 'pending', label: `Menunggu Verifikasi (${result.counts.pending})` },
            { id: 'revision', label: `Perlu Revisi (${result.counts.revision})` },
            { id: 'completed', label: `Selesai (${result.counts.completed})` },
          ] as const
        ).map((tab) => {
          const active = statusGroup === tab.id;
          return (
            <Link
              key={tab.id}
              href={buildQueueUrl({ status: tab.id, page: 1, selected: null })}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors md:min-h-10',
                active
                  ? 'border-primary/30 bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:bg-muted/70',
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {/* Responsive Filter Bar (compact toggle on small viewports to prioritize queue cards) */}
      <details
        open
        className="group rounded-xl border border-border bg-card shadow-[var(--surface-shadow)]"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-2.5 text-xs font-semibold text-foreground md:hidden">
          <span>Saring Antrean {hasActiveFilters ? '(Filter Aktif)' : ''}</span>
          <span className="text-muted-foreground group-open:hidden">Buka</span>
          <span className="hidden text-muted-foreground group-open:inline">Tutup</span>
        </summary>
        <FilterBar
          key={`${statusGroup}:${params.q ?? ''}:${params.campaign ?? ''}:${params.region ?? ''}:${params.category ?? ''}`}
          action="/reviewer/queue"
          className="grid gap-3 border-0 shadow-none sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto]"
        >
          {statusGroup !== 'pending' ? (
            <input type="hidden" name="status" value={statusGroup} />
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="queue-q" className="text-xs text-muted-foreground">
              Cari Peserta atau Klaim
            </Label>
            <Input
              id="queue-q"
              name="q"
              defaultValue={params.q ?? ''}
              placeholder="Nama peserta, kode, atau judul..."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="campaign" className="text-xs text-muted-foreground">
              Kompetisi
            </Label>
            <Select id="campaign" name="campaign" defaultValue={params.campaign ?? ''}>
              <option value="">Semua Kompetisi</option>
              {result.campaigns.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  {camp.title}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="region" className="text-xs text-muted-foreground">
              Wilayah Kerja
            </Label>
            <Select id="region" name="region" defaultValue={params.region ?? ''}>
              <option value="">Semua Wilayah Terotorisasi</option>
              {result.regions.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {reg.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="category" className="text-xs text-muted-foreground">
              Kategori
            </Label>
            <Select id="category" name="category" defaultValue={params.category ?? ''}>
              <option value="">Semua Kategori</option>
              {result.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-end gap-2">
            <Button type="submit" size="lg" className="flex-1 lg:flex-none">
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Filter</span>
            </Button>
            {hasActiveFilters ? (
              <Link
                href={
                  statusGroup === 'pending'
                    ? '/reviewer/queue'
                    : `/reviewer/queue?status=${statusGroup}`
                }
                className={buttonVariants({ variant: 'outline', size: 'lg' })}
              >
                Reset
              </Link>
            ) : null}
          </div>
        </FilterBar>
      </details>

      {result.data.length > 0 || detailResult.data ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(320px,0.88fr)_minmax(0,1.25fr)] lg:items-start">
          {/* Left Queue Pane: independently scrollable on desktop */}
          <div
            className={cn(
              'space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1',
              hasExplicitSelection ? 'hidden lg:block' : 'block',
            )}
          >
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-border/80 py-3.5">
                <CardTitle className="text-base">Daftar Antrean</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {result.data.length > 0 ? (
                  <div className="divide-y divide-border/80">
                    {result.data.map((row) => {
                      const profile = unwrapRelation(row.profiles);
                      const region = unwrapRelation(row.regions);
                      const activity = unwrapRelation(row.activities);
                      const category = activity ? unwrapRelation(activity.categories) : undefined;
                      const isSelected = row.id === activeSelectedId;

                      return (
                        <Link
                          key={row.id}
                          href={buildQueueUrl({ selected: row.id })}
                          aria-current={isSelected ? 'true' : undefined}
                          className={cn(
                            'block space-y-2 px-4 py-3.5 transition-colors hover:bg-muted/45',
                            isSelected &&
                              'border-l-[3px] border-l-primary bg-primary/5 dark:border-l-brand-gold dark:bg-elevated/80',
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold leading-5 text-foreground">
                              {row.title}
                            </p>
                            <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                              {row.status === 'approved'
                                ? `+${formatPoints(row.awarded_points)} poin`
                                : `Est. ${formatPoints(row.claimed_points)}`}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>
                              {profile?.full_name ?? 'Peserta'} · {region?.name ?? 'Wilayah'}
                              {category?.name ? ` · ${category.name}` : ''}
                            </span>
                            <StatusBadge status={row.status} />
                          </div>

                          {row.submitted_at ? (
                            <p className="text-xs text-muted-foreground tabular-nums">
                              Dikirim{' '}
                              {formatJakartaDateTime(row.submitted_at, reviewer.preferredLocale)}
                            </p>
                          ) : null}
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-4">
                    <EmptyState
                      icon={ClipboardCheck}
                      illustration="empty-queue"
                      title="Tidak ada antrean tersisa"
                      description="Seluruh entri pada filter tab ini telah selesai diperiksa."
                    />
                  </div>
                )}
              </CardContent>
              <TablePagination
                page={result.page}
                totalPages={result.totalPages}
                prevHref={buildQueueUrl({ page: result.page - 1, selected: null })}
                nextHref={buildQueueUrl({ page: result.page + 1, selected: null })}
              />
            </Card>
          </div>

          {/* Right Sticky Detail Inspector Pane */}
          <div
            className={cn(
              'space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1',
              hasExplicitSelection ? 'block' : 'hidden lg:block',
            )}
          >
            {hasExplicitSelection ? (
              <div className="lg:hidden">
                <Link
                  href={buildQueueUrl({ selected: null })}
                  className={buttonVariants({ variant: 'outline', size: 'default' })}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Kembali ke Daftar Antrean</span>
                </Link>
              </div>
            ) : null}

            {detailResult.error ? (
              <StateBanner tone="error" description={detailResult.error} />
            ) : detailResult.data ? (
              <SubmissionDetailPanel
                key={detailResult.data.id}
                submission={detailResult.data}
                reviewerId={reviewer.id}
                nextHref={nextHref}
                idempotencyKey={crypto.randomUUID()}
                serverNowMs={detailResult.serverNowMs}
              />
            ) : (
              <EmptyState
                icon={CheckSquare}
                illustration="empty-queue"
                title="Pilih pengajuan untuk diperiksa"
                description="Klik salah satu entri di daftar antrean untuk melihat detail bukti dan membuat keputusan."
              />
            )}
          </div>
        </div>
      ) : (
        <EmptyState
          icon={ClipboardCheck}
          illustration={hasActiveFilters ? 'empty-filter' : 'empty-queue'}
          title={hasActiveFilters ? 'Antrean Tidak Ditemukan' : 'Semua Klaim Telah Terverifikasi'}
          description={
            hasActiveFilters
              ? 'Tidak ada pengajuan yang cocok dengan filter pencarian Anda.'
              : 'Belum ada klaim tertunda pada tab status dan wilayah kerja ini.'
          }
          action={
            hasActiveFilters ? (
              <Link href="/reviewer/queue" className={buttonVariants({ variant: 'outline' })}>
                Tampilkan Semua Antrean
              </Link>
            ) : undefined
          }
        />
      )}
    </ContentContainer>
  );
}
