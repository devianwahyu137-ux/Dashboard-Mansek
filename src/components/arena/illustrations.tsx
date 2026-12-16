'use client';

import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

export type StaticIllustrationName =
  | 'empty-queue'
  | 'empty-chart'
  | 'empty-competitions'
  | 'empty-filter'
  | 'cat-trading'
  | 'cat-event'
  | 'cat-rating';

export function StaticIllustration({
  name,
  width,
  height,
  eager = false,
  className,
}: {
  name: StaticIllustrationName;
  width: number;
  height: number;
  eager?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Static vector SVG assets served cleanly with explicit intrinsic bounds and zero heavy JS hydration
    <img
      src={`/illustrations/${name}.svg`}
      alt=""
      aria-hidden="true"
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={cn('select-none', className)}
    />
  );
}

/**
 * Geometric corporate performance podium & orbital motif for FeaturedCampaignHero.
 * Automatically pauses CSS animations when scrolled offscreen or document is hidden,
 * and allows explicit pause/resume beside the global reduced-motion preference.
 */
export function ArenaHeroIllustration({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          setInView(entries[0].isIntersecting);
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisChange = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  const paused = userPaused || !inView || !tabVisible;

  return (
    <div
      ref={containerRef}
      data-motion-paused={paused ? 'true' : undefined}
      className={cn('relative flex items-center justify-center', className)}
    >
      <svg
        viewBox="0 0 180 128"
        width="180"
        height="128"
        fill="none"
        aria-hidden="true"
        className="h-auto w-full max-w-[180px]"
      >
        {/* Ambient calibrated concentric arcs */}
        <circle
          cx="90"
          cy="64"
          r="52"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          strokeDasharray="4 5"
          className="arena-orbit"
        />
        <circle cx="90" cy="64" r="36" stroke="rgba(231,189,115,0.22)" strokeWidth="1" />

        {/* Ascending Podium Columns */}
        <rect
          x="38"
          y="72"
          width="24"
          height="32"
          rx="4"
          fill="rgba(255,255,255,0.09)"
          stroke="rgba(255,255,255,0.24)"
          strokeWidth="1.25"
        />
        <rect
          x="74"
          y="46"
          width="32"
          height="58"
          rx="5"
          fill="rgba(231,189,115,0.18)"
          stroke="#E7BD73"
          strokeWidth="1.5"
        />
        <rect
          x="118"
          y="60"
          width="24"
          height="44"
          rx="4"
          fill="rgba(70,184,155,0.16)"
          stroke="rgba(70,184,155,0.55)"
          strokeWidth="1.25"
        />

        {/* Trajectory Performance Arc */}
        <path
          d="M28 70L52 54L88 30L132 42L154 24"
          stroke="#46B89B"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="88" cy="30" r="4" fill="#E7BD73" className="arena-float" />
        <circle cx="154" cy="24" r="3" fill="#46B89B" />

        {/* Crest emblem */}
        <path
          d="M90 14L91.8 18.2L96.3 18.7L92.9 21.7L93.8 26.1L90 23.8L86.2 26.1L87.1 21.7L83.7 18.7L88.2 18.2L90 14Z"
          fill="#E7BD73"
        />
      </svg>

      <button
        type="button"
        onClick={() => setUserPaused((prev) => !prev)}
        aria-label={userPaused ? 'Putar animasi dekoratif' : 'Jeda animasi dekoratif'}
        title={userPaused ? 'Putar animasi dekoratif' : 'Jeda animasi dekoratif'}
        className="absolute right-0 bottom-0 inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-white/8 text-white/75 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
      >
        {userPaused ? (
          <Play className="h-3 w-3" aria-hidden="true" />
        ) : (
          <Pause className="h-3 w-3" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

/**
 * Subtle editorial geometry for desktop/tablet Login narrative side panel.
 * Respects reduced-motion and provides explicit pause control for calm ambient motion.
 */
export function LoginArenaIllustration({ className }: { className?: string }) {
  const [userPaused, setUserPaused] = useState(false);

  return (
    <div
      data-motion-paused={userPaused ? 'true' : undefined}
      className={cn('relative inline-flex items-center justify-center', className)}
    >
      <svg
        viewBox="0 0 220 76"
        width="220"
        height="76"
        fill="none"
        aria-hidden="true"
        className="h-auto w-full max-w-[220px]"
      >
        <line
          x1="8"
          y1="64"
          x2="212"
          y2="64"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <rect x="20" y="42" width="16" height="22" rx="3" fill="rgba(255,255,255,0.12)" />
        <rect x="44" y="30" width="16" height="34" rx="3" fill="rgba(255,255,255,0.2)" />
        <rect
          x="68"
          y="18"
          width="18"
          height="46"
          rx="4"
          fill="rgba(231,189,115,0.28)"
          stroke="#E7BD73"
          strokeWidth="1.25"
        />
        <rect x="94" y="28" width="16" height="36" rx="3" fill="rgba(70,184,155,0.24)" />
        <rect x="118" y="38" width="16" height="26" rx="3" fill="rgba(255,255,255,0.12)" />
        <path
          d="M28 36L52 24L77 12L102 22L126 30"
          stroke="#E7BD73"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="77" cy="12" r="3.5" fill="#E7BD73" className="arena-float" />
        <circle
          cx="172"
          cy="36"
          r="18"
          stroke="rgba(231,189,115,0.35)"
          strokeDasharray="3 4"
          className="arena-orbit"
        />
        <path
          d="M165 36.5L170 41.5L180 31.5"
          stroke="#46B89B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>

      <button
        type="button"
        onClick={() => setUserPaused((prev) => !prev)}
        aria-label={userPaused ? 'Putar ilustrasi login' : 'Jeda ilustrasi login'}
        title={userPaused ? 'Putar ilustrasi' : 'Jeda ilustrasi'}
        className="absolute right-0 bottom-0 inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-white/10 text-white/75 transition-colors hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
      >
        {userPaused ? (
          <Play className="h-2.5 w-2.5" aria-hidden="true" />
        ) : (
          <Pause className="h-2.5 w-2.5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

/**
 * Distinct non-map geometric accent mark per Area 3 region.
 */
export function RegionalAccentMark({ regionName }: { regionName?: string | null }) {
  const key = regionName?.toLowerCase() ?? '';
  const colorClass = key.includes('jabar')
    ? 'bg-brand-success'
    : key.includes('jateng')
      ? 'bg-brand-gold'
      : key.includes('kalimantan')
        ? 'bg-primary dark:bg-[#6BA5E7]'
        : 'bg-muted-foreground';

  return (
    <span
      aria-hidden="true"
      className={cn('inline-block h-2 w-2 shrink-0 rounded-[2px] rotate-45', colorClass)}
    />
  );
}
