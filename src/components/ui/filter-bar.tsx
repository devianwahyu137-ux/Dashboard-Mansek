import type { FormHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface FilterBarProps extends FormHTMLAttributes<HTMLFormElement> {
  children: ReactNode;
}

export function FilterBar({ className, children, ...props }: FilterBarProps) {
  return (
    <form
      className={cn(
        'rounded-xl border border-border bg-card p-4 shadow-[var(--surface-shadow)]',
        className,
      )}
      {...props}
    >
      {children}
    </form>
  );
}
