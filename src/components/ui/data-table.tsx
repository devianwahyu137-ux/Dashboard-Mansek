import Link from 'next/link';
import type { ReactNode } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  className?: string;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  rows: readonly T[];
  rowKey: (row: T) => string;
  columns: readonly DataTableColumn<T>[];
  renderMobileCard: (row: T) => ReactNode;
  caption?: string;
  minWidthClassName?: string;
  emptyState?: ReactNode;
}

export function DataTable<T>({
  rows,
  rowKey,
  columns,
  renderMobileCard,
  caption,
  minWidthClassName = 'min-w-[540px]',
  emptyState,
}: DataTableProps<T>) {
  if (rows.length === 0 && emptyState) {
    return <div>{emptyState}</div>;
  }

  return (
    <div>
      {/* Mobile / Narrow Card Stack (< md) */}
      <div className="divide-y divide-border md:hidden">
        {rows.map((row) => (
          <div key={rowKey(row)} className="p-4">
            {renderMobileCard(row)}
          </div>
        ))}
      </div>

      {/* Desktop / Tablet Structured Table (>= md) */}
      <div className="hidden overflow-x-auto md:block">
        <table className={cn('w-full border-collapse text-sm', minWidthClassName)}>
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead>
            <tr className="border-b border-border bg-elevated/60 text-left text-xs font-medium text-muted-foreground">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'px-4 py-3 font-medium',
                    col.align === 'right' && 'text-right',
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/80">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="transition-colors hover:bg-muted/35">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-4 py-3.5 align-middle',
                      col.align === 'right' && 'text-right tabular-nums',
                      col.className,
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TablePagination({
  page,
  totalPages,
  prevHref,
  nextHref,
  summaryText,
}: {
  page: number;
  totalPages: number;
  prevHref: string;
  nextHref: string;
  summaryText?: string;
}) {
  if (totalPages <= 1 && !summaryText) return null;

  return (
    <div className="flex flex-col gap-3 border-t border-border/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground tabular-nums">
        {summaryText ?? `Halaman ${page} dari ${totalPages}`}
      </p>
      {totalPages > 1 ? (
        <div className="flex items-center gap-2">
          {page > 1 ? (
            <Link href={prevHref} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              Sebelumnya
            </Link>
          ) : (
            <span className="inline-flex min-h-10 items-center rounded-lg border border-border/60 px-3 text-xs text-muted-foreground/60">
              Sebelumnya
            </span>
          )}
          {page < totalPages ? (
            <Link href={nextHref} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              Berikutnya
            </Link>
          ) : (
            <span className="inline-flex min-h-10 items-center rounded-lg border border-border/60 px-3 text-xs text-muted-foreground/60">
              Berikutnya
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}
