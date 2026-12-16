'use client';

import { useState } from 'react';

import { RegionalTeamworkSvg } from '@/components/arena/illustrations';
import { cn } from '@/lib/utils';

interface TeamBannerArtworkProps {
  allowPhoto?: boolean;
  variant?: 'command-center' | 'editorial';
  className?: string;
}

/**
 * Renders the authentic 2048x399 transparent team banner when authorized locally
 * without distorting faces, and gracefully renders an original SVG regional
 * teamwork motif for external demos or fallback states.
 */
export function TeamBannerArtwork({
  allowPhoto = false,
  variant = 'editorial',
  className,
}: TeamBannerArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (allowPhoto && !imgFailed) {
    return (
      <div
        className={cn(
          'relative overflow-hidden rounded-xl border border-brand-gold/30 bg-gradient-to-b from-[#10273D] via-[#173553] to-[#1B3E5D]',
          variant === 'command-center' ? 'pt-2 px-2 sm:pt-3 sm:px-4' : 'pt-2 px-3',
          className,
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#C9A66B] to-transparent opacity-80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#10273D]/45 to-transparent"
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- Served strictly from private local asset endpoint with intrinsic aspect ratio */}
        <img
          src="/api/assets/team-banner"
          alt="Tim Regional AREA 3"
          width={2048}
          height={399}
          onError={() => setImgFailed(true)}
          className={cn(
            'relative mx-auto block h-auto w-full object-contain object-bottom select-none drop-shadow-[0_6px_16px_rgba(0,0,0,0.3)]',
            variant === 'command-center'
              ? 'max-h-24 sm:max-h-32 md:max-h-36'
              : 'max-h-20 sm:max-h-24',
          )}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-brand-gold/30 bg-gradient-to-r from-[#10273D] via-[#1B3E5D] to-[#13314B] px-4 py-3',
        className,
      )}
    >
      <RegionalTeamworkSvg className="mx-auto h-auto w-full max-w-[460px]" />
    </div>
  );
}
