import { ShieldCheck, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { formatPoints } from '@/lib/utils';

interface SubmissionPointPreviewProps {
  title?: string;
  ruleName?: string;
  basePoints?: number;
  maxPoints?: number;
  isPlaceholderDemo?: boolean;
  hasRule: boolean;
  insufficientMetric: boolean;
  exceedsMaxQuantity?: boolean;
  estimatedPoints: number;
}

export function SubmissionPointPreview({
  title = 'Estimasi Poin Sementara',
  ruleName,
  basePoints = 0,
  maxPoints = 0,
  isPlaceholderDemo = false,
  hasRule,
  insufficientMetric,
  exceedsMaxQuantity = false,
  estimatedPoints,
}: SubmissionPointPreviewProps) {
  return (
    <div
      id="submission-guidance"
      className="rounded-xl border border-brand-gold/40 bg-accent/65 px-5 py-4 sm:col-span-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-accent-foreground">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{title}</span>
        </p>
        {isPlaceholderDemo ? <Badge variant="gold">Contoh Aturan Demo</Badge> : null}
      </div>

      {!hasRule ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Pilih aktivitas aktif untuk menghitung estimasi poin.
        </p>
      ) : exceedsMaxQuantity ? (
        <p className="mt-2 text-sm font-medium text-destructive">
          Kuantitas melebihi batas maksimal klaim per pengajuan.
        </p>
      ) : insufficientMetric ? (
        <div className="mt-2 space-y-1">
          <p className="text-base font-semibold text-foreground">Estimasi belum dapat dihitung</p>
          <p className="text-xs text-muted-foreground">
            Masukkan kuantitas atau nilai pencapaian di atas agar estimasi dapat dihitung sesuai
            aturan aktif.
          </p>
        </div>
      ) : (
        <p className="mt-1.5 text-[28px] font-semibold tracking-tight text-foreground tabular-nums">
          {formatPoints(estimatedPoints)} poin
        </p>
      )}

      {hasRule && ruleName ? (
        <div className="mt-2 space-y-1 text-xs text-muted-foreground">
          <p>
            Skema aktif: <span className="font-medium text-foreground">{ruleName}</span> (Rentang{' '}
            {formatPoints(basePoints)}–{formatPoints(maxPoints)} poin)
          </p>
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
            <span>Poin akan masuk ke klasemen setelah pengajuan disetujui.</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
