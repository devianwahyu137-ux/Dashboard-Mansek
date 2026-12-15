import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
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
  const result = await getEmployeeSubmission(id, user.id);

  if (result.error || !result.data) {
    return (
      <ContentContainer variant="focused" className="space-y-6">
        <PageHeader
          eyebrow="Detail Pengajuan"
          breadcrumbs={[
            { label: 'Beranda', href: '/employee' },
            { label: 'Aktivitas Saya', href: '/employee/submissions' },
            { label: 'Tidak Ditemukan' },
          ]}
          title="Pengajuan tidak tersedia"
        />
        <StateBanner
          tone="denied"
          description={result.error ?? 'Pengajuan tidak ditemukan atau berada di luar akses Anda.'}
        />
      </ContentContainer>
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
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Detail Pengajuan"
        breadcrumbs={[
          { label: 'Beranda', href: '/employee' },
          { label: 'Aktivitas Saya', href: '/employee/submissions' },
          { label: 'Detail' },
        ]}
        title={submission.title}
        description={`${campaign?.title ?? 'Kompetisi'} · ${categoryRelation?.name ?? 'Kategori'} · ${activity?.name ?? 'Aktivitas'}`}
        actions={
          <Link href="/employee/submissions" className={buttonVariants({ variant: 'outline' })}>
            Kembali ke Aktivitas
          </Link>
        }
      />

      {submission.status === 'revision_requested' ? (
        <StateBanner
          tone="warning"
          title="Pengajuan memerlukan perbaikan"
          description="Periksa catatan Reviewer di samping, sesuaikan detail Anda, lalu kirim ulang untuk dinilai kembali."
          action={
            <Link
              href={`/employee/submissions/${submission.id}/revision`}
              className={buttonVariants({ size: 'sm' })}
            >
              Perbaiki &amp; Ajukan Ulang
            </Link>
          }
        />
      ) : null}

      {submission.status === 'rejected' ? (
        <StateBanner
          tone="error"
          title="Pengajuan tidak dapat disetujui"
          description={
            [...submission.submission_reviews]
              .sort((a, b) => b.created_at.localeCompare(a.created_at))
              .find((item) => item.notes)?.notes ??
            'Pengajuan tidak memenuhi kriteria yang berlaku sehingga tidak menghasilkan poin resmi.'
          }
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 border-b border-border/80 py-4">
            <CardTitle>Informasi Pencapaian</CardTitle>
            <StatusBadge status={submission.status} />
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Tanggal pencapaian (WIB)</p>
                <p className="mt-1 text-sm font-medium text-foreground">
                  {formatJakartaDateOnly(submission.occurred_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Dikirim pada (WIB)</p>
                <p className="mt-1 text-sm text-foreground tabular-nums">
                  {submission.submitted_at ? formatJakartaDateTime(submission.submitted_at) : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Estimasi awal</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                  {submission.claimed_points} poin
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Poin resmi diperoleh</p>
                <p
                  className={`mt-1 text-lg font-semibold tabular-nums ${
                    submission.status === 'approved' && submission.awarded_points > 0
                      ? 'text-success'
                      : 'text-muted-foreground'
                  }`}
                >
                  {submission.status === 'approved'
                    ? `+${submission.awarded_points} poin`
                    : '0 poin (belum masuk klasemen)'}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Deskripsi &amp; referensi bukti</p>
              <p className="mt-1.5 whitespace-pre-wrap rounded-xl border border-border bg-elevated/50 p-4 text-sm leading-6 text-foreground">
                {submission.description || 'Tidak ada deskripsi tambahan.'}
              </p>
            </div>

            {canWithdraw ? (
              <div className="border-t border-border/80 pt-4">
                <WithdrawButton submissionId={submission.id} />
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border/80 py-4">
            <CardTitle>Riwayat &amp; Catatan Reviewer</CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            {submission.submission_reviews.length ? (
              <ol className="space-y-3">
                {[...submission.submission_reviews]
                  .sort((a, b) => b.created_at.localeCompare(a.created_at))
                  .map((review, index) => (
                    <li
                      key={`${review.created_at}-${index}`}
                      className="space-y-2 rounded-xl border border-border/80 bg-elevated/40 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={review.decision} />
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {formatJakartaDateTime(review.created_at)}
                        </span>
                      </div>
                      {review.points_decided !== null ? (
                        <p className="text-sm font-semibold tabular-nums text-foreground">
                          {review.points_decided} poin disetujui
                        </p>
                      ) : null}
                      <p className="text-sm leading-5 text-muted-foreground">
                        {review.notes || 'Tidak ada catatan tambahan.'}
                      </p>
                    </li>
                  ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">
                Belum ada keputusan peninjauan. Pengajuan saat ini sedang berada dalam antrean
                verifikasi.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="sr-only">Pengguna {user.fullName} melihat detail pengajuan miliknya.</p>
    </ContentContainer>
  );
}
