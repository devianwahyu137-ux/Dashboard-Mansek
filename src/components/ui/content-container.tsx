import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type ContainerVariant = 'dashboard' | 'wide' | 'form' | 'focused';

const CONTAINER_CLASSES: Record<ContainerVariant, string> = {
  dashboard: 'max-w-[1380px]',
  wide: 'max-w-[1520px]',
  form: 'max-w-3xl',
  focused: 'max-w-4xl',
};

export function ContentContainer({
  variant = 'dashboard',
  className,
  children,
}: {
  variant?: ContainerVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('mx-auto w-full', CONTAINER_CLASSES[variant], className)}>{children}</div>
  );
}
