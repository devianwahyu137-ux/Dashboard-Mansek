import Link from 'next/link';

import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeSubmission } from '@/features/employee/server';
import { RevisionForm } from '@/features/submissions/components/revision-form';
import { toJakartaDateInputValue } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function RevisionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireWorkspaceAccess('/employee/submissions');
  const { id } = await params;
  const result = await getEmployeeSubmission(id);

  if (result.error || !result.data || result.data.status !== 'revision_requested') {
    return (
      <div>
        <PageHeader
          eyebrow="Revisi Pengajuan"
          breadcrumbs={[
            { label: 'Ringkasan', href: '/employee' },
            { label: 'Pengajuan', href: '/employee/submissions' },
            { label: 'Revisi' },
          ]}
          title="Revisi Tidak Tersedia"
        />
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          {result.error ??
            'Hanya pengajuan milik Anda yang berstatus Perlu Revisi yang dapat diubah dan diajukan ulang.'}
        </div>
      </div>
    );
  }

  const submission = result.data;
  const latestNote =
    [...submission.submission_reviews]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .find((item) => item.notes)?.notes ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Revisi Pengajuan"
        breadcrumbs={[
          { label: 'Ringkasan', href: '/employee' },
          { label: 'Pengajuan', href: '/employee/submissions' },
          { label: 'Detail', href: `/employee/submissions/${submission.id}` },
          { label: 'Revisi' },
        ]}
        title="Perbaiki dan Ajukan Ulang"
        description="Sesuaikan detail pencapaian sesuai catatan reviewer, lalu kirim kembali untuk peninjauan."
        actions={
          <Link
            href={`/employee/submissions/${submission.id}`}
            className="inline-flex min-h-10 items-center rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted"
          >
            Kembali ke Detail
          </Link>
        }
      />

      <Card>
        <CardContent className="pt-6">
          <RevisionForm
            submissionId={submission.id}
            initialTitle={submission.title}
            initialDescription={submission.description}
            initialOccurredAtDate={toJakartaDateInputValue(submission.occurred_at)}
            initialDeclaredMetricValue={
              submission.declared_metric_value !== null
                ? String(submission.declared_metric_value)
                : ''
            }
            latestReviewerNote={latestNote}
          />
        </CardContent>
      </Card>
    </div>
  );
}
