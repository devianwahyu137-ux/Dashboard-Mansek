import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeSubmission } from '@/features/employee/server';
import { RevisionForm } from '@/features/submissions/components/revision-form';
import { toJakartaDateInputValue } from '@/lib/time/jakarta';
import { unwrapRelation } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function RevisionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireWorkspaceAccess('/employee/submissions');
  const { id } = await params;
  const result = await getEmployeeSubmission(id, user.id);

  if (result.error || !result.data || result.data.status !== 'revision_requested') {
    return (
      <ContentContainer variant="form" className="space-y-6">
        <PageHeader
          eyebrow="Revisi Pengajuan"
          breadcrumbs={[
            { label: 'Beranda', href: '/employee' },
            { label: 'Aktivitas Saya', href: '/employee/submissions' },
            { label: 'Revisi' },
          ]}
          title="Revisi Tidak Tersedia"
        />
        <StateBanner
          tone="denied"
          description={
            result.error ??
            'Hanya pengajuan milik Anda yang berstatus Perlu Revisi yang dapat diubah dan diajukan ulang.'
          }
        />
      </ContentContainer>
    );
  }

  const submission = result.data;
  const latestNote =
    [...submission.submission_reviews]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .find((item) => item.notes)?.notes ?? null;

  const activityRel = Array.isArray(submission.activities)
    ? submission.activities[0]
    : submission.activities;
  const categoryRel = !activityRel
    ? null
    : Array.isArray(activityRel.categories)
      ? activityRel.categories[0]
      : activityRel.categories;
  const ruleRel = unwrapRelation(submission.point_rules);
  const campaignRel = unwrapRelation(submission.campaigns);
  const todayWib = toJakartaDateInputValue(new Date());
  const minDate = campaignRel?.starts_at
    ? toJakartaDateInputValue(campaignRel.starts_at)
    : undefined;
  const campEnd = campaignRel?.ends_at ? toJakartaDateInputValue(campaignRel.ends_at) : undefined;
  const maxDate =
    campEnd && todayWib
      ? campEnd < todayWib
        ? campEnd
        : todayWib
      : campEnd || todayWib || undefined;

  return (
    <ContentContainer variant="form" className="space-y-6">
      <PageHeader
        eyebrow="Revisi Pengajuan"
        breadcrumbs={[
          { label: 'Beranda', href: '/employee' },
          { label: 'Aktivitas Saya', href: '/employee/submissions' },
          { label: 'Detail', href: `/employee/submissions/${submission.id}` },
          { label: 'Revisi' },
        ]}
        title="Perbaiki dan Ajukan Ulang"
        description="Sesuaikan detail pencapaian sesuai catatan reviewer, lalu kirim kembali untuk peninjauan."
        actions={
          <Link
            href={`/employee/submissions/${submission.id}`}
            className={buttonVariants({ variant: 'outline' })}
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
            categoryCode={categoryRel?.code}
            categoryName={categoryRel?.name}
            requiresAttachment={Boolean(activityRel?.requires_attachment)}
            pointRule={ruleRel ?? null}
            minDate={minDate}
            maxDate={maxDate}
            preferredLocale={user.preferredLocale}
          />
        </CardContent>
      </Card>
    </ContentContainer>
  );
}
