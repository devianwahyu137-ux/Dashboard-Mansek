import Link from 'next/link';

import { cn } from '@/lib/utils';

export interface SubnavItem {
  label: string;
  href: string;
  active: boolean;
}

export function ControlSubnav({
  items,
  ariaLabel = 'Navigasi sub-bagian Control Center',
}: {
  items: readonly SubnavItem[];
  ariaLabel?: string;
}) {
  if (items.length === 0) return null;

  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap gap-2 border-b border-border/80 pb-3">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-9 items-center rounded-lg border px-3.5 text-xs font-semibold transition-colors',
            item.active
              ? 'border-primary/30 bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground',
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
