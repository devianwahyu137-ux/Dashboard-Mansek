import { Award, Gift, ListChecks } from 'lucide-react';
import Link from 'next/link';

import { ControlSubnav } from '@/components/layout/control-subnav';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  CreateRewardForm,
  RewardAssignmentForm,
  RewardAwardStatusControls,
  ToggleRewardActiveButton,
} from '@/features/governance/components/reward-controls';
import { getRewardManagementRows } from '@/features/governance/server';
import { formatRewardTypeLabel } from '@/lib/presentation/labels';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function AdminRewardsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireWorkspaceAccess('/admin/rewards');
  const params = await searchParams;
  const result = await getRewardManagementRows();

  const defaultTab = params.tab === 'catalog' || params.tab === 'history' ? params.tab : 'assign';

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Administrasi Program"
        breadcrumbs={[
          { label: 'Ringkasan', href: '/admin' },
          { label: 'Peserta & Reward', href: '/admin/participants' },
          { label: 'Reward & Distribusi' },
        ]}
        title="Reward & Distribusi Apresiasi"
        description="Kelola syarat reward berbasis poin maupun peringkat final, tetapkan penerima yang memenuhi syarat, dan catat status pengiriman."
        actions={
          <Link href="/admin/campaigns" className={buttonVariants({ variant: 'outline' })}>
            Finalisasi Kompetisi
          </Link>
        }
      />

      <ControlSubnav
        items={[
          { label: 'Peserta & Peran', href: '/admin/participants', active: false },
          { label: 'Reward & Distribusi', href: '/admin/rewards', active: true },
        ]}
      />

      {result.error ? (
        <StateBanner tone="error" description={`Data reward tidak dapat dimuat. ${result.error}`} />
      ) : null}

      <StateBanner
        tone="info"
        title="Alur Penetapan Reward Terkontrol"
        description="Syarat Katalog → Verifikasi Poin / Peringkat Peserta → Finalisasi Kompetisi (untuk reward berbasis peringkat) → Tetapkan Penerima → Catat Distribusi. Tidak mencakup penarikan uang tunai."
      />

      <Tabs defaultValue={defaultTab} className="space-y-5">
        <TabsList aria-label="Navigasi pengelolaan reward">
          <TabsTrigger value="assign">
            <Award className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Tetapkan Penerima
          </TabsTrigger>
          <TabsTrigger value="catalog">
            <Gift className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Katalog &amp; Syarat ({result.rewards.length})
          </TabsTrigger>
          <TabsTrigger value="history">
            <ListChecks className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Riwayat Distribusi ({result.awards.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assign">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start">
            <Card>
              <CardHeader>
                <CardTitle>Tetapkan Reward ke Peserta Memenuhi Syarat</CardTitle>
              </CardHeader>
              <CardContent>
                <RewardAssignmentForm
                  rewards={result.rewards}
                  campaigns={result.campaigns}
                  profiles={result.profiles}
                  balances={result.balances}
                  snapshots={result.snapshots}
                  activeAwards={result.awards}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Ringkasan Kesiapan Katalog</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.rewards.length > 0 ? (
                  result.rewards.map((reward) => {
                    const camp = Array.isArray(reward.campaigns)
                      ? reward.campaigns[0]
                      : reward.campaigns;
                    const usedCount = result.awards.filter(
                      (a) => a.reward_id === reward.id && a.status !== 'revoked',
                    ).length;

                    return (
                      <div
                        key={reward.id}
                        className="rounded-lg border border-border bg-elevated/60 p-3.5 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">{reward.title}</p>
                          <StatusBadge status={reward.is_active ? 'active' : 'deactivated'} />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {camp?.title ?? 'Lintas Kompetisi'} ·{' '}
                          {reward.min_points_required !== null
                            ? `Min. ${reward.min_points_required} poin`
                            : 'Tanpa syarat poin'}
                          {reward.max_rank_required ? ` · Top ${reward.max_rank_required}` : ''}
                          {reward.quota
                            ? ` · Kuota ${usedCount}/${reward.quota}`
                            : ` · ${usedCount} diberikan`}
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Tambahkan program reward pada tab Katalog &amp; Syarat.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="catalog">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] xl:items-start">
            <Card>
              <CardHeader>
                <CardTitle>Katalog Program Reward ({result.rewards.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {result.rewards.length ? (
                  <div className="divide-y divide-border/80">
                    {result.rewards.map((reward) => {
                      const camp = Array.isArray(reward.campaigns)
                        ? reward.campaigns[0]
                        : reward.campaigns;
                      const usedCount = result.awards.filter(
                        (a) => a.reward_id === reward.id && a.status !== 'revoked',
                      ).length;

                      return (
                        <article key={reward.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-sm font-semibold text-foreground">
                                  {reward.title}
                                </h2>
                                {reward.is_placeholder_demo ? (
                                  <Badge variant="gold">Contoh Demo</Badge>
                                ) : null}
                                <StatusBadge status={reward.is_active ? 'active' : 'deactivated'} />
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {formatRewardTypeLabel(reward.reward_type)} ·{' '}
                                {camp?.title ?? 'Lintas Kompetisi'} · Min.{' '}
                                {reward.min_points_required ?? 0} poin
                                {reward.max_rank_required
                                  ? ` · Top ${reward.max_rank_required}`
                                  : ''}
                                {reward.requires_finalized_campaign ? ' · Wajib Finalisasi' : ''}
                                {reward.quota ? ` · Kuota ${usedCount}/${reward.quota}` : ''}
                              </p>
                            </div>
                            <ToggleRewardActiveButton
                              rewardId={reward.id}
                              isActive={reward.is_active}
                            />
                          </div>
                          <p className="text-sm leading-6 text-muted-foreground">
                            {reward.description || 'Tidak ada keterangan tambahan.'}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    icon={Gift}
                    title="Katalog reward kosong"
                    description="Buat program apresiasi pertama menggunakan formulir di samping."
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tambah Program Reward</CardTitle>
              </CardHeader>
              <CardContent>
                <CreateRewardForm campaigns={result.campaigns} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Riwayat Penetapan &amp; Pengiriman ({result.awards.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {result.awards.length ? (
                <div className="divide-y divide-border/80">
                  {result.awards.map((award) => {
                    const rewardRel = Array.isArray(award.rewards)
                      ? award.rewards[0]
                      : award.rewards;
                    const profileRel = Array.isArray(award.profiles)
                      ? award.profiles[0]
                      : award.profiles;
                    const campaignRel = Array.isArray(award.campaigns)
                      ? award.campaigns[0]
                      : award.campaigns;
                    return (
                      <div
                        key={award.id}
                        className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-foreground">
                              {rewardRel?.title ?? 'Penghargaan Area 3'}
                            </p>
                            <StatusBadge status={award.status} />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Penerima:{' '}
                            <strong className="text-foreground">
                              {profileRel?.full_name ?? 'Peserta'}
                            </strong>{' '}
                            ({profileRel?.employee_code ?? '—'}) ·{' '}
                            {campaignRel?.title ?? 'Lintas Kompetisi'}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {formatJakartaDateTime(award.awarded_at)}
                            {award.notes ? ` · ${award.notes}` : ''}
                          </p>
                        </div>
                        <RewardAwardStatusControls
                          awardId={award.id}
                          currentStatus={award.status}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={ListChecks}
                  title="Belum ada reward yang ditetapkan"
                  description="Gunakan tab Tetapkan Penerima untuk memberikan reward kepada peserta yang memenuhi syarat."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ContentContainer>
  );
}
