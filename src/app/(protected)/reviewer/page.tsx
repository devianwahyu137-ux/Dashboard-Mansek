import { CheckSquare, Clock3, RotateCcw } from 'lucide-react';
import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getReviewerQueue } from '@/features/governance/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function ReviewerWorkspacePage() {
  const user = await requireWorkspaceAccess('/reviewer');
  const queue = await getReviewerQueue();
  const pending = queue.data.filter(
    (row) => row.status === 'submitted' || row.status === 'under_review',
  ).length;
  const revisions = queue.data.filter((row) => row.status === 'revision_requested').length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workspace Reviewer"
        title={`Antrean Verifikasi — ${user.fullName}`}
        description={`Akses dibatasi pada region/tim yang ditugaskan (${user.regionName ?? 'Area 3'}). Pengajuan milik reviewer sendiri ditolak oleh server & database.`}
        status="Reviewer"
      />

      {queue.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Antrean tidak dapat dimuat. {queue.error}
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3">
        <MetricCard
          label="Menunggu Review"
          value={String(pending)}
          detail="Status submitted / under review"
          icon={Clock3}
          accent="gold"
        />
        <MetricCard
          label="Menunggu Revisi"
          value={String(revisions)}
          detail="Dikembalikan ke peserta"
          icon={RotateCcw}
        />
        <MetricCard
          label="Total Antrean Terlihat"
          value={String(queue.data.length)}
          detail="Sesuai scope regional/tim"
          icon={CheckSquare}
          accent="success"
        />
      </section>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle>Antrean Prioritas</CardTitle>
          <Link
            href="/reviewer/queue"
            className="text-xs font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
          >
            Kelola Antrean Lengkap
          </Link>
        </CardHeader>
        <CardContent>
          {queue.data.length ? (
            <div className="divide-y divide-border">
              {queue.data.slice(0, 8).map((row) => {
                const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                const region = Array.isArray(row.regions) ? row.regions[0] : row.regions;
                return (
                  <Link
                    key={row.id}
                    href={`/reviewer/queue/${row.id}`}
                    className="flex min-h-16 flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between hover:bg-muted/35 rounded-sm px-1 -mx-1"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{row.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {profile?.full_name ?? 'Peserta'} · {region?.name ?? 'Region'} ·{' '}
                        {row.submitted_at ? formatJakartaDateTime(row.submitted_at) : '—'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <StatusBadge status={row.status} />
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        Est. {row.claimed_points}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Tidak ada pengajuan pada scope Anda saat ini.
            </p>
          )}
          <Link
            href="/reviewer/queue"
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-md border border-border bg-card text-sm font-medium hover:bg-muted"
          >
            Lihat Semua Antrean
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
