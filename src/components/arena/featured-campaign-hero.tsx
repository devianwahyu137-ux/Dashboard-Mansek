import { ArrowRight, CalendarClock, Flame, Plus, Sparkles } from 'lucide-react';
import Link from 'next/link';

import { ArenaHeroIllustration } from '@/components/arena/illustrations';
import { ProgressBar } from '@/components/ui/progress-bar';
import { formatPoints } from '@/lib/utils';

interface FeaturedCampaignHeroProps {
  campaignId: string;
  title: string;
  description: string;
  periodLabel?: string;
  deadlineLabel: string;
  isDemo?: boolean;
  verifiedPoints: number;
  targetPoints: number | null;
  targetLabel: string;
  categories?: readonly string[];
  primaryActionHref?: string;
}

export function FeaturedCampaignHero({
  campaignId,
  title,
  description,
  periodLabel,
  deadlineLabel,
  isDemo = false,
  verifiedPoints,
  targetPoints,
  targetLabel,
  categories = [],
  primaryActionHref,
}: FeaturedCampaignHeroProps) {
  const actionHref = primaryActionHref ?? `/employee/submissions/new?campaign=${campaignId}`;

  return (
    <section
      aria-label="Kompetisi aktif utama"
      className="arena-enter relative overflow-hidden rounded-xl border border-[#1B3E5D]/35 bg-gradient-to-br from-[#10273D] via-[#153350] to-[#1B3E5D] p-4 text-[#F7F5F0] shadow-[var(--surface-shadow-md)] dark:border-border dark:bg-[#112438] sm:p-5"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#C9A66B] via-[#E5C992] to-[#16856E]"
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_auto] lg:items-center lg:gap-6">
        {/* Left: Compact status strip, title, concise description, and target bar */}
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 text-xs font-medium text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-success" aria-hidden="true" />
              Kompetisi Berjalan
            </span>
            {isDemo ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-brand-gold/45 bg-brand-gold/15 px-2.5 py-0.5 text-xs font-medium text-[#F5D89B]">
                <Flame className="h-3 w-3" aria-hidden="true" />
                Demo Sintetis
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5 text-xs text-white/80 tabular-nums">
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-brand-gold" aria-hidden="true" />
              <span>Batas klaim: {deadlineLabel}</span>
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-semibold tracking-tight text-white sm:text-[22px] sm:leading-tight">
              {title}
            </h2>
            <p className="max-w-2xl line-clamp-2 text-xs leading-5 text-white/80 sm:text-sm sm:leading-6">
              {description}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/75">
              {periodLabel ? <span>Periode: {periodLabel}</span> : null}
              {categories.length > 0 ? <span>· {categories.join(' · ')}</span> : null}
            </div>
          </div>

          <div className="rounded-lg border border-white/12 bg-white/6 px-3.5 py-2.5">
            {targetPoints && targetPoints > 0 ? (
              <ProgressBar
                label={targetLabel}
                value={verifiedPoints}
                max={targetPoints}
                tone="gold"
                surface="inverted"
                valueLabel={`${formatPoints(verifiedPoints)} / ${formatPoints(targetPoints)} poin`}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/85">
                <span className="font-medium text-white">{targetLabel}</span>
                <span className="tabular-nums text-white/80">
                  Evaluasi klasemen berbasis total poin terverifikasi
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Verified Points summary + Editorial SVG motif + Focused CTA pair */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-end lg:justify-center">
          <div className="flex items-center gap-4">
            <div className="rounded-xl border border-brand-gold/35 bg-white/8 px-4 py-2.5 min-w-[164px]">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#F5D89B]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Poin Terverifikasi</span>
              </p>
              <p className="mt-1 text-[26px] leading-none font-semibold tracking-tight text-white tabular-nums">
                {formatPoints(verifiedPoints)}{' '}
                <span className="text-xs font-medium text-white/75">poin</span>
              </p>
            </div>

            <ArenaHeroIllustration className="hidden lg:flex shrink-0" />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0 sm:items-center">
            <Link
              href={`/employee/campaigns/${campaignId}`}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/25 bg-white/8 px-4 text-sm font-medium text-white transition-colors hover:bg-white/15 md:min-h-10"
            >
              <span>Detail Kompetisi</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              href={actionHref}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-4 text-sm font-semibold text-[#14283E] transition-opacity hover:opacity-95 md:min-h-10"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ajukan Pencapaian</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
