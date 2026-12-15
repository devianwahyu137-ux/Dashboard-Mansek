import { ArrowRight, CalendarCheck2, Gauge, TrendingUp } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface CategoryShowcaseItem {
  id: string;
  code: string;
  name: string;
  description: string;
  activitiesCount: number;
  pointsRangeLabel: string;
  contextNote: string;
  isDemo: boolean;
}

const CATEGORY_META: Record<
  string,
  { icon: typeof TrendingUp; accentClass: string; defaultNote: string; ctaLabel: string }
> = {
  TRADING_SAHAM: {
    icon: TrendingUp,
    accentClass: 'border-primary/25 bg-primary/10 text-primary dark:text-foreground',
    defaultNote: 'Status bursa (Open/Closed) terpisah dari status tinjauan pengajuan.',
    ctaLabel: 'Ajukan Trading',
  },
  GENERAL_EVENT: {
    icon: CalendarCheck2,
    accentClass: 'border-brand-success/30 bg-success-surface text-success',
    defaultNote: 'Kontribusi acara, edukasi, townhall, dan program tim Area 3.',
    ctaLabel: 'Ajukan Event',
  },
  RATING_RACING: {
    icon: Gauge,
    accentClass: 'border-brand-gold/40 bg-accent text-accent-foreground',
    defaultNote: 'Capaian peringkat layanan dan target akselerasi periode aktif.',
    ctaLabel: 'Ajukan Rating',
  },
};

export function CompetitionCategoryGrid({
  categories,
  campaignId,
}: {
  categories: readonly CategoryShowcaseItem[];
  campaignId?: string;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {categories.map((cat) => {
        const meta = CATEGORY_META[cat.code] ?? {
          icon: CalendarCheck2,
          accentClass: 'border-border bg-elevated text-foreground',
          defaultNote: cat.description,
          ctaLabel: 'Ajukan',
        };
        const Icon = meta.icon;
        const submitHref = campaignId
          ? `/employee/submissions/new?campaign=${campaignId}&category=${cat.id}`
          : `/employee/submissions/new?category=${cat.id}`;

        return (
          <Card key={cat.id} variant="interactive" className="flex flex-col justify-between">
            <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border',
                      meta.accentClass,
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
                  </div>
                  {cat.isDemo ? <Badge variant="gold">Demo</Badge> : null}
                </div>

                <div>
                  <h3 className="text-base font-semibold tracking-tight text-foreground">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {cat.contextNote || meta.defaultNote}
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border/70 bg-elevated/60 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">
                    {cat.activitiesCount} aktivitas aktif
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {cat.pointsRangeLabel}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                {campaignId ? (
                  <Link
                    href={`/employee/campaigns/${campaignId}`}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Lihat aturan
                  </Link>
                ) : (
                  <span />
                )}
                <Link
                  href={submitHref}
                  className={buttonVariants({
                    variant: cat.activitiesCount > 0 ? 'default' : 'outline',
                    size: 'sm',
                  })}
                >
                  <span>{meta.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
