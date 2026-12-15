import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('animate-pulse rounded-lg bg-muted/80', className)} {...props} />;
}

export function DashboardSkeleton({ label = 'Memuat data...' }: { label?: string }) {
  return (
    <div className="space-y-6" aria-label={label} aria-busy="true">
      <div className="flex flex-col gap-3 border-b border-border/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-11 w-44" />
      </div>

      <div className="grid grid-cols-1 gap-3.5 min-[360px]:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex justify-between">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-8 rounded-lg" />
            </div>
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.9fr)]">
        <div className="space-y-5">
          <Skeleton className="h-52 rounded-xl border border-border" />
          <Skeleton className="h-64 rounded-xl border border-border" />
        </div>
        <div className="space-y-5">
          <Skeleton className="h-72 rounded-xl border border-border" />
          <Skeleton className="h-40 rounded-xl border border-border" />
        </div>
      </div>
    </div>
  );
}
