'use client';

import { useSyncExternalStore } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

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
  const hasNonZero = data.some((item) => item.points !== 0);

  if (!data.length || !hasNonZero) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border bg-elevated/40 px-4 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  const fillColor =
    tone === 'success'
      ? 'var(--brand-success)'
      : tone === 'gold'
        ? 'var(--brand-muted-gold)'
        : 'var(--primary)';

  return (
    <div className="space-y-4">
      <div className="h-52 w-full min-w-0" role="img" aria-label={title}>
        {isMounted ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={[...data]}
              margin={{ top: 8, right: 8, left: -16, bottom: 2 }}
              barCategoryGap="26%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                strokeOpacity={0.7}
                vertical={false}
              />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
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
                formatter={(value) => [`${Number(value ?? 0)} poin`, 'Poin Terverifikasi']}
              />
              <Bar
                dataKey="points"
                fill={fillColor}
                radius={[6, 6, 0, 0]}
                maxBarSize={48}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full w-full animate-pulse rounded-lg bg-muted" />
        )}
      </div>

      {/* Compact metric strip for quick comparison across viewports */}
      <div className="flex flex-wrap gap-2">
        {data.map((row) => (
          <div
            key={row.name}
            className="flex min-w-[145px] flex-1 items-center justify-between gap-2 rounded-lg border border-border/70 bg-elevated/60 px-3 py-2 text-xs"
          >
            <span className="font-medium text-muted-foreground">{row.name}</span>
            <span className="shrink-0 font-semibold tabular-nums text-foreground">
              {row.points} poin
            </span>
          </div>
        ))}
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
                <td>{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
