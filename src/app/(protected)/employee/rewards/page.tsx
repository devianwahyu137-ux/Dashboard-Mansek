import { Gift } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeLedger, getRewards } from '@/features/employee/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function RewardsPage() {
  const user = await requireWorkspaceAccess('/employee/rewards');
  const [rewardResult, ledgerResult] = await Promise.all([
    getRewards(user.id),
    getEmployeeLedger(user.id),
  ]);
  const rewards = rewardResult.rewards;
  const awards = rewardResult.awards;
  const points = ledgerResult.data.reduce((sum, entry) => sum + entry.points_delta, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Reward & Pengakuan"
        breadcrumbs={[{ label: 'Ringkasan', href: '/employee' }, { label: 'Reward' }]}
        title="Reward Saya"
        description="Lihat daftar reward campaign, syarat poin minimum, progres pribadi, dan status penetapan. Tidak ada sistem pembayaran atau penukaran uang."
      />

      {rewardResult.error || ledgerResult.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Data reward belum dapat dimuat sepenuhnya.
        </div>
      ) : null}

      {rewards.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {rewards.map((reward) => {
            const award = awards.find((item) => item.reward_id === reward.id);
            const required = reward.min_points_required ?? 0;
            return (
              <Card key={reward.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] text-muted-foreground">{reward.code}</p>
                      <CardTitle className="mt-1 text-base">{reward.title}</CardTitle>
                    </div>
                    {reward.is_placeholder_demo ? (
                      <Badge variant="gold">Placeholder</Badge>
                    ) : (
                      <Badge variant="success">Aktif</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm leading-6 text-muted-foreground">{reward.description}</p>

                  {required > 0 ? (
                    <ProgressBar
                      label="Kemajuan poin terverifikasi"
                      value={points}
                      max={required}
                      tone={points >= required ? 'success' : 'gold'}
                      valueLabel={`${points} / ${required} poin`}
                    />
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2.5 text-sm">
                    <span className="text-muted-foreground">Status personal</span>
                    {award ? (
                      <StatusBadge status={award.status} />
                    ) : points >= required ? (
                      <Badge variant="success">Memenuhi Syarat</Badge>
                    ) : (
                      <Badge variant="default">Belum Memenuhi Syarat</Badge>
                    )}
                  </div>

                  {award ? (
                    <p className="text-xs text-muted-foreground">
                      Ditetapkan pada {formatJakartaDateTime(award.awarded_at)}
                      {award.notes ? ` · ${award.notes}` : ''}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Gift}
          title="Belum ada reward"
          description="Reward aktif akan tampil setelah administrator menambahkan reward pada campaign."
        />
      )}
    </div>
  );
}
