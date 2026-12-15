import Link from 'next/link';

import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getSubmissionOptions } from '@/features/employee/server';
import { SubmissionForm } from '@/features/submissions/components/submission-form';
import { toJakartaDateInputValue } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function NewSubmissionPage({
  searchParams,
}: {
  searchParams: Promise<{ campaign?: string }>;
}) {
  await requireWorkspaceAccess('/employee/submissions/new');
  const [options, params] = await Promise.all([getSubmissionOptions(), searchParams]);
  const initialIdempotencyKey = crypto.randomUUID();
  const defaultOccurredAt = toJakartaDateInputValue(new Date());

  return (
    <div>
      <PageHeader
        eyebrow="Pengajuan Pencapaian"
        breadcrumbs={[
          { label: 'Ringkasan', href: '/employee' },
          { label: 'Pengajuan', href: '/employee/submissions' },
          { label: 'Baru' },
        ]}
        title="Ajukan Pencapaian"
        description="Lengkapi laporan pencapaian pada kategori dan aktivitas campaign aktif."
        actions={
          <Link
            href="/employee/submissions"
            className="inline-flex min-h-10 items-center rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted"
          >
            Kembali ke Riwayat
          </Link>
        }
      />

      {options.error ? (
        <div
          className="mb-5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Form tidak dapat dimuat. {options.error}
        </div>
      ) : null}

      <Card>
        <CardContent className="pt-6">
          {options.campaigns.length ? (
            <SubmissionForm
              campaigns={options.campaigns}
              activities={options.activities}
              initialCampaignId={params.campaign}
              initialIdempotencyKey={initialIdempotencyKey}
              defaultOccurredAt={defaultOccurredAt}
            />
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Tidak ada campaign aktif yang dapat menerima pengajuan saat ini.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
