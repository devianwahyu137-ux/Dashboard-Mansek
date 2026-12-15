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
  tone?: 'gold' | 'success';
  emptyMessage?: string;
}

function subscribeEmpty() {
  return () => {};
}

export function ComparisonBarChart({
  title,
  data,
  tone = 'gold',
  emptyMessage = 'Belum ada data poin pada filter ini.',
}: ComparisonBarChartProps) {
  const isMounted = useSyncExternalStore(
    subscribeEmpty,
    () => true,
    () => false,
  );
  const hasNonZero = data.some((item) => item.points !== 0);

  if (!data.length || !hasNonZero) {
    return <p className="py-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  const fillColor = tone === 'success' ? '#36B99B' : '#E7BD73';

  return (
    <div className="space-y-3">
      <div className="h-56 w-full min-w-0" aria-label={title}>
        {isMounted ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={200}>
            <BarChart
              data={[...data]}
              margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              barCategoryGap="24%"
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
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
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: 'var(--foreground)',
                }}
                formatter={(value) => [`${Number(value ?? 0)} poin`, 'Poin Ledger']}
              />
              <Bar
                dataKey="points"
                fill={fillColor}
                radius={[4, 4, 0, 0]}
                maxBarSize={56}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full w-full animate-pulse rounded-md bg-muted" />
        )}
      </div>

      {/* Accessible tabular summary for screen readers & print fallback */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="py-1.5 font-medium">Segmen</th>
              <th className="py-1.5 text-right font-medium">Total Poin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {data.map((row) => (
              <tr key={row.name}>
                <td className="py-1.5 font-medium text-foreground">{row.name}</td>
                <td className="py-1.5 text-right font-mono tabular-nums text-foreground">
                  {row.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
