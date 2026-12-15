import { ArrowRight, CalendarClock, Flame, Plus, Sparkles } from 'lucide-react';
import Link from 'next/link';

import { ProgressBar } from '@/components/ui/progress-bar';

interface FeaturedCampaignHeroProps {
  campaignId: string;
  title: string;
  description: string;
  periodLabel?: string;
  deadlineLabel: string;
  isDemo?: boolean;
  verifiedPoints: number;
  targetPoints: number;
  targetLabel: string;
  categories?: readonly string[];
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
}: FeaturedCampaignHeroProps) {
  return (
    <section
      aria-label="Kompetisi aktif utama"
      className="relative overflow-hidden rounded-xl border border-primary/20 bg-brand-navy p-5 text-white shadow-[var(--surface-shadow-md)] dark:border-border dark:bg-[#13253D] sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-brand-gold"
      />

      <div className="flex flex-col gap-5">
        {/* Top Metadata Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-success" aria-hidden="true" />
              Kompetisi Berjalan
            </span>
            {isDemo ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-brand-gold/45 bg-brand-gold/15 px-2.5 py-1 text-xs font-medium text-[#F5D89B]">
                <Flame className="h-3 w-3" aria-hidden="true" />
                Demo Sintetis
              </span>
            ) : null}
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs text-white/80 tabular-nums">
            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-brand-gold" aria-hidden="true" />
            <span>Batas klaim: {deadlineLabel}</span>
          </span>
        </div>

        {/* Title + Highlighted Personal Verified Points */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 space-y-2">
            <h2 className="text-xl font-semibold tracking-tight text-white sm:text-[24px]">
              {title}
            </h2>
            <p className="max-w-2xl line-clamp-2 text-sm leading-6 text-white/80">{description}</p>
            {periodLabel ? (
              <p className="text-xs font-medium text-white/75">Periode aktif: {periodLabel}</p>
            ) : null}
          </div>

          <div className="shrink-0 rounded-xl border border-brand-gold/35 bg-white/8 px-4 py-3 sm:min-w-[180px]">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#F5D89B]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Poin Terverifikasi</span>
            </p>
            <p className="mt-1 text-[28px] leading-none font-semibold tracking-tight text-white tabular-nums">
              {verifiedPoints} <span className="text-xs font-medium text-white/75">poin</span>
            </p>
          </div>
        </div>

        {categories.length > 0 ? (
          <div className="flex flex-wrap gap-1.5" aria-label="Kategori kompetisi">
            {categories.map((cat) => (
              <span
                key={cat}
                className="rounded-md border border-white/15 bg-white/8 px-2.5 py-1 text-xs font-medium text-white/90"
              >
                {cat}
              </span>
            ))}
          </div>
        ) : null}

        <div className="rounded-lg border border-white/12 bg-white/6 p-3.5 sm:p-4">
          <ProgressBar
            label={targetLabel}
            value={verifiedPoints}
            max={targetPoints}
            tone="gold"
            surface="inverted"
            valueLabel={`${verifiedPoints} / ${targetPoints} poin`}
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p className="text-xs text-white/75 sm:max-w-md">
            Poin akan masuk ke klasemen setelah pengajuan disetujui.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0 sm:items-center">
            <Link
              href={`/employee/campaigns/${campaignId}`}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/25 bg-white/8 px-4 text-sm font-medium text-white transition-colors hover:bg-white/15"
            >
              <span>Detail Kompetisi</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              href={`/employee/submissions/new?campaign=${campaignId}`}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-4 text-sm font-semibold text-[#14283E] transition-opacity hover:opacity-95"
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
