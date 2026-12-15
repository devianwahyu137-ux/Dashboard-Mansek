import type { ReactNode } from 'react';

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
}

export function DataTable<T>({
  rows,
  rowKey,
  columns,
  renderMobileCard,
  caption,
}: DataTableProps<T>) {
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
        <table className="w-full min-w-[680px] border-collapse text-sm">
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
