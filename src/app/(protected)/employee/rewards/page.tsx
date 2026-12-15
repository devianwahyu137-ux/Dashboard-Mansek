import { Gift, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

import { RewardBadgeSvg } from '@/components/arena/reward-badge-svg';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeVerifiedBalance, getRewards } from '@/features/employee/server';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

function resolveRewardStateInfo(options: {
  award?: { status: string; awarded_at: string; notes: string };
  points: number;
  required: number;
  isRankBased: boolean;
  campaignStatus?: string;
}): {
  label: string;
  explanation: string;
  svgVariant: 'trophy' | 'medal' | 'check';
} {
  const { award, points, required, isRankBased, campaignStatus } = options;

  if (award) {
    if (award.status === 'fulfilled') {
      return {
        label: 'Reward Didistribusikan',
        explanation: 'Penghargaan telah diserahkan sesuai catatan pengelola program.',
        svgVariant: 'trophy',
      };
    }
    if (award.status === 'revoked') {
      return {
        label: 'Penghargaan Dicabut',
        explanation: 'Status penghargaan dicabut oleh administrator setelah peninjauan.',
        svgVariant: 'check',
      };
    }
    return {
      label: 'Reward Resmi Ditetapkan',
      explanation:
        award.status === 'pending_fulfillment'
          ? 'Penetapan selesai dan sedang dalam antrean distribusi internal.'
          : 'Penetapan penghargaan resmi telah tercatat untuk akun Anda.',
      svgVariant: 'trophy',
    };
  }

  if (required > 0 && points < required) {
    return {
      label: 'Target Belum Tercapai',
      explanation: `Kumpulkan ${required - points} poin terverifikasi lagi agar memenuhi syarat pertimbangan reward.`,
      svgVariant: 'check',
    };
  }

  if (isRankBased) {
    return {
      label:
        campaignStatus === 'finalized'
          ? 'Menunggu Penetapan Resmi'
          : 'Target Poin Tercapai — Menunggu Finalisasi Peringkat',
      explanation:
        'Pemenuhan batas poin tidak otomatis menetapkan penghargaan; reward berbasis peringkat ditentukan setelah klasemen difinalisasi.',
      svgVariant: 'medal',
    };
  }

  return {
    label: 'Target Tercapai — Memenuhi Syarat Evaluasi',
    explanation:
      'Target poin telah tercapai. Penetapan resmi tetap menunggu verifikasi dan pengesahan administrator.',
    svgVariant: 'medal',
  };
}

