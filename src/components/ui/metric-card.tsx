import type { LucideIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  label: string;
  value: string;
  detail?: string;
  icon?: LucideIcon;
  accent?: 'gold' | 'success' | 'neutral';
}

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  accent = 'neutral',
}: MetricCardProps) {
  const iconBoxClass =
    accent === 'gold'
      ? 'border-brand-gold/35 bg-accent text-accent-foreground'
      : accent === 'success'
        ? 'border-brand-success/35 bg-success-surface text-success'
        : 'border-border bg-muted text-muted-foreground';

  return (
    <Card className="min-w-0">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2.5">
          <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground leading-4">
            {label}
          </CardTitle>
          {Icon ? (
            <div
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border',
                iconBoxClass,
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
            </div>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="pb-4">
        <p className="font-mono text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
        {detail ? <p className="mt-1.5 text-xs text-muted-foreground leading-4">{detail}</p> : null}
      </CardContent>
    </Card>
  );
}
