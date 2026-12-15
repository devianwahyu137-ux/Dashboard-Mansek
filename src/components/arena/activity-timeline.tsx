import Link from 'next/link';

import { StatusBadge } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';

export interface TimelineEntry {
  id: string;
  title: string;
  subtitle: string;
  status?: string;
  valueLabel?: string;
  valueSublabel?: string;
  href?: string;
}

export function ActivityTimeline({ items }: { items: readonly TimelineEntry[] }) {
  return (
    <ol className="divide-y divide-border/80">
      {items.map((item) => {
        const content = (
          <div className="flex min-h-16 flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary/70 dark:bg-brand-gold"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.subtitle}</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 pl-5 sm:justify-end sm:pl-0">
              {item.status ? <StatusBadge status={item.status} /> : null}
              {item.valueLabel ? (
                <div className="text-right tabular-nums">
                  <p className="text-sm font-semibold text-foreground">{item.valueLabel}</p>
                  {item.valueSublabel ? (
                    <p className="text-[11px] text-muted-foreground">{item.valueSublabel}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        );

        return (
          <li key={item.id}>
            {item.href ? (
              <Link
                href={item.href}
                className={cn(
                  '-mx-2 block rounded-lg px-2 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                )}
              >
                {content}
              </Link>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ol>
  );
}
