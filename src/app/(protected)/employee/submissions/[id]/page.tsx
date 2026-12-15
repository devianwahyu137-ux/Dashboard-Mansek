import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeSubmission } from '@/features/employee/server';
import { WithdrawButton } from '@/features/submissions/components/withdraw-button';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function SubmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireWorkspaceAccess('/employee/submissions');
  const { id } = await params;
  const result = await getEmployeeSubmission(id);

  if (result.error || !result.data) {
    return (
      <div>
        <PageHeader
          eyebrow="Detail Pengajuan"
          breadcrumbs={[
            { label: 'Ringkasan', href: '/employee' },
            { label: 'Pengajuan', href: '/employee/submissions' },
            { label: 'Tidak Ditemukan' },
          ]}
          title="Pengajuan tidak tersedia"
        />
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          {result.error ?? 'Pengajuan tidak ditemukan atau berada di luar akses Anda.'}
        </div>
      </div>
    );
  }

  const submission = result.data;
  const campaign = Array.isArray(submission.campaigns)
    ? submission.campaigns[0]
    : submission.campaigns;
  const activity = Array.isArray(submission.activities)
    ? submission.activities[0]
    : submission.activities;
  const categoryRelation = !activity
    ? null
    : Array.isArray(activity.categories)
      ? activity.categories[0]
      : activity.categories;

  const canWithdraw = ['draft', 'submitted', 'revision_requested'].includes(submission.status);

  return (
    <div>
      <PageHeader
        eyebrow="Detail Pengajuan"
        breadcrumbs={[
          { label: 'Ringkasan', href: '/employee' },
          { label: 'Pengajuan', href: '/employee/submissions' },
          { label: 'Detail' },
        ]}
        title={submission.title}
        description={`${campaign?.title ?? 'Campaign'} · ${categoryRelation?.name ?? 'Kategori'} · ${activity?.name ?? 'Aktivitas'}`}
        actions={
          <Link
            href="/employee/submissions"
            className="inline-flex min-h-10 items-center rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted"
          >
            Kembali
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle>Informasi Pencapaian</CardTitle>
            <StatusBadge status={submission.status} />
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Tanggal pencapaian (WIB)</p>
                <p className="mt-1 text-sm font-medium">
                  {formatJakartaDateOnly(submission.occurred_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Dikirim pada (WIB)</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {submission.submitted_at ? formatJakartaDateTime(submission.submitted_at) : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Estimasi sementara</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                  {submission.claimed_points} poin
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Poin resmi (Point Ledger)</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-success">
                  {submission.awarded_points} poin
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Deskripsi &amp; referensi bukti</p>
              <p className="mt-1.5 whitespace-pre-wrap rounded-md border border-border bg-muted/25 p-3.5 text-sm leading-6">
                {submission.description || 'Tidak ada deskripsi tambahan.'}
              </p>
            </div>

            {submission.status === 'revision_requested' ? (
              <div className="rounded-md border border-brand-gold/40 bg-accent px-4 py-3.5 text-sm space-y-3">
                <p className="font-medium text-accent-foreground">
                  Pengajuan memerlukan revisi. Periksa catatan reviewer di samping, perbaiki detail,
                  lalu ajukan kembali.
                </p>
                <Link
                  href={`/employee/submissions/${submission.id}/revision`}
                  className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                >
                  Perbaiki &amp; Ajukan Ulang
                </Link>
              </div>
            ) : null}

            {canWithdraw ? (
              <div className="border-t border-border pt-4">
                <WithdrawButton submissionId={submission.id} />
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Riwayat &amp; Catatan Reviewer</CardTitle>
          </CardHeader>
          <CardContent>
            {submission.submission_reviews.length ? (
              <ol className="space-y-3">
                {[...submission.submission_reviews]
                  .sort((a, b) => b.created_at.localeCompare(a.created_at))
                  .map((review, index) => (
                    <li
                      key={`${review.created_at}-${index}`}
                      className="rounded-md border border-border p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={review.decision} />
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {formatJakartaDateTime(review.created_at)}
                        </span>
                      </div>
                      {review.points_decided !== null ? (
                        <p className="font-mono text-sm font-semibold tabular-nums">
                          {review.points_decided} poin diputuskan
                        </p>
                      ) : null}
                      <p className="text-sm text-muted-foreground leading-5">
                        {review.notes || 'Tidak ada catatan.'}
                      </p>
                    </li>
                  ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">
                Belum ada keputusan reviewer. Pengajuan berada dalam antrean tinjauan.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="sr-only">Pengguna {user.fullName} melihat detail pengajuan miliknya.</p>
    </div>
  );
}
