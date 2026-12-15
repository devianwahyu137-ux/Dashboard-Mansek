import { ArrowUpRight, Award, Gift } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface RewardRecognitionCardProps {
  awardsCount: number;
  availableRewardsCount: number;
  nextRewardTitle?: string;
  pointsNeeded?: number;
}

export function RewardRecognitionCard({
  awardsCount,
  availableRewardsCount,
  nextRewardTitle,
  pointsNeeded,
}: RewardRecognitionCardProps) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-accent text-accent-foreground">
            <Gift className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
          </div>
          <div>
            <CardTitle>Apresiasi &amp; Reward</CardTitle>
            <p className="text-xs text-muted-foreground">Status pencapaian reward internal</p>
          </div>
        </div>
        <Link
          href="/employee/rewards"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline dark:text-brand-gold"
        >
          <span>Semua</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-elevated/70 px-3.5 py-3">
          <div>
            <p className="text-sm font-semibold text-foreground">
              {awardsCount > 0
                ? `${awardsCount} Penghargaan Tercatat`
                : `${availableRewardsCount} Program Reward Aktif`}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {nextRewardTitle && typeof pointsNeeded === 'number' && pointsNeeded > 0
                ? `${pointsNeeded} poin lagi menuju ${nextRewardTitle}`
                : 'Penilaian berdasarkan peringkat final & kriteria aktif'}
            </p>
          </div>
          <Badge variant={awardsCount > 0 ? 'success' : 'gold'} className="shrink-0 gap-1">
            <Award className="h-3 w-3" aria-hidden="true" />
            <span>{awardsCount > 0 ? 'Tercatat' : 'Aktif'}</span>
          </Badge>
        </div>

        <p className="text-xs leading-5 text-muted-foreground">
          Reward berupa apresiasi internal perusahaan sesuai kebijakan resmi, bukan sistem dompet
          atau penukaran uang tunai.
        </p>
      </CardContent>
    </Card>
  );
}
