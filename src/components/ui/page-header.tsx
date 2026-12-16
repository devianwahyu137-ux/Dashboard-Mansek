import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Badge, type BadgeProps } from '@/components/ui/badge';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  eyebrow?: string;
  breadcrumbs?: readonly BreadcrumbItem[];
  title: string;
  description?: string;
  status?: string;
  statusVariant?: BadgeProps['variant'];
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  breadcrumbs,
  title,
  description,
  status,
  statusVariant = 'navy',
  actions,
}: PageHeaderProps) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border/80 pb-5">
      <div className="min-w-[min(100%,22rem)] flex-1 space-y-2">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs">
            {breadcrumbs.map((crumb, index) => (
              <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1">
                {index > 0 ? (
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                ) : null}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="font-medium text-foreground">
                    {crumb.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
        ) : null}

        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[26px] leading-[1.2] font-semibold tracking-[-0.02em] text-foreground sm:text-[30px]">
            {title}
          </h1>
          {status ? <Badge variant={statusVariant}>{status}</Badge> : null}
        </div>

        {description ? (
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex max-w-full flex-wrap items-center gap-2.5">{actions}</div>
      ) : null}
    </header>
  );
}
