import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

import { StaticIllustration, type StaticIllustrationName } from '@/components/arena/illustrations';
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
  { illustration: StaticIllustrationName; defaultNote: string; ctaLabel: string }
> = {
  TRADING_SAHAM: {
    illustration: 'cat-trading',
    defaultNote: 'Status bursa (Open/Closed) terpisah dari status tinjauan pengajuan.',
    ctaLabel: 'Ajukan Trading',
  },
  GENERAL_EVENT: {
    illustration: 'cat-event',
    defaultNote: 'Kontribusi acara, edukasi, townhall, dan program tim Area 3.',
    ctaLabel: 'Ajukan Event',
  },
  RATING_RACING: {
    illustration: 'cat-rating',
    defaultNote: 'Capaian peringkat layanan dan target akselerasi periode aktif.',
    ctaLabel: 'Ajukan Rating',
  },
};

export function CompetitionCategoryGrid({
  categories,
  campaignId,
  eligible = true,
}: {
  categories: readonly CategoryShowcaseItem[];
  campaignId?: string;
  eligible?: boolean;
}) {
  const gridColsClass =
    categories.length === 1
      ? 'md:grid-cols-1 max-w-xl'
      : categories.length === 2
        ? 'md:grid-cols-2'
        : 'md:grid-cols-2 lg:grid-cols-3';

  return (
    <div className={cn('grid gap-4', gridColsClass)}>
      {categories.map((cat) => {
        const meta = CATEGORY_META[cat.code] ?? {
          illustration: 'cat-event' as StaticIllustrationName,
          defaultNote: cat.description,
          ctaLabel: 'Ajukan',
        };
        const submitHref = campaignId
          ? `/employee/submissions/new?campaign=${campaignId}&category=${cat.id}`
          : `/employee/submissions/new?category=${cat.id}`;

        return (
          <Card key={cat.id} variant="interactive" className="flex flex-col justify-between">
            <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <StaticIllustration name={meta.illustration} width={44} height={44} eager />
                  {cat.isDemo ? <Badge variant="gold">Contoh Aturan</Badge> : null}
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
                    className="inline-flex min-h-10 items-center text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Lihat aturan
                  </Link>
                ) : (
                  <span />
                )}
                {eligible && cat.activitiesCount > 0 ? (
                  <Link
                    href={submitHref}
                    className={buttonVariants({
                      variant: 'default',
                      size: 'sm',
                    })}
                  >
                    <span>{meta.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    {cat.activitiesCount === 0 ? 'Belum tersedia' : 'Khusus peserta terdaftar'}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
