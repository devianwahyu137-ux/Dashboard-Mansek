import { cn } from '@/lib/utils';

export function RewardBadgeSvg({
  variant = 'trophy',
  className,
}: {
  variant?: 'trophy' | 'medal' | 'check';
  className?: string;
}) {
  if (variant === 'medal') {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className={cn('h-11 w-11 shrink-0', className)}
      >
        <rect
          x="2"
          y="2"
          width="44"
          height="44"
          rx="12"
          className="fill-success-surface stroke-brand-success/35"
          strokeWidth="1.5"
        />
        <circle cx="24" cy="28" r="9" className="fill-card stroke-brand-success" strokeWidth="2" />
        <path
          d="M17 12h14l-3.5 7h-7L17 12z"
          className="fill-brand-success/20 stroke-brand-success"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M21 28l2 2 4-4"
          className="stroke-brand-success"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (variant === 'check') {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className={cn('h-11 w-11 shrink-0', className)}
      >
        <rect
          x="2"
          y="2"
          width="44"
          height="44"
          rx="12"
          className="fill-elevated stroke-border"
          strokeWidth="1.5"
        />
        <path
          d="M24 12l10 4v7c0 6.5-4.3 11.7-10 13-5.7-1.3-10-6.5-10-13v-7l10-4z"
          className="fill-card stroke-primary"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M20.5 24.5l2.5 2.5 4.8-5"
          className="stroke-primary"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn('h-11 w-11 shrink-0', className)}
    >
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="12"
        className="fill-accent stroke-brand-gold/45"
        strokeWidth="1.5"
      />
      <path
        d="M17 14h14v7c0 4.4-3.1 8-7 8s-7-3.6-7-8v-7z"
        className="fill-card stroke-brand-gold"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M17 16h-3.5a2.5 2.5 0 0 0 0 5H17M31 16h3.5a2.5 2.5 0 0 1 0 5H31"
        className="stroke-brand-gold"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M24 29v5M19 34h10"
        className="stroke-brand-gold"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
