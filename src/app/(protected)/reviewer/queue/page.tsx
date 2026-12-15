import { ArrowLeft, CheckSquare, ClipboardCheck, Search } from 'lucide-react';
import Link from 'next/link';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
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
import { cn } from '@/lib/utils';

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
    <ContentContainer variant="wide" className="space-y-6">
      <PageHeader
        eyebrow="Control Center"
        breadcrumbs={[{ label: 'Ringkasan', href: '/reviewer' }, { label: 'Pusat Persetujuan' }]}
        title="Pusat Persetujuan Pengajuan"
        description="Periksa klaim, bukti aktivitas, serta poin terhitung secara berdampingan tanpa berpindah halaman."
        status={`${result.counts.pending} Menunggu`}
        statusVariant={result.counts.pending > 0 ? 'gold' : 'success'}
      />

      {result.error ? (
        <StateBanner tone="error" description={`Antrean tidak dapat dimuat. ${result.error}`} />
      ) : null}

      {/* Status Group Tabs */}
      <nav aria-label="Filter status antrean" className="flex flex-wrap gap-2">
        {(
          [
            { id: 'pending', label: `Menunggu Review (${result.counts.pending})` },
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
                'inline-flex min-h-10 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors',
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

      {/* Search & Scoped Filters */}
      <FilterBar
        action="/reviewer/queue"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto]"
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

      {result.data.length > 0 || detailResult.data ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(330px,0.9fr)_minmax(0,1.25fr)] lg:items-start">
          {/* Left Queue Pane (hidden on mobile when inspecting a selected item) */}
          <div className={cn('space-y-4', hasExplicitSelection ? 'hidden lg:block' : 'block')}>
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-border/80 py-3.5">
                <CardTitle className="text-base">
                  Daftar Pengajuan ({result.counts.total})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {result.data.length > 0 ? (
                  <div className="divide-y divide-border/80">
                    {result.data.map((row) => {
                      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                      const region = Array.isArray(row.regions) ? row.regions[0] : row.regions;
                      const activity = Array.isArray(row.activities)
                        ? row.activities[0]
                        : row.activities;
                      const category = activity
                        ? Array.isArray(activity.categories)
                          ? activity.categories[0]
                          : activity.categories
                        : null;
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
                                ? `+${row.awarded_points} poin`
                                : `Est. ${row.claimed_points}`}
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
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              Dikirim {formatJakartaDateTime(row.submitted_at)}
                            </p>
                          ) : null}
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <p className="p-6 text-center text-xs text-muted-foreground">
                    Tidak ada antrean tersisa pada tab ini.
                  </p>
                )}
              </CardContent>
            </Card>

            {result.totalPages > 1 ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs">
                <span className="text-muted-foreground">
                  Halaman {result.page} dari {result.totalPages}
                </span>
                <div className="flex gap-2">
                  {result.page > 1 ? (
                    <Link
                      href={buildQueueUrl({ page: result.page - 1, selected: null })}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Sebelumnya
                    </Link>
                  ) : null}
                  {result.page < result.totalPages ? (
                    <Link
                      href={buildQueueUrl({ page: result.page + 1, selected: null })}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Berikutnya
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* Right Sticky Detail Inspector Pane */}
          <div
            className={cn(
              'space-y-4 lg:sticky lg:top-20',
              hasExplicitSelection ? 'block' : 'hidden lg:block',
            )}
          >
            {hasExplicitSelection ? (
              <div className="lg:hidden">
                <Link
                  href={buildQueueUrl({ selected: null })}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kembali ke Daftar Antrean</span>
                </Link>
              </div>
            ) : null}

            {detailResult.data ? (
              <SubmissionDetailPanel
                key={detailResult.data.id}
                submission={detailResult.data}
                reviewerId={reviewer.id}
                nextHref={nextHref}
                idempotencyKey={crypto.randomUUID()}
              />
            ) : (
              <EmptyState
                icon={CheckSquare}
                title="Pilih pengajuan untuk diperiksa"
                description="Klik salah satu entri di daftar antrean untuk melihat detail bukti dan membuat keputusan."
              />
            )}
          </div>
        </div>
      ) : (
        <EmptyState
          icon={ClipboardCheck}
          title="Antrean Kosong"
          description="Tidak ada pengajuan yang cocok dengan tab status dan filter wilayah Anda."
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
