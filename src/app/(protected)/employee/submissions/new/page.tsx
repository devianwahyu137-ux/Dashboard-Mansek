import { Award, CheckCircle2, Clock3, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

import { StaticIllustration } from '@/components/arena/illustrations';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Pengajuan Pencapaian"
        breadcrumbs={[
          { label: 'Beranda', href: '/employee' },
          { label: 'Pengajuan Saya', href: '/employee/submissions' },
          { label: 'Baru' },
        ]}
        title="Ajukan Pencapaian"
        description="Pilih kategori pencapaian dan lengkapi detail seperlunya sesuai aktivitas kompetisi aktif."
        actions={
          <Link
            href="/employee/submissions"
            className={buttonVariants({ variant: 'outline', size: 'default' })}
          >
            Kembali ke Pengajuan Saya
          </Link>
        }
      />

      {options.error ? (
        <StateBanner tone="error" title="Form tidak dapat dimuat" description={options.error} />
      ) : null}

      {options.campaigns.length ? (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <Card variant="elevated" className="lg:col-span-8">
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

          <aside aria-label="Panduan ringkas pengajuan" className="space-y-4 lg:col-span-4">
            <Card className="overflow-hidden border-[#1B3E5D]/20 bg-card/95">
              <div className="flex items-center justify-between gap-3 border-b border-border/80 bg-gradient-to-r from-[#10273D] to-[#1B3E5D] px-4 py-3 text-white">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#E6CE9E]">
                    Panduan Pengajuan
                  </p>
                  <p className="text-sm font-semibold">3 Langkah Cepat</p>
                </div>
                <StaticIllustration
                  name="cat-trading"
                  width={44}
                  height={44}
                  className="shrink-0 rounded-lg bg-white/10 p-1"
                />
              </div>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Ketentuan Penilaian Resmi</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs leading-5 text-muted-foreground">
                <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-elevated/60 p-3">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <p>
                    <strong className="text-foreground">Estimasi vs Sah:</strong> Poin yang tampil
                    sebelum keputusan Reviewer bersifat estimasi dan masuk ke Klasemen setelah
                    disetujui.
                  </p>
                </div>
                <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-elevated/60 p-3">
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <p>
                    <strong className="text-foreground">Batas Tanggal WIB:</strong> Tanggal kejadian
                    mengacu pada zona waktu <span className="font-medium">Asia/Jakarta</span> dan
                    periode program aktif.
                  </p>
                </div>
                <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-elevated/60 p-3">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold"
                    aria-hidden="true"
                  />
                  <p>
                    <strong className="text-foreground">Keamanan Data:</strong> Cantumkan nomor
                    tiket atau deskripsi non-rahasia saja (jangan isi SID atau nomor rekening
                    nasabah).
                  </p>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>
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
