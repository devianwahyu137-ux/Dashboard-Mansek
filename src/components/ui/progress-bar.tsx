import { cn, formatPoints } from '@/lib/utils';

interface ProgressBarProps {
  label: string;
  value: number;
  max: number;
  tone?: 'navy' | 'gold' | 'success';
  valueLabel?: string;
  surface?: 'default' | 'inverted';
  showExceededNote?: boolean;
}

export function ProgressBar({
  label,
  value,
  max,
  tone = 'gold',
  valueLabel,
  surface = 'default',
  showExceededNote = true,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const rawPercentage = Math.max(0, Math.round((value / safeMax) * 100));
  const visualPercentage = Math.min(100, rawPercentage);
  const exceededBy = max > 0 && value > max ? value - max : 0;

  const isInverted = surface === 'inverted';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
        <span
          className={cn(
            'min-w-0 font-medium leading-4',
            isInverted ? 'text-white/95' : 'text-foreground',
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            'shrink-0 font-medium tabular-nums',
            isInverted ? 'text-white/85' : 'text-muted-foreground',
          )}
        >
          {valueLabel ?? `${formatPoints(value)} / ${formatPoints(max)} (${rawPercentage}%)`}
        </span>
      </div>
      <div
        className={cn(
          'h-2 w-full overflow-hidden rounded-full',
          isInverted ? 'bg-white/15' : 'bg-muted',
        )}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={visualPercentage}
        aria-valuetext={`${formatPoints(value)} dari ${formatPoints(max)} poin (${rawPercentage}%)`}
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-300 ease-out',
            tone === 'success'
              ? 'bg-brand-success'
              : tone === 'navy'
                ? 'bg-primary'
                : 'bg-brand-gold',
          )}
          style={{ width: `${visualPercentage}%` }}
        />
      </div>
      {showExceededNote && exceededBy > 0 ? (
        <p
          className={cn(
            'text-[11px] font-medium tabular-nums',
            isInverted ? 'text-[#7FE0C6]' : 'text-success',
          )}
        >
          Target terlampaui +{formatPoints(exceededBy)} poin (capaian aktual {rawPercentage}%)
        </p>
      ) : null}
    </div>
  );
}
