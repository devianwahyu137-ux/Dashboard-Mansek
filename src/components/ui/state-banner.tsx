import { AlertCircle, CheckCircle2, Info, Lock, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export type StateBannerTone = 'error' | 'success' | 'warning' | 'info' | 'denied' | 'disabled';

interface StateBannerProps {
  tone?: StateBannerTone;
  title?: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

const TONE_MAP: Record<
  StateBannerTone,
  { icon: typeof Info; role: 'alert' | 'status'; classes: string; iconClass: string }
> = {
  error: {
    icon: AlertCircle,
    role: 'alert',
    classes: 'border-destructive/30 bg-destructive-surface text-destructive',
    iconClass: 'text-destructive',
  },
  denied: {
    icon: ShieldAlert,
    role: 'alert',
    classes: 'border-destructive/30 bg-destructive-surface text-destructive',
    iconClass: 'text-destructive',
  },
  success: {
    icon: CheckCircle2,
    role: 'status',
    classes: 'border-brand-success/35 bg-success-surface text-success',
    iconClass: 'text-success',
  },
  warning: {
    icon: AlertCircle,
    role: 'status',
    classes: 'border-brand-gold/40 bg-accent text-accent-foreground',
    iconClass: 'text-accent-foreground',
  },
  info: {
    icon: Info,
    role: 'status',
    classes: 'border-border bg-elevated text-foreground',
    iconClass: 'text-primary dark:text-brand-gold',
  },
  disabled: {
    icon: Lock,
    role: 'status',
    classes: 'border-border bg-muted/60 text-muted-foreground',
    iconClass: 'text-muted-foreground',
  },
};

export function StateBanner({
  tone = 'info',
  title,
  description,
  action,
  className,
}: StateBannerProps) {
  const config = TONE_MAP[tone];
  const Icon = config.icon;

  return (
    <div
      role={config.role}
      className={cn(
        'flex flex-col gap-3 rounded-xl border px-4 py-3.5 text-sm sm:flex-row sm:items-start sm:justify-between',
        config.classes,
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', config.iconClass)} aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          {title ? <p className="font-semibold leading-5">{title}</p> : null}
          <p className={cn('leading-5', title ? 'text-xs opacity-90' : 'text-sm')}>{description}</p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
