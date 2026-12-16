import { ShieldCheck, Trophy } from 'lucide-react';
import Link from 'next/link';

import { RewardBadgeSvg } from '@/components/arena/reward-badge-svg';
import { ControlSubnav } from '@/components/layout/control-subnav';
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
import { formatPoints, unwrapRelation } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function resolveRewardStateInfo(options: {
  award?: { status: string; awarded_at: string; notes: string };
  points: number;
  required: number;
  maxRankRequired: number | null;
  isRankBased: boolean;
  campaignStatus?: string;
}): {
  label: string;
  explanation: string;
  svgVariant: 'trophy' | 'medal' | 'check';
} {
  const { award, points, required, maxRankRequired, isRankBased, campaignStatus } = options;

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
      explanation: `Kumpulkan ${formatPoints(required - points)} poin terverifikasi lagi agar memenuhi syarat pertimbangan reward.`,
      svgVariant: 'check',
    };
  }

  if (isRankBased) {
    const rankPhrase = maxRankRequired ? `Top ${maxRankRequired}` : 'peringkat teratas';
    return {
      label:
        campaignStatus === 'finalized'
          ? 'Menunggu Penetapan Resmi'
          : `Syarat Peringkat (${rankPhrase}) — Menunggu Finalisasi`,
      explanation:
        'Penilaian utama bergantung pada posisi klasemen final. Pencapaian target poin minimum tidak otomatis menetapkan reward peringkat.',
      svgVariant: 'medal',
    };
  }

  if (required <= 0) {
    return {
      label: 'Menunggu Evaluasi Admin',
      explanation:
        'Reward ini ditetapkan melalui evaluasi Administrator berdasarkan catatan pencapaian kompetisi.',
      svgVariant: 'medal',
    };
  }

  return {
    label: 'Target Poin Tercapai — Menunggu Evaluasi Admin',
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
        eyebrow="Program & Reward"
        breadcrumbs={[{ label: 'Beranda', href: '/employee' }, { label: 'Program & Reward' }]}
        title="Reward & Pencapaian Saya"
        description="Pantau syarat poin dan peringkat reward, periode kompetisi terkait, serta status penetapan apresiasi internal Anda."
        actions={
          <Link href="/employee/leaderboard" className={buttonVariants({ variant: 'outline' })}>
            <Trophy className="h-4 w-4" aria-hidden="true" />
            <span>Lihat Klasemen</span>
          </Link>
        }
      />

      <ControlSubnav
        ariaLabel="Submenu Program dan Reward"
        items={[
          { href: '/employee/campaigns', label: 'Daftar Program', active: false },
          { href: '/employee/rewards', label: 'Daftar Reward', active: true },
        ]}
      />

      <StateBanner
        tone="info"
        title="Kebijakan Penghargaan Internal"
        description="Reward berupa apresiasi internal sesuai ketentuan program (bukan dompet poin atau penukaran uang tunai). Pemenuhan batas syarat tidak berarti reward otomatis ditetapkan."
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
            const linkedCampaign = unwrapRelation(reward.campaigns);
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
              maxRankRequired: reward.max_rank_required ?? null,
              isRankBased,
              campaignStatus: linkedCampaign?.status,
            });

            const pointsMet = required === 0 || rewardPoints >= required;
            const isConfirmedAward = Boolean(
              award && ['awarded', 'pending_fulfillment', 'fulfilled'].includes(award.status),
            );

            return (
              <Card
                key={reward.id}
                variant={isConfirmedAward ? 'elevated' : 'default'}
                className={
                  isConfirmedAward
                    ? 'arena-celebrate flex flex-col justify-between border-brand-gold/55'
                    : 'flex flex-col justify-between'
                }
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3.5">
                    <RewardBadgeSvg variant={stateInfo.svgVariant} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <CardTitle className="text-base">{reward.title}</CardTitle>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {linkedCampaign ? <StatusBadge status={linkedCampaign.status} /> : null}
                          {reward.is_placeholder_demo ? (
                            <Badge variant="gold">Contoh Demo</Badge>
                          ) : null}
                        </div>
                      </div>
                      {linkedCampaign ? (
                        <p className="text-xs text-muted-foreground">
                          {linkedCampaign.title} ·{' '}
                          {formatJakartaDateOnly(linkedCampaign.starts_at, user.preferredLocale)} –{' '}
                          {formatJakartaDateOnly(linkedCampaign.ends_at, user.preferredLocale)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="text-sm leading-6 text-muted-foreground">{reward.description}</p>

                  {isRankBased ? (
                    <div className="rounded-lg border border-brand-gold/35 bg-accent/35 p-3 text-xs space-y-1">
                      <p className="font-semibold text-foreground">
                        Kriteria Berbasis Peringkat
                        {reward.max_rank_required ? ` (Top ${reward.max_rank_required})` : ''}
                      </p>
                      <p className="text-muted-foreground leading-5">
                        {reward.requires_finalized_campaign
                          ? 'Membutuhkan finalisasi klasemen kompetisi oleh Administrator.'
                          : 'Mempertimbangkan posisi peringkat teratas pada periode program.'}
                        {reward.quota ? ` · Kuota ${reward.quota} penerima.` : ''}
                      </p>
                      {required > 0 ? (
                        <p className="font-medium text-foreground tabular-nums pt-1">
                          Syarat poin minimum: {formatPoints(rewardPoints)} /{' '}
                          {formatPoints(required)} poin terverifikasi
                        </p>
                      ) : null}
                    </div>
                  ) : required > 0 ? (
                    <ProgressBar
                      label="Progres poin terverifikasi Anda"
                      value={rewardPoints}
                      max={required}
                      tone={
                        award?.status === 'fulfilled' || rewardPoints >= required
                          ? 'success'
                          : 'gold'
                      }
                      valueLabel={`${formatPoints(rewardPoints)} / ${formatPoints(required)} poin`}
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
                        <Badge
                          variant={
                            isRankBased ? 'navy' : required > 0 && pointsMet ? 'navy' : 'default'
                          }
                        >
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
                          {formatJakartaDateTime(award.awarded_at, user.preferredLocale)}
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
                  <strong className="text-foreground">1. Pemenuhan Syarat:</strong> Hanya pengajuan
                  yang disetujui Reviewer yang dihitung sebagai poin terverifikasi maupun peringkat
                  resmi.
                </p>
                <p>
                  <strong className="text-foreground">2. Evaluasi &amp; Finalisasi:</strong>{' '}
                  Administrator meninjau syarat poin maupun peringkat akhir setelah periode
                  kompetisi selesai.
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
          icon={Trophy}
          illustration="empty-competitions"
          title="Belum ada program reward tersedia"
          description="Target dan penghargaan resmi akan tampil otomatis setelah administrator memublikasikan program."
        />
      )}
    </ContentContainer>
  );
}
