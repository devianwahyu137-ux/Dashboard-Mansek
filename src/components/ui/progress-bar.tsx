import { cn } from '@/lib/utils';

interface ProgressBarProps {
  label: string;
  value: number;
  max: number;
  tone?: 'gold' | 'success';
  valueLabel?: string;
}

export function ProgressBar({ label, value, max, tone = 'gold', valueLabel }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const percentage = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-foreground truncate">{label}</span>
        <span className="font-mono text-muted-foreground tabular-nums shrink-0">
          {valueLabel ?? `${value} / ${max} (${percentage}%)`}
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-sm bg-muted"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <div
          className={cn(
            'h-full transition-all',
            tone === 'success' ? 'bg-success' : 'bg-brand-gold',
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
