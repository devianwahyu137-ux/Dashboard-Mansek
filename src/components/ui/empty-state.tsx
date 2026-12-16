import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { StaticIllustration, type StaticIllustrationName } from '@/components/arena/illustrations';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  illustration?: StaticIllustrationName;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  illustration,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-xl border border-dashed border-border bg-elevated/45 px-6 py-9 text-center',
        className,
      )}
    >
      {illustration ? (
        <div className="mb-3">
          <StaticIllustration name={illustration} width={88} height={72} />
        </div>
      ) : (
        <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card shadow-[var(--surface-shadow)]">
          <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" strokeWidth={1.75} />
        </div>
      )}
      <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
