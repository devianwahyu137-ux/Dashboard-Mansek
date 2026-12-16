import { Award, Crown, Medal } from 'lucide-react';

import { RegionalAccentMark, StaticIllustration } from '@/components/arena/illustrations';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn, formatPoints, getUserInitials } from '@/lib/utils';

export interface LeaderboardDisplayRow {
  userId: string;
  rank: number;
  fullName: string;
  employeeCode: string;
  regionName: string;
  points: number;
  approvedCount?: number;
  isCurrentUser?: boolean;
  isTied?: boolean;
}

const PODIUM_TIER_STYLES: Record<
  1 | 2 | 3,
  {
    cardClass: string;
    iconBoxClass: string;
    avatarClass: string;
    tierName: string;
  }
> = {
  1: {
    cardClass: 'border-brand-gold/60 bg-accent/35 dark:bg-accent/30',
    iconBoxClass: 'border-brand-gold/50 bg-accent text-accent-foreground',
    avatarClass: 'bg-brand-navy text-brand-gold border border-brand-gold/45',
    tierName: 'Emas',
  },
  2: {
    cardClass: 'border-slate-300 dark:border-slate-600/70',
    iconBoxClass:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
    avatarClass: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
    tierName: 'Perak',
  },
  3: {
    cardClass: 'border-amber-700/35 dark:border-amber-600/40',
    iconBoxClass:
      'border-amber-700/30 bg-amber-50 text-amber-800 dark:border-amber-600/40 dark:bg-amber-950/50 dark:text-amber-300',
    avatarClass: 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200',
    tierName: 'Perunggu',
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
            'inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md px-1.5 text-xs font-semibold tabular-nums',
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
          {row.isTied ? ' (Seri)' : ''}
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
          {getUserInitials(row.fullName)}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-medium text-foreground">{row.fullName}</p>
            {row.isCurrentUser ? <Badge variant="navy">Anda</Badge> : null}
          </div>
          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <RegionalAccentMark regionName={row.regionName} />
            <span className="truncate">{row.regionName}</span>
            {typeof row.approvedCount === 'number' ? (
              <span className="sm:hidden">· {row.approvedCount} klaim</span>
            ) : null}
          </p>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums text-foreground">
          {formatPoints(row.points)}
        </p>
        <p className="text-[11px] text-muted-foreground">poin</p>
      </div>
    </div>
  );
}

export function ResponsivePodium({ entries }: { entries: readonly LeaderboardDisplayRow[] }) {
  const topThree = entries.slice(0, 3);
  if (topThree.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-elevated/45 px-5 py-6 text-center">
        <StaticIllustration name="empty-competitions" width={72} height={60} eager />
        <p className="text-sm font-semibold text-foreground">Podium Teratas Masih Terbuka</p>
        <p className="max-w-md text-xs text-muted-foreground">
          Peserta dengan poin terverifikasi tertinggi pada cakupan ini akan menempati posisi podium.
        </p>
      </div>
    );
  }

  // Detect ties accurately so tied top ranks do not imply a sole winner
  const rankCounts = new Map<number, number>();
  for (const row of entries) {
    rankCounts.set(row.rank, (rankCounts.get(row.rank) ?? 0) + 1);
  }

  const gridColsClass =
    topThree.length === 1
      ? 'mx-auto max-w-md md:grid-cols-1'
      : topThree.length === 2
        ? 'md:grid-cols-2'
        : 'md:grid-cols-3 md:items-end';

  return (
    <div className={cn('grid gap-3.5', gridColsClass)} aria-label="Podium peringkat teratas">
      {topThree.map((entry, idx) => {
        const tierKey = (
          entry.rank === 1 || entry.rank === 2 || entry.rank === 3 ? entry.rank : 3
        ) as 1 | 2 | 3;
        const style = PODIUM_TIER_STYLES[tierKey];
        const Icon = entry.rank === 1 ? Crown : entry.rank === 2 ? Medal : Award;
        const isTied = (rankCounts.get(entry.rank) ?? 0) > 1;
        const podiumRevealClass =
          tierKey === 1 ? 'arena-podium-1' : tierKey === 2 ? 'arena-podium-2' : 'arena-podium-3';
        // Mobile keeps DOM order (#1 -> #2 -> #3); desktop 3-slot centers slot 0 (#1) above #2/#3
        const desktopOrderClass =
          topThree.length === 3
            ? idx === 0
              ? 'md:order-2 md:pb-6'
              : idx === 1
                ? 'md:order-1'
                : 'md:order-3'
            : undefined;

        return (
          <Card
            key={entry.userId}
            variant={entry.rank === 1 ? 'elevated' : 'default'}
            className={cn(
              'arena-interactive relative overflow-hidden p-4 sm:p-5',
              style.cardClass,
              podiumRevealClass,
              desktopOrderClass,
            )}
          >
            {entry.rank === 1 ? (
              <>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-brand-gold via-[#E8CC8E] to-brand-gold"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none -right-6 -top-6 absolute h-24 w-24 rounded-full bg-brand-gold/12 blur-xl"
                />
              </>
            ) : null}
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
                  {style.tierName} · #{entry.rank}
                  {isTied ? ' (Seri)' : ''}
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
                {getUserInitials(entry.fullName)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-foreground">{entry.fullName}</p>
                <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                  <RegionalAccentMark regionName={entry.regionName} />
                  <span className="truncate">{entry.regionName}</span>
                  {typeof entry.approvedCount === 'number'
                    ? ` · ${entry.approvedCount} disetujui`
                    : ''}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-baseline justify-between border-t border-border/80 pt-3">
              <span className="text-xs text-muted-foreground">Poin terverifikasi</span>
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {formatPoints(entry.points)}{' '}
                <span className="text-xs font-normal text-muted-foreground">poin</span>
              </span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
