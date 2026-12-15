import { Award, Medal, Trophy } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeCampaigns, getLeaderboardData } from '@/features/employee/server';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ campaign?: string; region?: string; category?: string; page?: string }>;
}) {
  const user = await requireWorkspaceAccess('/employee/leaderboard');
  const params = await searchParams;
  const currentPage = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);

  const [leaderboard, campaigns] = await Promise.all([
    getLeaderboardData({
      campaignId: params.campaign || undefined,
      regionId: params.region || undefined,
      categoryId: params.category || undefined,
    }),
    getEmployeeCampaigns(),
  ]);

  const entries = leaderboard.entries;
  const personal = entries.find(
    (row) => row.is_current_user || row.employee_code === user.employeeCode,
  );
  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedEntries = entries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeCategoryName =
    leaderboard.categories.find((c) => c.id === params.category)?.name ?? 'Master Leaderboard';

  function buildScopeUrl(nextCategoryId?: string, nextPage = 1) {
    const query = new URLSearchParams();
    if (params.campaign) query.set('campaign', params.campaign);
    if (params.region && !nextCategoryId) query.set('region', params.region);
    if (nextCategoryId) query.set('category', nextCategoryId);
    if (nextPage > 1) query.set('page', String(nextPage));
    const qs = query.toString();
    return qs ? `/employee/leaderboard?${qs}` : '/employee/leaderboard';
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Klasemen AREA 3"
        breadcrumbs={[{ label: 'Ringkasan', href: '/employee' }, { label: 'Klasemen' }]}
        title={activeCategoryName}
        description="Peringkat dihitung dari Point Ledger terverifikasi (Master Leaderboard & kategori aktif). Master Leaderboard bukan kategori pengajuan."
        status={leaderboard.source === 'live_ledger' ? 'Live Point Ledger' : 'Snapshot'}
      />

      {leaderboard.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Klasemen tidak dapat dimuat. {leaderboard.error}
        </div>
      ) : null}

      {/* Scope Tabs: Master Leaderboard + Configurable Categories */}
      <nav aria-label="Pilih cakupan leaderboard" className="flex flex-wrap gap-2">
        <Link
          href={buildScopeUrl(undefined, 1)}
          className={`inline-flex min-h-10 items-center rounded-md border px-3.5 text-sm font-medium transition-colors ${
            !params.category
              ? 'border-brand-gold/50 bg-accent text-accent-foreground'
              : 'border-border bg-card hover:bg-muted'
          }`}
        >
          Master Leaderboard
        </Link>
        {leaderboard.categories.map((cat) => (
          <Link
            key={cat.id}
            href={buildScopeUrl(cat.id, 1)}
            className={`inline-flex min-h-10 items-center rounded-md border px-3.5 text-sm font-medium transition-colors ${
              params.category === cat.id
                ? 'border-brand-gold/50 bg-accent text-accent-foreground'
                : 'border-border bg-card hover:bg-muted'
            }`}
          >
            {cat.name}
          </Link>
        ))}
      </nav>

      {/* Campaign & Regional Filters */}
      <form
        action="/employee/leaderboard"
        className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]"
      >
        {params.category ? <input type="hidden" name="category" value={params.category} /> : null}
        <div className="space-y-1.5">
          <label htmlFor="campaign" className="text-xs font-medium text-muted-foreground">
            Filter Campaign
          </label>
          <select
            id="campaign"
            name="campaign"
            defaultValue={params.campaign ?? ''}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Semua Campaign</option>
            {campaigns.data.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.title}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="region" className="text-xs font-medium text-muted-foreground">
            Filter Region (sesuai otorisasi)
          </label>
          <select
            id="region"
            name="region"
            defaultValue={params.region ?? ''}
            disabled={Boolean(params.category)}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
          >
            <option value="">Semua Region</option>
            {leaderboard.regions
              .filter((reg) => !user.regionId || reg.id === user.regionId)
              .map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))}
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            className="min-h-11 w-full rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground lg:w-auto"
          >
            Terapkan Filter
          </button>
        </div>
      </form>

      {/* Personal Rank Highlight (Always visible even beyond page 1) */}
      <div className="flex flex-col gap-2 rounded-lg border border-brand-gold/40 bg-accent/55 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent-foreground">
            Posisi Anda pada {activeCategoryName}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Aturan seri (tie-breaking): Poin tertinggi → pengajuan disetujui terbanyak → waktu
            perolehan terawal.
          </p>
        </div>
        <p className="font-mono text-lg font-bold tabular-nums shrink-0">
          {personal
            ? `#${personal.rank_position} · ${personal.total_points} poin`
            : 'Belum tercatat'}
        </p>
      </div>

      {entries.length ? (
        <div className="space-y-5">
          {/* Top-3 Podium */}
          <section aria-label="Podium 3 Besar" className="grid gap-3 md:grid-cols-3">
            {[0, 1, 2].map((idx) => {
              const row = entries[idx];
              if (!row) return null;
              const isFirst = idx === 0;
              return (
                <Card
                  key={row.user_id}
                  className={isFirst ? 'border-brand-gold/60 bg-accent/25' : undefined}
                >
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${
                          isFirst
                            ? 'border-brand-gold/50 bg-brand-navy text-brand-gold'
                            : 'border-border bg-muted text-muted-foreground'
                        }`}
                      >
                        {isFirst ? (
                          <Trophy className="h-5 w-5" />
                        ) : idx === 1 ? (
                          <Medal className="h-5 w-5" />
                        ) : (
                          <Award className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-semibold text-muted-foreground">
                          Peringkat #{row.rank_position}
                        </p>
                        <p className="truncate font-semibold">{row.full_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {row.region_name} · {row.approved_submission_count} disetujui
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xl font-bold tabular-nums">{row.total_points}</p>
                      <p className="text-[11px] text-muted-foreground">poin</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </section>

          {/* Ranking List: Mobile Cards + Desktop Table */}
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle>Daftar Peringkat Lengkap</CardTitle>
              <Badge variant="default">
                Halaman {safePage} / {totalPages}
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              {/* Mobile Cards */}
              <div className="divide-y divide-border md:hidden">
                {pagedEntries.map((row) => {
                  const highlighted =
                    row.is_current_user || row.employee_code === user.employeeCode;
                  return (
                    <div
                      key={row.user_id}
                      className={`flex items-center justify-between gap-3 px-4 py-3.5 ${
                        highlighted ? 'bg-accent/55' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-sm font-bold tabular-nums w-8 shrink-0">
                          #{row.rank_position}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{row.full_name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {row.region_name} · {row.employee_code}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-bold tabular-nums">
                          {row.total_points}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {row.approved_submission_count} disetujui
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="px-5 py-3 font-medium">Peringkat</th>
                      <th className="px-5 py-3 font-medium">Peserta</th>
                      <th className="px-5 py-3 font-medium">Region</th>
                      <th className="px-5 py-3 text-right font-medium">Disetujui</th>
                      <th className="px-5 py-3 text-right font-medium">Total Poin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pagedEntries.map((row) => {
                      const highlighted =
                        row.is_current_user || row.employee_code === user.employeeCode;
                      return (
                        <tr
                          key={row.user_id}
                          className={highlighted ? 'bg-accent/55 font-medium' : undefined}
                        >
                          <td className="px-5 py-3.5 font-mono font-semibold tabular-nums">
                            #{row.rank_position}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-medium">{row.full_name}</p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {row.employee_code}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-muted-foreground">{row.region_name}</td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                            {row.approved_submission_count}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums">
                            {row.total_points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3">
              <Link
                href={buildScopeUrl(params.category, Math.max(1, safePage - 1))}
                aria-disabled={safePage <= 1}
                className={`inline-flex min-h-10 items-center rounded-md border border-border bg-card px-4 text-sm font-medium ${
                  safePage <= 1 ? 'pointer-events-none opacity-50' : 'hover:bg-muted'
                }`}
              >
                Sebelumnya
              </Link>
              <span className="font-mono text-xs text-muted-foreground">
                Halaman {safePage} dari {totalPages}
              </span>
              <Link
                href={buildScopeUrl(params.category, Math.min(totalPages, safePage + 1))}
                aria-disabled={safePage >= totalPages}
                className={`inline-flex min-h-10 items-center rounded-md border border-border bg-card px-4 text-sm font-medium ${
                  safePage >= totalPages ? 'pointer-events-none opacity-50' : 'hover:bg-muted'
                }`}
              >
                Berikutnya
              </Link>
            </div>
          ) : null}
        </div>
      ) : (
        <EmptyState
          icon={Trophy}
          title="Klasemen belum tersedia"
          description="Ranking akan muncul otomatis setelah ada pengajuan yang disetujui pada Point Ledger."
        />
      )}
    </div>
  );
}
