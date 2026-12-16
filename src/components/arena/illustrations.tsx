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
        viewBox="0 0 220 82"
        width="220"
        height="82"
        fill="none"
        aria-hidden="true"
        className="h-auto w-full max-w-[220px]"
      >
        <line
          x1="8"
          y1="68"
          x2="212"
          y2="68"
          stroke="rgba(247,245,240,0.22)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          x1="8"
          y1="44"
          x2="146"
          y2="44"
          stroke="rgba(247,245,240,0.08)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <rect x="18" y="46" width="16" height="22" rx="3" fill="rgba(247,245,240,0.12)" />
        <rect x="42" y="34" width="16" height="34" rx="3" fill="rgba(247,245,240,0.2)" />
        <rect
          x="66"
          y="20"
          width="18"
          height="48"
          rx="4"
          fill="rgba(201,166,107,0.26)"
          stroke="#C9A66B"
          strokeWidth="1.25"
        />
        <rect x="92" y="30" width="16" height="38" rx="3" fill="rgba(22,133,110,0.32)" />
        <rect x="116" y="40" width="16" height="28" rx="3" fill="rgba(247,245,240,0.12)" />
        <path
          d="M26 39L50 26L75 13L100 22L124 31"
          stroke="#C9A66B"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="75" cy="13" r="3.5" fill="#C9A66B" className="arena-float" />
        <circle cx="100" cy="22" r="2.75" fill="#16856E" />
        <circle
          cx="174"
          cy="38"
          r="20"
          stroke="rgba(201,166,107,0.38)"
          strokeDasharray="3 4"
          className="arena-orbit"
        />
        <circle cx="174" cy="38" r="13" fill="rgba(22,133,110,0.18)" />
        <path
          d="M167 38.5L172 43.5L182 33.5"
          stroke="#3FB89B"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <button
        type="button"
        onClick={() => setUserPaused((prev) => !prev)}
        aria-label={userPaused ? 'Putar ilustrasi login' : 'Jeda ilustrasi login'}
        title={userPaused ? 'Putar ilustrasi' : 'Jeda ilustrasi'}
        className="absolute right-0 bottom-0 inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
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
 * Original abstract SVG teamwork & 3-region unity motif for external demo fallback.
 */
export function RegionalTeamworkSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 460 88"
      width="460"
      height="88"
      fill="none"
      aria-hidden="true"
      className={cn('select-none', className)}
    >
      <path
        d="M20 70 Q230 16 440 70"
        stroke="rgba(201,166,107,0.45)"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <line
        x1="12"
        y1="72"
        x2="448"
        y2="72"
        stroke="rgba(247,245,240,0.2)"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      {/* Jabar Juara */}
      <circle
        cx="95"
        cy="34"
        r="11"
        fill="rgba(124,92,230,0.28)"
        stroke="#A68BF5"
        strokeWidth="1.5"
      />
      <path
        d="M74 68c0-11 9.4-19 21-19s21 8 21 19"
        fill="rgba(124,92,230,0.2)"
        stroke="#A68BF5"
        strokeWidth="1.5"
      />
      {/* Jateng DIY */}
      <circle
        cx="162"
        cy="30"
        r="12"
        fill="rgba(14,124,144,0.32)"
        stroke="#57BED1"
        strokeWidth="1.5"
      />
      <path
        d="M139 68c0-12 10.3-21 23-21s23 9 23 21"
        fill="rgba(14,124,144,0.22)"
        stroke="#57BED1"
        strokeWidth="1.5"
      />
      {/* Area 3 Hub Center */}
      <circle
        cx="230"
        cy="26"
        r="14"
        fill="rgba(201,166,107,0.28)"
        stroke="#C9A66B"
        strokeWidth="1.75"
      />
      <path
        d="M203 68c0-14.5 12-25 27-25s27 10.5 27 25"
        fill="rgba(201,166,107,0.2)"
        stroke="#C9A66B"
        strokeWidth="1.75"
      />
      <path
        d="M230 16l2.1 4.4 4.9.7-3.5 3.4.8 4.9L230 27l-4.3 2.4.8-4.9-3.5-3.4 4.9-.7L230 16z"
        fill="#C9A66B"
      />
      {/* Kalimantan */}
      <circle
        cx="298"
        cy="30"
        r="12"
        fill="rgba(22,133,110,0.32)"
        stroke="#3FB89B"
        strokeWidth="1.5"
      />
      <path
        d="M275 68c0-12 10.3-21 23-21s23 9 23 21"
        fill="rgba(22,133,110,0.22)"
        stroke="#3FB89B"
        strokeWidth="1.5"
      />
      {/* Mitra / Buddy */}
      <circle
        cx="365"
        cy="34"
        r="11"
        fill="rgba(247,245,240,0.16)"
        stroke="rgba(247,245,240,0.55)"
        strokeWidth="1.5"
      />
      <path
        d="M344 68c0-11 9.4-19 21-19s21 8 21 19"
        fill="rgba(247,245,240,0.1)"
        stroke="rgba(247,245,240,0.5)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

/**
 * Consistent regional geometric accent mark matching Command Center regional colors.
 */
export function RegionalAccentMark({ regionName }: { regionName?: string | null }) {
  const key = regionName?.toLowerCase() ?? '';
  const colorClass = key.includes('jabar')
    ? 'bg-[#7C5CE6] dark:bg-[#A68BF5]'
    : key.includes('jateng')
      ? 'bg-[#0E7C90] dark:bg-[#57BED1]'
      : key.includes('kalimantan')
        ? 'bg-[#16856E] dark:bg-[#3FB89B]'
        : 'bg-brand-gold';

  return (
    <span
      aria-hidden="true"
      className={cn('inline-block h-2 w-2 shrink-0 rounded-[2px] rotate-45', colorClass)}
    />
  );
}
