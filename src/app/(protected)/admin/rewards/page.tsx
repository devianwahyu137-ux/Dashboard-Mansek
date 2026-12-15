import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  CreateRewardForm,
  RewardAssignmentForm,
  RewardAwardStatusControls,
} from '@/features/governance/components/reward-controls';
import { getRewardManagementRows } from '@/features/governance/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function AdminRewardsPage() {
  await requireWorkspaceAccess('/admin/rewards');
  const result = await getRewardManagementRows();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reward Management"
        breadcrumbs={[{ label: 'Ringkasan', href: '/admin' }, { label: 'Reward' }]}
        title="Reward &amp; Distribusi"
        description="Kelola katalog reward recognition MVP, tetapkan penerima, dan catat status distribusi. Tidak ada pembayaran tunai atau redemption wallet."
      />

      {result.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Data reward tidak dapat dimuat. {result.error}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Katalog Reward ({result.rewards.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {result.rewards.length ? (
                <div className="divide-y divide-border">
                  {result.rewards.map((reward) => {
                    const camp = Array.isArray(reward.campaigns)
                      ? reward.campaigns[0]
                      : reward.campaigns;
                    return (
                      <article key={reward.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h2 className="font-semibold">{reward.title}</h2>
                            <p className="mt-1 text-xs text-muted-foreground">
                              <span className="font-mono">{reward.code}</span> ·{' '}
                              {camp?.title ?? 'Lintas Campaign'} · Min{' '}
                              {reward.min_points_required ?? 0} poin
                              {reward.quota ? ` · Kuota ${reward.quota}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {reward.is_placeholder_demo ? (
                              <Badge variant="gold">Placeholder</Badge>
                            ) : null}
                            <StatusBadge status={reward.is_active ? 'active' : 'deactivated'} />
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-muted-foreground">{reward.description}</p>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  Belum ada reward pada database.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Riwayat Penetapan &amp; Distribusi ({result.awards.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {result.awards.length ? (
                <div className="divide-y divide-border">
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
                        className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold">
                              {rewardRel?.title ?? award.reward_id}
                            </p>
                            <StatusBadge status={award.status} />
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Penerima:{' '}
                            <span className="font-medium text-foreground">
                              {profileRel?.full_name ?? award.user_id}
                            </span>{' '}
                            ({profileRel?.employee_code ?? '—'}) ·{' '}
                            {campaignRel?.title ?? 'Campaign'}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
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
                <p className="text-sm text-muted-foreground">Belum ada reward yang ditetapkan.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Tetapkan Reward ke Peserta</CardTitle>
            </CardHeader>
            <CardContent>
              <RewardAssignmentForm
                rewards={result.rewards}
                campaigns={result.campaigns}
                profiles={result.profiles}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tambah Katalog Reward</CardTitle>
            </CardHeader>
            <CardContent>
              <CreateRewardForm campaigns={result.campaigns} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
