import { Award } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getSubmissionOptions } from '@/features/employee/server';
import { SubmissionForm } from '@/features/submissions/components/submission-form';
import { toJakartaDateInputValue } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function NewSubmissionPage({
  searchParams,
}: {
  searchParams: Promise<{ campaign?: string; category?: string }>;
}) {
  const user = await requireWorkspaceAccess('/employee/submissions/new');
  const [options, params] = await Promise.all([
    getSubmissionOptions(undefined, { userId: user.id, userRegionId: user.regionId }),
    searchParams,
  ]);
  const initialIdempotencyKey = crypto.randomUUID();
  const defaultOccurredAt = toJakartaDateInputValue(new Date());

  return (
    <ContentContainer variant="form" className="space-y-6">
      <PageHeader
        eyebrow="Ajukan Pencapaian"
        breadcrumbs={[
          { label: 'Beranda', href: '/employee' },
          { label: 'Aktivitas Saya', href: '/employee/submissions' },
          { label: 'Baru' },
        ]}
        title="Ajukan Pencapaian"
        description="Pilih kategori pencapaian dan lengkapi detail seperlunya sesuai aktivitas kompetisi aktif."
        actions={
          <Link
            href="/employee/submissions"
            className={buttonVariants({ variant: 'outline', size: 'default' })}
          >
            Kembali ke Aktivitas
          </Link>
        }
      />

      {options.error ? (
        <StateBanner tone="error" title="Form tidak dapat dimuat" description={options.error} />
      ) : null}

      {options.campaigns.length ? (
        <Card>
          <CardContent className="pt-6">
            <SubmissionForm
              campaigns={options.campaigns}
              activities={options.activities}
              initialCampaignId={params.campaign}
              initialCategoryId={params.category}
              initialIdempotencyKey={initialIdempotencyKey}
              defaultOccurredAt={defaultOccurredAt}
              preferredLocale={user.preferredLocale}
            />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={Award}
          illustration="empty-competitions"
          title="Belum ada kompetisi aktif"
          description="Kompetisi aktif belum tersedia untuk menerima pengajuan pencapaian saat ini."
          action={
            <Link href="/employee" className={buttonVariants({ variant: 'outline' })}>
              Kembali ke Beranda
            </Link>
          }
        />
      )}
    </ContentContainer>
  );
}
