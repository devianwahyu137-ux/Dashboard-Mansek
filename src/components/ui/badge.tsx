import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium tracking-tight',
  {
    variants: {
      variant: {
        default: 'border-border bg-secondary text-secondary-foreground',
        navy: 'border-primary/25 bg-primary/8 text-primary dark:border-primary/40 dark:bg-primary/25 dark:text-primary-foreground',
        gold: 'border-brand-gold/40 bg-accent text-accent-foreground',
        success: 'border-brand-success/35 bg-success-surface text-success',
        destructive: 'border-destructive/30 bg-destructive-surface text-destructive',
        outline: 'border-border bg-transparent text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
