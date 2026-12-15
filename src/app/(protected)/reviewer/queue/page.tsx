import { ClipboardCheck } from 'lucide-react';
import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getReviewerQueue } from '@/features/governance/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function ReviewerQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ region?: string; category?: string }>;
}) {
  await requireWorkspaceAccess('/reviewer/queue');
  const filters = await searchParams;
  const result = await getReviewerQueue(filters.region || undefined, filters.category || undefined);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Review Center"
        breadcrumbs={[{ label: 'Ringkasan', href: '/reviewer' }, { label: 'Antrean Review' }]}
        title="Antrean Pengajuan"
        description="Tinjau pengajuan dalam batas region atau tim yang ditugaskan kepada Anda."
      />

      {result.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Antrean tidak dapat dimuat. {result.error}
        </div>
      ) : null}

      <form
        action="/reviewer/queue"
        className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]"
      >
        <div className="space-y-1.5">
          <label htmlFor="region" className="text-xs font-medium text-muted-foreground">
            Filter Region
          </label>
          <select
            id="region"
            name="region"
            defaultValue={filters.region ?? ''}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Semua Region Scope</option>
            {result.regions.map((reg) => (
              <option key={reg.id} value={reg.id}>
                {reg.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="category" className="text-xs font-medium text-muted-foreground">
            Filter Kategori
          </label>
          <select
            id="category"
            name="category"
            defaultValue={filters.category ?? ''}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Semua Kategori</option>
            {result.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="min-h-11 flex-1 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground lg:flex-none"
          >
            Terapkan Filter
          </button>
          {filters.region || filters.category ? (
            <Link
              href="/reviewer/queue"
              className="inline-flex min-h-11 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
            >
              Reset
            </Link>
          ) : null}
        </div>
      </form>

      {result.data.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Daftar Pengajuan ({result.data.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {result.data.map((row) => {
                const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                const campaign = Array.isArray(row.campaigns) ? row.campaigns[0] : row.campaigns;
                const region = Array.isArray(row.regions) ? row.regions[0] : row.regions;
                const activity = Array.isArray(row.activities) ? row.activities[0] : row.activities;
                const category = activity
                  ? Array.isArray(activity.categories)
                    ? activity.categories[0]
                    : activity.categories
                  : null;
                return (
                  <Link
                    key={row.id}
                    href={`/reviewer/queue/${row.id}`}
                    className="grid min-h-20 gap-3 px-4 py-4 hover:bg-muted/40 sm:grid-cols-[minmax(0,1fr)_auto_110px] sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{row.title}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {profile?.full_name ?? 'Peserta'} ({profile?.employee_code ?? '—'}) ·{' '}
                        {region?.name ?? 'Region'} · {category?.name ?? 'Kategori'} ·{' '}
                        {campaign?.title ?? 'Campaign'}
                      </p>
                      {row.submitted_at ? (
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                          Dikirim: {formatJakartaDateTime(row.submitted_at)}
                        </p>
                      ) : null}
                    </div>
                    <div className="justify-self-start">
                      <StatusBadge status={row.status} />
                    </div>
                    <p className="font-mono text-sm font-semibold tabular-nums sm:text-right">
                      Est. {row.claimed_points}
                    </p>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={ClipboardCheck}
          title="Antrean Kosong"
          description="Tidak ada pengajuan menunggu review pada filter dan scope wilayah Anda."
        />
      )}
    </div>
  );
}
