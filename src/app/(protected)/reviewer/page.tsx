import { CheckSquare, Clock3, RotateCcw } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { SectionHeader } from '@/components/ui/section-header';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getReviewerQueue } from '@/features/governance/server';
import { getUniqueRoleCodes } from '@/lib/auth/rbac';
import { formatJakartaDateTime } from '@/lib/time/jakarta';
import { formatPoints, unwrapRelation } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function ReviewerWorkspacePage() {
  const user = await requireWorkspaceAccess('/reviewer');
  const roles = getUniqueRoleCodes(user);
  const queue = await getReviewerQueue({ statusGroup: 'pending', pageSize: 8 });

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Control Center"
        title={`Ringkasan Peninjau — ${user.fullName}`}
        description={`Akses verifikasi dibatasi pada wilayah kerja yang ditugaskan (${user.regionName ?? 'Area 3'}). Pengajuan milik sendiri otomatis diblokir oleh sistem.`}
        status="Peninjau"
        actions={
          <div className="flex flex-wrap gap-2">
            {roles.includes('ADMIN') ? (
              <Link href="/admin" className={buttonVariants({ variant: 'outline' })}>
                Ringkasan Admin
              </Link>
            ) : roles.includes('MANAGEMENT') ? (
              <Link href="/management" className={buttonVariants({ variant: 'outline' })}>
                Ringkasan Eksekutif
              </Link>
            ) : null}
            <Link href="/reviewer/queue" className={buttonVariants()}>
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
              <span>Buka Pusat Persetujuan</span>
            </Link>
          </div>
        }
      />

      {queue.error ? (
        <StateBanner tone="error" title="Antrean belum dapat dimuat" description={queue.error} />
      ) : null}

      <section
        aria-label="Ringkasan beban kerja peninjau"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-3"
      >
        <MetricCard
          label="Menunggu Keputusan"
          value={String(queue.counts.pending)}
          detail="Klaim baru siap ditinjau"
          icon={Clock3}
          accent="navy"
          href="/reviewer/queue"
        />
        <MetricCard
          label="Menunggu Revisi Peserta"
          value={String(queue.counts.revision)}
          detail="Telah dikembalikan untuk perbaikan"
          icon={RotateCcw}
          accent="gold"
          href="/reviewer/queue?status=revision"
        />
        <MetricCard
          label="Total Selesai Ditinjau"
          value={String(queue.counts.completed)}
          detail="Disetujui atau ditolak dalam cakupan"
          icon={CheckSquare}
          accent="success"
          href="/reviewer/queue?status=completed"
        />
      </section>

      <section aria-label="Antrean prioritas" className="space-y-3.5">
        <SectionHeader
          title="Antrean Menunggu Keputusan"
          description="Pilih pengajuan di bawah untuk langsung membuka detail bukti dan tombol keputusan."
          action={
            <Link
              href="/reviewer/queue"
              className="inline-flex min-h-10 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
            >
              Kelola seluruh antrean →
            </Link>
          }
        />

        <Card className="overflow-hidden">
          <CardHeader className="border-b border-border/80 py-4">
            <CardTitle>Daftar Prioritas (Terlama Lebih Dulu)</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {queue.data.length ? (
              <div className="divide-y divide-border/80">
                {queue.data.map((row) => {
                  const profile = unwrapRelation(row.profiles);
                  const region = unwrapRelation(row.regions);
                  const act = unwrapRelation(row.activities);
                  const cat = act ? unwrapRelation(act.categories) : undefined;
                  return (
                    <Link
                      key={row.id}
                      href={`/reviewer/queue?selected=${row.id}`}
                      className="flex min-h-16 flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {row.title}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {profile?.full_name ?? 'Peserta'} · {region?.name ?? 'Wilayah'}
                          {cat?.name ? ` · ${cat.name}` : ''}
                          {row.submitted_at
                            ? ` · Dikirim ${formatJakartaDateTime(row.submitted_at, user.preferredLocale)}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <StatusBadge status={row.status} />
                        <span className="text-xs font-semibold tabular-nums text-foreground">
                          Estimasi {formatPoints(row.claimed_points)} poin
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="p-6">
                <EmptyState
                  icon={CheckSquare}
                  illustration="empty-queue"
                  title="Tidak ada pengajuan menunggu"
                  description="Seluruh pengajuan pada wilayah kerja Anda telah selesai ditinjau."
                  action={
                    <Link
                      href="/reviewer/queue?status=completed"
                      className={buttonVariants({ variant: 'outline' })}
                    >
                      Lihat Riwayat Keputusan
                    </Link>
                  }
                />
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </ContentContainer>
  );
}
