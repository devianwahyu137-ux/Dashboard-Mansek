import { Award, Plus } from 'lucide-react';
import Link from 'next/link';

import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeSubmissions } from '@/features/employee/server';
import { formatJakartaDateOnly } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function SubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    submitted?: string;
    resubmitted?: string;
    withdrawn?: string;
  }>;
}) {
  await requireWorkspaceAccess('/employee/submissions');
  const params = await searchParams;
  const result = await getEmployeeSubmissions(params.status);

  return (
    <div>
      <PageHeader
        eyebrow="Riwayat Pencapaian"
        breadcrumbs={[{ label: 'Ringkasan', href: '/employee' }, { label: 'Pengajuan Saya' }]}
        title="Pengajuan Saya"
        description="Pantau status peninjauan, poin estimasi, poin disetujui, dan permintaan revisi."
        actions={
          <Link
            href="/employee/submissions/new"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
            Ajukan Pencapaian
          </Link>
        }
      />

      {params.submitted === '1' ? (
        <div
          className="mb-4 rounded-md border border-success/30 bg-success-surface px-4 py-3 text-sm text-success"
          role="status"
        >
          Pengajuan berhasil dikirim untuk ditinjau Reviewer.
        </div>
      ) : null}
      {params.resubmitted === '1' ? (
        <div
          className="mb-4 rounded-md border border-success/30 bg-success-surface px-4 py-3 text-sm text-success"
          role="status"
        >
          Revisi berhasil dikirim kembali untuk ditinjau.
        </div>
      ) : null}
      {params.withdrawn === '1' ? (
        <div
          className="mb-4 rounded-md border border-border bg-muted px-4 py-3 text-sm text-foreground"
          role="status"
        >
          Pengajuan telah dibatalkan.
        </div>
      ) : null}

      {result.error ? (
        <div
          className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Riwayat belum dapat dimuat. {result.error}
        </div>
      ) : null}

      <form className="mb-5 flex flex-wrap gap-2" action="/employee/submissions">
        {[
          ['all', 'Semua'],
          ['submitted', 'Menunggu Review'],
          ['under_review', 'Dalam Review'],
          ['revision_requested', 'Perlu Revisi'],
          ['approved', 'Disetujui'],
          ['rejected', 'Ditolak'],
          ['withdrawn', 'Dibatalkan'],
        ].map(([value, label]) => (
          <button
            key={value}
            name="status"
            value={value}
            className={`min-h-10 rounded-md border px-3 text-xs sm:text-sm font-medium transition-colors ${
              params.status === value || (!params.status && value === 'all')
                ? 'border-brand-gold/50 bg-accent text-accent-foreground'
                : 'border-border bg-card hover:bg-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </form>

      {result.data.length ? (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {result.data.map((submission) => {
              const campaign = Array.isArray(submission.campaigns)
                ? submission.campaigns[0]
                : submission.campaigns;
              const activity = Array.isArray(submission.activities)
                ? submission.activities[0]
                : submission.activities;
              const category = !activity
                ? null
                : Array.isArray(activity.categories)
                  ? activity.categories[0]
                  : activity.categories;

              return (
                <Link
                  key={submission.id}
                  href={`/employee/submissions/${submission.id}`}
                  className="grid min-h-20 gap-2.5 px-4 py-4 hover:bg-muted/40 sm:grid-cols-[minmax(0,1fr)_auto_130px] sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{submission.title}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {campaign?.title ?? 'Campaign'} · {category?.name ?? 'Kategori'} ·{' '}
                      {formatJakartaDateOnly(submission.occurred_at)}
                    </p>
                  </div>
                  <div className="justify-self-start">
                    <StatusBadge status={submission.status} />
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-[11px] text-muted-foreground">Estimasi / Award</p>
                    <p className="font-mono text-sm font-semibold tabular-nums">
                      {submission.claimed_points} / {submission.awarded_points}
                    </p>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={Award}
          title="Belum ada pengajuan"
          description="Riwayat pencapaian akan tampil setelah Anda mengirim pengajuan pada filter ini."
          action={
            <Link
              href="/employee/submissions/new"
              className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              Ajukan Pencapaian
            </Link>
          }
        />
      )}
    </div>
  );
}
