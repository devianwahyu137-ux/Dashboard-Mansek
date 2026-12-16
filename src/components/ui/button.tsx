import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-safe:active:scale-[0.99] cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-[var(--surface-shadow)] hover:opacity-92',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-muted/80',
        outline:
          'border border-border bg-card text-foreground shadow-[var(--surface-shadow)] hover:bg-muted/70',
        ghost: 'text-foreground hover:bg-muted/70',
        gold: 'border border-brand-gold/45 bg-accent text-accent-foreground hover:border-brand-gold/70',
        destructive: 'bg-destructive text-destructive-foreground hover:opacity-92',
      },
      size: {
        default: 'min-h-11 px-4 py-2 md:min-h-10 md:h-10',
        sm: 'min-h-10 px-3 text-xs md:min-h-9 md:h-9',
        lg: 'min-h-11 h-11 px-5 text-sm',
        icon: 'h-11 w-11 md:h-10 md:w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
