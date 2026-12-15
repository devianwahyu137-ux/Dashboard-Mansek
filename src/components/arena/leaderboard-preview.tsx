import { Award, Crown, Medal } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface LeaderboardDisplayRow {
  userId: string;
  rank: number;
  fullName: string;
  employeeCode: string;
  regionName: string;
  points: number;
  approvedCount?: number;
  isCurrentUser?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'A3';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

const PODIUM_TIER_STYLES: Record<
  1 | 2 | 3,
  {
    cardClass: string;
    iconBoxClass: string;
    avatarClass: string;
    tierLabel: string;
  }
> = {
  1: {
    cardClass: 'border-brand-gold/60 bg-gradient-to-b from-accent/45 to-card',
    iconBoxClass: 'border-brand-gold/50 bg-accent text-accent-foreground',
    avatarClass: 'bg-brand-navy text-brand-gold border border-brand-gold/45',
    tierLabel: 'Emas · Peringkat #1',
  },
  2: {
    cardClass: 'border-slate-300 dark:border-slate-600/70',
    iconBoxClass:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
    avatarClass: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
    tierLabel: 'Perak · Peringkat #2',
  },
  3: {
    cardClass: 'border-amber-700/35 dark:border-amber-600/40',
    iconBoxClass:
      'border-amber-700/30 bg-amber-50 text-amber-800 dark:border-amber-600/40 dark:bg-amber-950/50 dark:text-amber-300',
    avatarClass: 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200',
    tierLabel: 'Perunggu · Peringkat #3',
  },
};

export function LeaderboardRowItem({ row }: { row: LeaderboardDisplayRow }) {
  const isTopThree = row.rank <= 3;

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors',
        row.isCurrentUser ? 'border border-brand-gold/45 bg-accent/65' : 'hover:bg-muted/50',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums',
            row.rank === 1
              ? 'border border-brand-gold/50 bg-accent text-accent-foreground'
              : row.rank === 2
                ? 'border border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
                : row.rank === 3
                  ? 'border border-amber-700/35 bg-amber-50 text-amber-800 dark:border-amber-600/40 dark:bg-amber-950/50 dark:text-amber-300'
                  : isTopThree
                    ? 'border border-border bg-elevated text-foreground'
                    : 'text-muted-foreground',
          )}
        >
          #{row.rank}
        </span>
        <div
          aria-hidden="true"
          className={cn(
            'hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold sm:flex',
            row.isCurrentUser
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {getInitials(row.fullName)}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-medium text-foreground">{row.fullName}</p>
            {row.isCurrentUser ? <Badge variant="navy">Anda</Badge> : null}
          </div>
          <p className="truncate text-xs text-muted-foreground">{row.regionName}</p>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums text-foreground">{row.points}</p>
        <p className="text-[11px] text-muted-foreground">poin</p>
      </div>
    </div>
  );
}

export function ResponsivePodium({ entries }: { entries: readonly LeaderboardDisplayRow[] }) {
  const topThree = entries.slice(0, 3);
  if (topThree.length === 0) return null;

  const slotOrder = topThree.length === 3 ? [topThree[1]!, topThree[0]!, topThree[2]!] : topThree;

  const gridColsClass =
    topThree.length === 1
      ? 'md:grid-cols-1 max-w-md'
      : topThree.length === 2
        ? 'md:grid-cols-2'
        : 'md:grid-cols-3 md:items-end';

  return (
    <div className={cn('grid gap-3.5', gridColsClass)} aria-label="Podium peringkat teratas">
      {slotOrder.map((entry) => {
        const tierKey = (
          entry.rank === 1 || entry.rank === 2 || entry.rank === 3 ? entry.rank : 3
        ) as 1 | 2 | 3;
        const style = PODIUM_TIER_STYLES[tierKey];
        const Icon = entry.rank === 1 ? Crown : entry.rank === 2 ? Medal : Award;

        return (
          <Card
            key={entry.userId}
            variant={entry.rank === 1 ? 'elevated' : 'default'}
            className={cn(
              'p-4 sm:p-5',
              style.cardClass,
              entry.rank === 1 && topThree.length === 3 && 'md:pb-6',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'inline-flex h-8 w-8 items-center justify-center rounded-lg border',
                    style.iconBoxClass,
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {style.tierLabel}
                </span>
              </div>
              {entry.isCurrentUser ? <Badge variant="navy">Anda</Badge> : null}
            </div>

            <div className="mt-4 flex items-center gap-3">
              <div
                aria-hidden="true"
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  style.avatarClass,
                )}
              >
                {getInitials(entry.fullName)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-foreground">{entry.fullName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {entry.regionName}
                  {typeof entry.approvedCount === 'number'
                    ? ` · ${entry.approvedCount} disetujui`
                    : ''}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-baseline justify-between border-t border-border/80 pt-3">
              <span className="text-xs text-muted-foreground">Poin terverifikasi</span>
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {entry.points}{' '}
                <span className="text-xs font-normal text-muted-foreground">poin</span>
              </span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
