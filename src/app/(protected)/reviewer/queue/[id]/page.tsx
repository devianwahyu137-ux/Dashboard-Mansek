import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { ContentContainer } from '@/components/ui/content-container';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getReviewerQueue, getSubmissionReviewDetail } from '@/features/governance/server';
import { SubmissionDetailPanel } from '@/features/reviews/components/submission-detail-panel';

export const dynamic = 'force-dynamic';

export default async function ReviewerSubmissionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ region?: string; category?: string; campaign?: string }>;
}) {
  const reviewer = await requireWorkspaceAccess('/reviewer/queue');
  const { id } = await params;
  const filters = await searchParams;

  const [result, queueResult] = await Promise.all([
    getSubmissionReviewDetail(id),
    getReviewerQueue({
      regionId: filters.region || undefined,
      categoryId: filters.category || undefined,
      campaignId: filters.campaign || undefined,
      statusGroup: 'pending',
      pageSize: 10,
    }),
  ]);

  const preservedQuery = new URLSearchParams();
  if (filters.region) preservedQuery.set('region', filters.region);
  if (filters.category) preservedQuery.set('category', filters.category);
  if (filters.campaign) preservedQuery.set('campaign', filters.campaign);
  const backUrl = preservedQuery.toString()
    ? `/reviewer/queue?${preservedQuery.toString()}`
    : '/reviewer/queue';

  const nextRow = queueResult.data.find((row) => row.id !== id);
  const nextHref = nextRow
    ? `/reviewer/queue/${nextRow.id}${preservedQuery.toString() ? `?${preservedQuery.toString()}` : ''}`
    : backUrl;

  if (result.error || !result.data) {
    return (
      <ContentContainer variant="focused" className="space-y-4">
        <PageHeader
          eyebrow="Pusat Persetujuan"
          breadcrumbs={[
            { label: 'Ringkasan', href: '/reviewer' },
            { label: 'Antrean', href: backUrl },
            { label: 'Detail' },
          ]}
          title="Pengajuan Tidak Tersedia"
        />
        <StateBanner
          tone="error"
          description={
            result.error ??
            'Pengajuan tidak ditemukan atau berada di luar cakupan wilayah dan tim Anda.'
          }
          action={
            <Link href={backUrl} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              Kembali ke Antrean
            </Link>
          }
        />
      </ContentContainer>
    );
  }

  return (
    <ContentContainer variant="focused" className="space-y-5">
      <PageHeader
        eyebrow="Pusat Persetujuan"
        breadcrumbs={[
          { label: 'Ringkasan', href: '/reviewer' },
          { label: 'Antrean', href: backUrl },
          { label: 'Detail Pengajuan' },
        ]}
        title="Pemeriksaan Pengajuan"
        actions={
          <Link href={backUrl} className={buttonVariants({ variant: 'outline' })}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Antrean</span>
          </Link>
        }
      />

      <SubmissionDetailPanel
        submission={result.data}
        reviewerId={reviewer.id}
        nextHref={nextHref}
        idempotencyKey={crypto.randomUUID()}
        serverNowMs={result.serverNowMs}
      />
    </ContentContainer>
  );
}
