'use client';

import { useState, useSyncExternalStore } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { StaticIllustration } from '@/components/arena/illustrations';
import { cn, formatPoints } from '@/lib/utils';

export interface ComparisonDatum {
  name: string;
  points: number;
}

interface ComparisonBarChartProps {
  title: string;
  data: readonly ComparisonDatum[];
  tone?: 'navy' | 'gold' | 'success';
  emptyMessage?: string;
}

function subscribeEmpty() {
  return () => {};
}

export function ComparisonBarChart({
  title,
  data,
  tone = 'navy',
  emptyMessage = 'Belum ada data poin pada filter ini.',
}: ComparisonBarChartProps) {
  const isMounted = useSyncExternalStore(
    subscribeEmpty,
    () => true,
    () => false,
  );
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [metricMode, setMetricMode] = useState<'points' | 'share'>('points');

  const hasNonZero = data.some((item) => item.points !== 0);
  const hasNegative = data.some((item) => item.points < 0);
  const totalPositive = data.reduce((sum, item) => sum + Math.max(0, item.points), 0);

  if (!data.length || !hasNonZero) {
    return (
      <div className="flex h-52 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-elevated/40 px-4 text-center text-sm text-muted-foreground">
        <StaticIllustration name="empty-chart" width={96} height={64} />
        <p className="max-w-xs text-xs leading-5">{emptyMessage}</p>
      </div>
    );
  }

  const fillColor =
    tone === 'success'
      ? 'var(--brand-success)'
      : tone === 'gold'
        ? 'var(--brand-muted-gold)'
        : 'var(--primary)';

  const chartData = data.map((row) => ({
    name: row.name,
    points: row.points,
    value:
      metricMode === 'share' && totalPositive > 0
        ? Number(((Math.max(0, row.points) / totalPositive) * 100).toFixed(1))
        : row.points,
  }));

  const focusedRow = selectedName ? (data.find((d) => d.name === selectedName) ?? null) : null;

  return (
    <div className="space-y-3.5">
      {!hasNegative && totalPositive > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5">
            <button
              type="button"
              onClick={() => setMetricMode('points')}
              className={cn(
                'min-h-8 rounded-md px-2.5 text-xs font-medium transition-colors',
                metricMode === 'points'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Total Poin
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('share')}
              className={cn(
                'min-h-8 rounded-md px-2.5 text-xs font-medium transition-colors',
                metricMode === 'share'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Kontribusi %
            </button>
          </div>
          {focusedRow ? (
            <button
              type="button"
              onClick={() => setSelectedName(null)}
              className="text-xs font-medium text-primary hover:underline dark:text-brand-gold"
            >
              Fokus: {focusedRow.name} (Reset)
            </button>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              Klik segmen di bawah untuk sorot detail
            </span>
          )}
        </div>
      ) : null}

      <div className="h-56 w-full min-w-0" role="img" aria-label={title}>
        {isMounted ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
              barCategoryGap="24%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                strokeOpacity={0.7}
                vertical={false}
              />
              <XAxis
                dataKey="name"
                interval={0}
                tickMargin={6}
                tickFormatter={(value: string) =>
                  value.length > 11 ? `${value.slice(0, 10)}…` : value
                }
                tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
              />
              <YAxis
                width={48}
                tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                tickFormatter={(value: number) =>
                  metricMode === 'share' ? `${value}%` : formatPoints(value)
                }
                axisLine={false}
                tickLine={false}
                allowDecimals={metricMode === 'share'}
              />
              {hasNegative ? <ReferenceLine y={0} stroke="var(--border)" /> : null}
              <Tooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.45 }}
                contentStyle={{
                  backgroundColor: 'var(--popover)',
                  borderColor: 'var(--border)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  boxShadow: 'var(--surface-shadow-md)',
                  color: 'var(--popover-foreground)',
                }}
                formatter={(_value, _name, item) => {
                  const pts = Number(item?.payload?.points ?? 0);
                  const pct =
                    totalPositive > 0 ? ((Math.max(0, pts) / totalPositive) * 100).toFixed(1) : '0';
                  return [
                    metricMode === 'share'
                      ? `${pct}% (${formatPoints(pts)} poin)`
                      : `${formatPoints(pts)} poin${totalPositive > 0 ? ` (${pct}%)` : ''}`,
                    'Terverifikasi',
                  ];
                }}
              />
              <Bar
                dataKey="value"
                fill={fillColor}
                radius={[6, 6, 0, 0]}
                maxBarSize={48}
                isAnimationActive={false}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={selectedName === entry.name ? 'var(--brand-muted-gold)' : fillColor}
                    fillOpacity={selectedName && selectedName !== entry.name ? 0.35 : 1}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full w-full animate-pulse rounded-lg bg-muted" />
        )}
      </div>

      {/* Interactive Segment Filter / Comparison Strip */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((row) => {
          const isSelected = selectedName === row.name;
          const pct =
            totalPositive > 0 ? ((Math.max(0, row.points) / totalPositive) * 100).toFixed(0) : null;
          return (
            <button
              key={row.name}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedName((prev) => (prev === row.name ? null : row.name))}
              className={cn(
                'flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors',
                isSelected
                  ? 'border-brand-gold/65 bg-accent text-accent-foreground'
                  : 'border-border/70 bg-elevated/60 text-foreground hover:bg-muted/70',
              )}
            >
              <span className="text-left font-medium leading-4">{row.name}</span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatPoints(row.points)} poin
                {pct && metricMode === 'share' ? ` (${pct}%)` : ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* Accessible tabular summary for screen readers */}
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">Segmen</th>
              <th scope="col">Total Poin</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.name}>
                <td>{row.name}</td>
                <td>{formatPoints(row.points)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
