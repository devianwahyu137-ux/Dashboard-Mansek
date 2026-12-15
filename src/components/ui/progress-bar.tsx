import { cn } from '@/lib/utils';

interface ProgressBarProps {
  label: string;
  value: number;
  max: number;
  tone?: 'navy' | 'gold' | 'success';
  valueLabel?: string;
  surface?: 'default' | 'inverted';
}

export function ProgressBar({
  label,
  value,
  max,
  tone = 'gold',
  valueLabel,
  surface = 'default',
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const percentage = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  const isInverted = surface === 'inverted';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span
          className={cn('truncate font-medium', isInverted ? 'text-white/90' : 'text-foreground')}
        >
          {label}
        </span>
        <span
          className={cn(
            'shrink-0 font-medium tabular-nums',
            isInverted ? 'text-white/80' : 'text-muted-foreground',
          )}
        >
          {valueLabel ?? `${value} / ${max} (${percentage}%)`}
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
        aria-valuenow={percentage}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-300',
            tone === 'success'
              ? 'bg-brand-success'
              : tone === 'navy'
                ? 'bg-primary'
                : 'bg-brand-gold',
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
