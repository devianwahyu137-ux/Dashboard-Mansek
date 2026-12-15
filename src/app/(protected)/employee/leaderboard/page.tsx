import { Search, Trophy } from 'lucide-react';
import Link from 'next/link';

import {
  type LeaderboardDisplayRow,
  ResponsivePodium,
} from '@/components/arena/leaderboard-preview';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input, Label, Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getCompetitionCatalog, getLeaderboardData } from '@/features/employee/server';
import { cn } from '@/lib/utils';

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
  const activeCampaign = catalog.campaigns.find((c) => c.status === 'active');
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
    (selectedCampaign.eligibility_mode === 'open_all' ||
      catalog.enrolledCampaignIds.includes(selectedCampaign.id)),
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

  function buildScopeUrl(nextCategoryId?: string, nextPage = 1) {
    const query = new URLSearchParams();
    if (selectedCampaign?.id) query.set('campaign', selectedCampaign.id);
    if (params.region && !nextCategoryId) query.set('region', params.region);
    if (nextCategoryId) query.set('category', nextCategoryId);
    if (searchQuery) query.set('q', searchQuery);
    if (nextPage > 1) query.set('page', String(nextPage));
    const qs = query.toString();
    return qs ? `/employee/leaderboard?${qs}` : '/employee/leaderboard';
  }

  const displayPodiumEntries: LeaderboardDisplayRow[] = allEntries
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
    }));

  type EntryRow = (typeof allEntries)[number];

  const tableColumns: DataTableColumn<EntryRow>[] = [
    {
      key: 'rank',
      header: 'Peringkat',
      render: (row) => (
        <span className="font-semibold tabular-nums text-foreground">#{row.rank_position}</span>
      ),
    },
    {
      key: 'participant',
      header: 'Peserta',
      render: (row) => {
        const isCurrent = row.is_current_user || row.employee_code === user.employeeCode;
        return (
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">{row.full_name}</span>
            {isCurrent ? <Badge variant="navy">Anda</Badge> : null}
          </div>
        );
      },
    },
    {
      key: 'region',
      header: 'Wilayah',
      render: (row) => <span className="text-muted-foreground">{row.region_name}</span>,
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
      render: (row) => <span className="font-semibold text-foreground">{row.total_points}</span>,
    },
  ];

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

      {leaderboard.error ? (
        <StateBanner
          tone="error"
          description={`Klasemen tidak dapat dimuat. ${leaderboard.error}`}
        />
      ) : null}

      {/* Scope Tabs */}
      <nav aria-label="Pilih cakupan leaderboard" className="flex flex-wrap gap-2">
        <Link
          href={buildScopeUrl(undefined, 1)}
          className={cn(
            'inline-flex min-h-10 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors',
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
            className={cn(
              'inline-flex min-h-10 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors',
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
        action="/employee/leaderboard"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1fr_auto]"
      >
        {params.category ? <input type="hidden" name="category" value={params.category} /> : null}
        <div className="space-y-1.5">
          <Label htmlFor="campaign" className="text-xs text-muted-foreground">
            Kompetisi
          </Label>
          <Select id="campaign" name="campaign" defaultValue={selectedCampaign?.id ?? ''}>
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
            <p className="text-[11px] text-muted-foreground">
              Filter wilayah hanya berlaku pada Master Leaderboard.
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

        <div className="flex items-end">
          <Button type="submit" size="lg" className="w-full lg:w-auto">
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Tampilkan</span>
          </Button>
        </div>
      </FilterBar>

      {/* Personal Rank Summary + Demo Tie-Break Designation */}
      <StateBanner
        tone="warning"
        title={`Posisi Anda pada ${activeCategoryName}${selectedCampaign ? ` — ${selectedCampaign.title}` : ''}`}
        description="Aturan seri demo (sementara): total poin tertinggi → pencapaian disetujui terbanyak → waktu perolehan terawal. Peringkat menampilkan seluruh peserta eligible kompetisi terpilih (termasuk peserta eligible dengan 0 poin)."
        action={
          <div className="text-left sm:text-right">
            <p className="text-lg font-semibold tabular-nums text-foreground">
              {personal && personal.total_points > 0
                ? `#${personal.rank_position} · ${personal.total_points} poin`
                : personal || isEligibleForCampaign
                  ? '0 poin · Peserta Terdaftar'
                  : 'Belum terdaftar'}
            </p>
            {(!personal || personal.total_points === 0) && isEligibleForCampaign ? (
              <Link
                href={
                  selectedCampaign
                    ? `/employee/submissions/new?campaign=${selectedCampaign.id}`
                    : '/employee/submissions/new'
                }
                className="text-xs font-medium text-primary underline-offset-2 hover:underline dark:text-brand-gold"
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
                <DataTable
                  rows={pagedEntries}
                  rowKey={(row) => row.user_id}
                  columns={tableColumns}
                  caption={`Daftar peringkat ${activeCategoryName}`}
                  renderMobileCard={(row) => {
                    const highlighted =
                      row.is_current_user || row.employee_code === user.employeeCode;
                    return (
                      <div
                        className={cn(
                          'flex items-center justify-between gap-3 rounded-lg p-1',
                          highlighted && 'bg-accent/45',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="w-8 shrink-0 text-sm font-semibold tabular-nums text-foreground">
                            #{row.rank_position}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {row.full_name}
                              </p>
                              {highlighted ? <Badge variant="navy">Anda</Badge> : null}
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              {row.region_name}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p className="text-sm font-semibold text-foreground">
                            {row.total_points} poin
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {row.approved_submission_count} disetujui
                          </p>
                        </div>
                      </div>
                    );
                  }}
                />
              ) : (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  Tidak ada peserta yang cocok dengan kata kunci pencarian.
                </p>
              )}
            </CardContent>
          </Card>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3">
              <Link
                href={buildScopeUrl(params.category, Math.max(1, safePage - 1))}
                aria-disabled={safePage <= 1}
                tabIndex={safePage <= 1 ? -1 : undefined}
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  safePage <= 1 && 'pointer-events-none opacity-50',
                )}
              >
                Sebelumnya
              </Link>
              <span className="text-xs text-muted-foreground tabular-nums">
                Halaman {safePage} dari {totalPages}
              </span>
              <Link
                href={buildScopeUrl(params.category, Math.min(totalPages, safePage + 1))}
                aria-disabled={safePage >= totalPages}
                tabIndex={safePage >= totalPages ? -1 : undefined}
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  safePage >= totalPages && 'pointer-events-none opacity-50',
                )}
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
          description="Ranking kompetisi ini akan tampil otomatis setelah ada pengajuan yang disetujui."
        />
      )}
    </ContentContainer>
  );
}