export default async function RewardsPage() {
  const user = await requireWorkspaceAccess('/employee/rewards');
  const [rewardResult, balanceResult] = await Promise.all([
    getRewards(user.id),
    getEmployeeVerifiedBalance(user.id),
  ]);
  const rewards = rewardResult.rewards;
  const awards = rewardResult.awards;
  const points = balanceResult.totalPoints;

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Apresiasi & Reward"
        breadcrumbs={[{ label: 'Beranda', href: '/employee' }, { label: 'Reward' }]}
        title="Reward & Pencapaian Saya"
        description="Pantau target poin reward, periode kompetisi terkait, serta status penetapan apresiasi internal Anda."
        actions={
          <Link href="/employee/leaderboard" className={buttonVariants({ variant: 'outline' })}>
            Lihat Klasemen
          </Link>
        }
      />

      <StateBanner
        tone="info"
        title="Kebijakan Penghargaan Internal"
        description="Reward bersifat apresiasi internal sesuai ketentuan program (bukan dompet poin atau penukaran uang tunai). Pemenuhan bar progres tidak berarti reward otomatis ditetapkan."
      />

      {rewardResult.error || balanceResult.error ? (
        <StateBanner
          tone="error"
          description="Data reward belum dapat dimuat sepenuhnya. Silakan muat ulang beberapa saat lagi."
        />
      ) : null}

      {rewards.length ? (
        <div
          className={
            rewards.length === 1
              ? 'grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start'
              : 'grid gap-5 md:grid-cols-2'
          }
        >
          {rewards.map((reward) => {
            const rewardAwards = awards.filter((item) => item.reward_id === reward.id);
            const award = rewardAwards.find((item) => item.status !== 'revoked') ?? rewardAwards[0];
            const required = reward.min_points_required ?? 0;
            const linkedCampaign = Array.isArray(reward.campaigns)
              ? reward.campaigns[0]
              : reward.campaigns;
            const rewardPoints = reward.campaign_id
              ? (balanceResult.byCampaign[reward.campaign_id] ?? 0)
              : points;
            const isRankBased = Boolean(
              reward.max_rank_required || reward.requires_finalized_campaign,
            );

            const stateInfo = resolveRewardStateInfo({
              award,
              points: rewardPoints,
              required,
              isRankBased,
              campaignStatus: linkedCampaign?.status,
            });

            return (
              <Card key={reward.id} variant="default" className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3.5">
                    <RewardBadgeSvg variant={stateInfo.svgVariant} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <CardTitle className="text-base">{reward.title}</CardTitle>
                        {reward.is_placeholder_demo ? (
                          <Badge variant="gold">Contoh Demo</Badge>
                        ) : (
                          <Badge variant="success">Aktif</Badge>
                        )}
                      </div>
                      {linkedCampaign ? (
                        <p className="text-xs text-muted-foreground">
                          {linkedCampaign.title} · {formatJakartaDateOnly(linkedCampaign.starts_at)}{' '}
                          – {formatJakartaDateOnly(linkedCampaign.ends_at)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="text-sm leading-6 text-muted-foreground">{reward.description}</p>

                  {required > 0 ? (
                    <ProgressBar
                      label="Progres poin terverifikasi Anda"
                      value={rewardPoints}
                      max={required}
                      tone={
                        award?.status === 'fulfilled' || rewardPoints >= required
                          ? 'success'
                          : 'gold'
                      }
                      valueLabel={`${rewardPoints} / ${required} poin`}
                    />
                  ) : null}

                  <div className="space-y-2 rounded-xl border border-border/80 bg-elevated/60 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Status Reward
                      </span>
                      {award ? (
                        <StatusBadge status={award.status} />
                      ) : (
                        <Badge variant={rewardPoints >= required ? 'navy' : 'default'}>
                          {stateInfo.label}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs leading-5 text-muted-foreground">
                      {stateInfo.explanation}
                    </p>
                    {award ? (
                      <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" />
                        <span>
                          {award.status === 'revoked' ? 'Status dicabut pada' : 'Tercatat pada'}{' '}
                          {formatJakartaDateTime(award.awarded_at)}
                          {award.notes ? ` · ${award.notes}` : ''}
                        </span>
                      </p>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {rewards.length === 1 ? (
            <Card variant="default" className="bg-elevated/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Alur Penetapan Penghargaan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs leading-6 text-muted-foreground">
                <p>
                  <strong className="text-foreground">1. Pemenuhan Poin:</strong> Hanya pengajuan
                  yang disetujui Reviewer yang dihitung sebagai poin terverifikasi.
                </p>
                <p>
                  <strong className="text-foreground">2. Evaluasi &amp; Finalisasi:</strong>{' '}
                  Administrator meninjau syarat poin maupun peringkat akhir sesuai periode
                  kompetisi.
                </p>
                <p>
                  <strong className="text-foreground">3. Penetapan Resmi:</strong> Status berubah
                  menjadi <strong className="text-foreground">Ditetapkan</strong> atau{' '}
                  <strong className="text-foreground">Didistribusikan</strong> setelah pengesahan.
                </p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : (
        <EmptyState
          icon={Gift}
          title="Belum ada program reward"
          description="Reward kompetisi akan tampil setelah administrator menambahkan daftar penghargaan aktif."
        />
      )}
    </ContentContainer>
  );
}
