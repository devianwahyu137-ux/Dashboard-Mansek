import type { LucideIcon } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  label: string;
  value: string;
  detail?: string;
  icon?: LucideIcon;
  accent?: 'navy' | 'gold' | 'success' | 'neutral';
  className?: string;
}

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  accent = 'neutral',
  className,
}: MetricCardProps) {
  const iconBoxClass =
    accent === 'gold'
      ? 'border-brand-gold/35 bg-accent text-accent-foreground'
      : accent === 'success'
        ? 'border-brand-success/30 bg-success-surface text-success'
        : accent === 'navy'
          ? 'border-primary/25 bg-primary/10 text-primary dark:text-foreground'
          : 'border-border bg-elevated text-muted-foreground';

  return (
    <Card className={cn('min-w-0 p-4 sm:p-5', className)}>
      <div className="flex items-start justify-between gap-2.5">
        <p className="text-[12px] font-medium tracking-tight text-muted-foreground leading-4">
          {label}
        </p>
        {Icon ? (
          <div
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
              iconBoxClass,
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
          </div>
        ) : null}
      </div>
      <p className="mt-2.5 text-[26px] leading-[1.15] font-semibold tracking-[-0.02em] text-foreground tabular-nums sm:text-[28px]">
        {value}
      </p>
      {detail ? <p className="mt-1.5 text-xs leading-4 text-muted-foreground">{detail}</p> : null}
    </Card>
  );
}
