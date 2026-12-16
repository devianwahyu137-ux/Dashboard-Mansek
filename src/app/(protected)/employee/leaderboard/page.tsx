import { RotateCcw, Search, Trophy } from 'lucide-react';
import Link from 'next/link';

import {
  LeaderboardRowItem,
  type LeaderboardDisplayRow,
  ResponsivePodium,
} from '@/components/arena/leaderboard-preview';
import { RegionalAccentMark } from '@/components/arena/illustrations';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { DataTable, type DataTableColumn, TablePagination } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input, Label, Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { isUserEligibleForCampaign } from '@/features/campaigns/contracts';
import { getCompetitionCatalog, getLeaderboardData } from '@/features/employee/server';
import { cn, formatPoints, getUserInitials } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    campaign?: string;
    region?: string;
    category?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const user = await requireWorkspaceAccess('/employee/leaderboard');
  const params = await searchParams;
  const currentPage = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const searchQuery = params.q?.trim() ?? '';

  const catalog = await getCompetitionCatalog(user.id);
  const activeRunning = catalog.campaigns.filter(
    (c) => c.status === 'active' && new Date(c.starts_at).getTime() <= catalog.serverNowMs,
  );
  const activeCampaign = activeRunning[0] ?? catalog.campaigns.find((c) => c.status === 'active');
  const selectedCampaign =
    catalog.campaigns.find((c) => c.id === params.campaign) ??
    activeCampaign ??
    catalog.campaigns[0];

  const leaderboard = await getLeaderboardData({
    campaignId: selectedCampaign?.id,
    campaignStatus: selectedCampaign?.status,
    regionId: params.region || undefined,
    categoryId: params.category || undefined,
  });

  const allEntries = leaderboard.entries;
  const personal = allEntries.find(
    (row) => row.is_current_user || row.employee_code === user.employeeCode,
  );
  const isEligibleForCampaign = Boolean(
    selectedCampaign &&
    isUserEligibleForCampaign({
      campaign: selectedCampaign,
      userRegionId: user.regionId,
      enrolledCampaignIds: catalog.enrolledCampaignIds,
      excludedCampaignIds: catalog.excludedCampaignIds,
    }),
  );

  const visibleEntries = searchQuery
    ? allEntries.filter(
        (row) =>
          row.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          row.region_name.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : allEntries;

  const totalPages = Math.max(1, Math.ceil(visibleEntries.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedEntries = visibleEntries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeCategoryName =
    leaderboard.categories.find((c) => c.id === params.category)?.name ?? 'Master Leaderboard';

  function buildScopeUrl(
    nextCategoryId?: string,
    nextPage = 1,
    keepSearch = true,
    keepRegion = true,
  ) {
    const query = new URLSearchParams();
    if (selectedCampaign?.id) query.set('campaign', selectedCampaign.id);
    if (keepRegion && params.region && !nextCategoryId) query.set('region', params.region);
    if (nextCategoryId) query.set('category', nextCategoryId);
    if (keepSearch && searchQuery) query.set('q', searchQuery);
    if (nextPage > 1) query.set('page', String(nextPage));
    const qs = query.toString();
    return qs ? `/employee/leaderboard?${qs}` : '/employee/leaderboard';
  }

  const rankCounts = new Map<number, number>();
  for (const entry of allEntries) {
    rankCounts.set(entry.rank_position, (rankCounts.get(entry.rank_position) ?? 0) + 1);
  }

  // Keep podium grounded on actual top-3 leaderboard performers (never promote searched ranks)
  const displayPodiumEntries: LeaderboardDisplayRow[] = (searchQuery ? [] : allEntries)
    .filter((row) => row.total_points > 0)
    .map((row) => ({
      userId: row.user_id,
      rank: row.rank_position,
      fullName: row.full_name,
      employeeCode: row.employee_code,
      regionName: row.region_name,
      points: row.total_points,
      approvedCount: row.approved_submission_count,
      isCurrentUser: row.is_current_user || row.employee_code === user.employeeCode,
      isTied: (rankCounts.get(row.rank_position) ?? 0) > 1,
    }));

  type EntryRow = (typeof allEntries)[number];

  const tableColumns: DataTableColumn<EntryRow>[] = [
    {
      key: 'rank',
      header: 'Peringkat',
      render: (row) => (
        <span className="font-semibold tabular-nums text-foreground">
          #{row.rank_position}
          {(rankCounts.get(row.rank_position) ?? 0) > 1 ? ' (Seri)' : ''}
        </span>
      ),
    },
    {
      key: 'participant',
      header: 'Peserta',
      render: (row) => {
        const isCurrent = row.is_current_user || row.employee_code === user.employeeCode;
        return (
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                isCurrent ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
              )}
            >
              {getUserInitials(row.full_name)}
            </span>
            <span className="font-medium text-foreground">{row.full_name}</span>
            {isCurrent ? <Badge variant="navy">Anda</Badge> : null}
          </div>
        );
      },
    },
    {
      key: 'region',
      header: 'Wilayah',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <RegionalAccentMark regionName={row.region_name} />
          <span>{row.region_name}</span>
        </span>
      ),
    },
    {
      key: 'approved',
      header: 'Disetujui',
      align: 'right',
      render: (row) => <span>{row.approved_submission_count}</span>,
    },
    {
      key: 'points',
      header: 'Poin Terverifikasi',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-foreground">{formatPoints(row.total_points)}</span>
      ),
    },
  ];

  const dataError = catalog.error ?? leaderboard.error;

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Klasemen Kompetisi"
        breadcrumbs={[{ label: 'Beranda', href: '/employee' }, { label: 'Klasemen' }]}
        title={activeCategoryName}
        description={`${selectedCampaign ? `${selectedCampaign.title} · ` : ''}Peringkat resmi dihitung dari poin yang telah disetujui. Master Leaderboard merangkum akumulasi poin lintas kategori.`}
        status={leaderboard.source === 'snapshot' ? 'Hasil Resmi Final' : 'Pembaruan Langsung'}
        statusVariant={leaderboard.source === 'snapshot' ? 'gold' : 'navy'}
      />

      {dataError ? (
        <StateBanner tone="error" description={`Klasemen tidak dapat dimuat. ${dataError}`} />
      ) : null}

      {/* Scope Tabs */}
      <nav aria-label="Pilih cakupan leaderboard" className="flex flex-wrap gap-2">
        <Link
          href={buildScopeUrl(undefined, 1)}
          aria-current={!params.category ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-11 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors md:min-h-10',
            !params.category
              ? 'border-primary/30 bg-primary text-primary-foreground'
              : 'border-border bg-card text-foreground hover:bg-muted/70',
          )}
        >
          Master Leaderboard
        </Link>
        {leaderboard.categories.map((cat) => (
          <Link
            key={cat.id}
            href={buildScopeUrl(cat.id, 1)}
            aria-current={params.category === cat.id ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors md:min-h-10',
              params.category === cat.id
                ? 'border-primary/30 bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:bg-muted/70',
            )}
          >
            {cat.name}
          </Link>
        ))}
      </nav>

      {/* Filters + Search Synchronized on Selected Campaign */}
      <FilterBar
        key={`${selectedCampaign?.id ?? ''}:${params.category ?? ''}:${params.region ?? ''}:${searchQuery}`}
        action="/employee/leaderboard"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1fr_auto]"
      >
        {params.category ? <input type="hidden" name="category" value={params.category} /> : null}
        <div className="space-y-1.5">
          <Label htmlFor="campaign" className="text-xs text-muted-foreground">
            Kompetisi
          </Label>
          <Select id="campaign" name="campaign" defaultValue={selectedCampaign?.id ?? ''}>
            {catalog.campaigns.length === 0 ? <option value="">Belum ada kompetisi</option> : null}
            {catalog.campaigns.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.title}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="region" className="text-xs text-muted-foreground">
            Wilayah (sesuai otorisasi)
          </Label>
          <Select
            id="region"
            name="region"
            defaultValue={params.region ?? ''}
            disabled={Boolean(params.category)}
          >
            <option value="">Semua Wilayah</option>
            {leaderboard.regions
              .filter((reg) => !user.regionId || reg.id === user.regionId)
              .map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))}
          </Select>
          {params.category ? (
            <p className="text-xs text-muted-foreground">
              Filter wilayah berlaku pada Master Leaderboard.
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="q" className="text-xs text-muted-foreground">
            Cari Peserta
          </Label>
          <Input
            id="q"
            name="q"
            defaultValue={searchQuery}
            placeholder="Nama peserta atau wilayah..."
          />
        </div>

        <div className="flex items-end gap-2">
          <Button type="submit" size="lg" className="flex-1 lg:w-auto lg:flex-none">
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Tampilkan</span>
          </Button>
          {searchQuery || params.region ? (
            <Link
              href={buildScopeUrl(params.category, 1, false, false)}
              className={buttonVariants({ variant: 'outline', size: 'lg' })}
              aria-label="Reset filter klasemen"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </FilterBar>

      {/* Personal Rank Highlight + Tie-Break Rule */}
      <StateBanner
        tone="info"
        title={`Posisi Anda pada ${activeCategoryName}${selectedCampaign ? ` — ${selectedCampaign.title}` : ''}`}
        description="Urutan seri ditentukan dari total poin terverifikasi tertinggi, jumlah pengajuan disetujui terbanyak, lalu waktu pencapaian terawal. Daftar Master & Regional juga menampilkan peserta terdaftar 0 poin."
        action={
          <div className="text-left sm:text-right">
            <p className="text-lg font-semibold tabular-nums text-foreground">
              {personal && (personal.total_points !== 0 || personal.approved_submission_count > 0)
                ? `#${personal.rank_position}${(rankCounts.get(personal.rank_position) ?? 0) > 1 ? ' (Seri)' : ''} · ${formatPoints(personal.total_points)} poin`
                : personal || isEligibleForCampaign
                  ? `#${personal?.rank_position ?? '-'} · 0 poin · Peserta Terdaftar`
                  : 'Belum terdaftar'}
            </p>
            {(!personal || personal.total_points <= 0) && isEligibleForCampaign ? (
              <Link
                href={
                  selectedCampaign
                    ? `/employee/submissions/new?campaign=${selectedCampaign.id}`
                    : '/employee/submissions/new'
                }
                className="inline-flex min-h-9 items-center text-xs font-medium text-primary underline-offset-2 hover:underline dark:text-brand-gold"
              >
                Ajukan pencapaian pertama
              </Link>
            ) : null}
          </div>
        }
      />

      {allEntries.length ? (
        <div className="space-y-6">
          <ResponsivePodium entries={displayPodiumEntries} />

          <Card className="overflow-hidden">
            <CardHeader className="flex-row items-center justify-between gap-2 border-b border-border/80 py-4">
              <div>
                <CardTitle>Daftar Peringkat ({visibleEntries.length})</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {selectedCampaign?.title ?? 'Kompetisi Aktif'}
                  {searchQuery ? ` · Pencarian: "${searchQuery}"` : ''}
                </p>
              </div>
              <Badge variant="default">
                Halaman {safePage} / {totalPages}
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              {pagedEntries.length ? (
                <>
                  <DataTable
                    rows={pagedEntries}
                    rowKey={(row) => row.user_id}
                    columns={tableColumns}
                    caption={`Daftar peringkat ${activeCategoryName}`}
                    renderMobileCard={(row) => (
                      <LeaderboardRowItem
                        row={{
                          userId: row.user_id,
                          rank: row.rank_position,
                          fullName: row.full_name,
                          employeeCode: row.employee_code,
                          regionName: row.region_name,
                          points: row.total_points,
                          approvedCount: row.approved_submission_count,
                          isCurrentUser:
                            row.is_current_user || row.employee_code === user.employeeCode,
                          isTied: (rankCounts.get(row.rank_position) ?? 0) > 1,
                        }}
                      />
                    )}
                  />
                  <TablePagination
                    page={safePage}
                    totalPages={totalPages}
                    prevHref={buildScopeUrl(params.category, Math.max(1, safePage - 1))}
                    nextHref={buildScopeUrl(params.category, Math.min(totalPages, safePage + 1))}
                    summaryText={`Menampilkan ${pagedEntries.length} dari ${visibleEntries.length} peserta`}
                  />
                </>
              ) : (
                <EmptyState
                  icon={Search}
                  illustration="empty-filter"
                  title="Peserta tidak ditemukan"
                  description="Tidak ada peserta yang cocok dengan kata kunci atau filter wilayah aktif."
                  className="m-4"
                  action={
                    <Link
                      href={buildScopeUrl(params.category, 1, false)}
                      className={buttonVariants({ variant: 'outline' })}
                    >
                      Reset Pencarian
                    </Link>
                  }
                />
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <EmptyState
          icon={Trophy}
          illustration="empty-competitions"
          title="Klasemen belum tersedia"
          description="Ranking kompetisi ini akan tampil otomatis setelah ada peserta terdaftar atau pengajuan yang disetujui."
        />
      )}
    </ContentContainer>
  );
}
