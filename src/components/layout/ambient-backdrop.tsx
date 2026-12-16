'use client';

import { useEffect, useRef } from 'react';

/**
 * Lightweight, pointer-responsive fintech grid & warm/navy radial backdrop.
 * Skips pointer tracking on touch devices and respects [data-reduced-motion="true"]
 * plus OS prefers-reduced-motion without causing React re-renders.
 */
export function AmbientBackdrop({ variant = 'shell' }: { variant?: 'shell' | 'auth' }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
      !window.matchMedia('(pointer: fine)').matches
    ) {
      return;
    }

    let rafId = 0;
    let nextX = 52;
    let nextY = 24;

    const commit = () => {
      rafId = 0;
      el.style.setProperty('--ambient-x', `${nextX.toFixed(1)}%`);
      el.style.setProperty('--ambient-y', `${nextY.toFixed(1)}%`);
    };

    const handleMove = (e: PointerEvent) => {
      if (document.documentElement.getAttribute('data-reduced-motion') === 'true') return;
      nextX = Math.max(8, Math.min(92, (e.clientX / Math.max(1, window.innerWidth)) * 100));
      nextY = Math.max(6, Math.min(88, (e.clientY / Math.max(1, window.innerHeight)) * 100));
      if (!rafId) {
        rafId = window.requestAnimationFrame(commit);
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="area3-ambient-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      data-variant={variant}
    >
      {/* Interactive pointer-reactive warm gold & executive blue wash */}
      <div className="area3-ambient-glow" />
      {/* Subtle architectural blueprint coordinate mesh */}
      <svg className="h-full w-full opacity-[0.38] dark:opacity-[0.22]" width="100%" height="100%">
        <defs>
          <pattern
            id={`area3-grid-${variant}`}
            width="44"
            height="44"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 44 0 L 0 0 0 44"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.7"
              className="text-border/80"
            />
            <circle cx="0" cy="0" r="1.15" className="fill-brand-gold/45" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#area3-grid-${variant})`} />
      </svg>
      {/* Calibrated static horizon gradient anchors */}
      <div className="absolute -right-24 top-12 h-72 w-72 rounded-full bg-[#C9A66B]/[0.09] blur-3xl dark:bg-[#DFBE82]/[0.07]" />
      <div className="absolute -left-20 bottom-10 h-80 w-80 rounded-full bg-[#1B3E5D]/[0.07] blur-3xl dark:bg-[#1B3E5D]/[0.24]" />
    </div>
  );
}
