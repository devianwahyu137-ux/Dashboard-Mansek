import {
  Activity,
  CalendarClock,
  CheckSquare,
  Clock3,
  Gift,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';

import { ActivityTimeline, type TimelineEntry } from '@/components/arena/activity-timeline';
import { RegionalAccentMark } from '@/components/arena/illustrations';
import { ComparisonBarChart } from '@/components/charts/comparison-bar-chart';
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
import { getAdminMetrics } from '@/features/governance/server';
import { getUniqueRoleCodes } from '@/lib/auth/rbac';
import { formatAuditActionLabel } from '@/lib/presentation/labels';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';
import { formatPoints, unwrapRelation } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function AdminWorkspacePage() {
  const user = await requireWorkspaceAccess('/admin');
  const roles = getUniqueRoleCodes(user);
  const metrics = await getAdminMetrics();

  const auditTimeline: TimelineEntry[] = metrics.recentAudit.map((row) => {
    const actor = unwrapRelation(row.profiles);
    const actorName = actor?.full_name ? `${actor.full_name} · ` : '';
    return {
      id: row.id,
      title: formatAuditActionLabel(row.action),
      subtitle: `${actorName}${formatJakartaDateTime(row.created_at, user.preferredLocale)}`,
    };
  });

  const activeCamp = metrics.activeCampaign;

  return (
    <ContentContainer variant="dashboard" className="space-y-7">
      <PageHeader
        eyebrow="Control Center"
        title={`Ringkasan Operasional — ${user.fullName}`}
        description="Pusat kendali antrean verifikasi, konfigurasi kompetisi Area 3, dan kesiapan distribusi reward."
        status="Administrator"
        actions={
          <div className="flex flex-wrap gap-2">
            {roles.includes('MANAGEMENT') ? (
              <Link href="/management" className={buttonVariants({ variant: 'outline' })}>
                Mode Eksekutif
              </Link>
            ) : null}
            <Link href="/admin/campaigns" className={buttonVariants({ variant: 'outline' })}>
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Kelola Kompetisi</span>
            </Link>
            <Link href="/reviewer/queue" className={buttonVariants()}>
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
              <span>Buka Antrean ({metrics.pendingSubmissions})</span>
            </Link>
          </div>
        }
      />

      {metrics.error ? (
        <StateBanner
          tone="error"
          title="Sebagian metrik gagal dimuat"
          description={metrics.error}
        />
      ) : null}

      {/* Highlighted Active Competition + Immediate Operational Priorities */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <Card className="border-brand-navy/15 bg-card">
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 pb-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Kompetisi Prioritas
              </p>
              <CardTitle className="text-lg">
                {activeCamp?.title ?? 'Belum ada kompetisi aktif'}
              </CardTitle>
            </div>
            {activeCamp ? <StatusBadge status={activeCamp.status} /> : null}
          </CardHeader>
          <CardContent className="space-y-4">
            {activeCamp ? (
              <>
                <div className="grid gap-3 rounded-lg border border-border/80 bg-elevated p-3.5 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Periode Berjalan</p>
                    <p className="mt-0.5 text-xs font-semibold text-foreground">
                      {formatJakartaDateOnly(activeCamp.starts_at, user.preferredLocale)} –{' '}
                      {formatJakartaDateOnly(activeCamp.ends_at, user.preferredLocale)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Batas Klaim Peserta</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-foreground">
                      <CalendarClock className="h-3.5 w-3.5 text-brand-gold" aria-hidden="true" />
                      <span>
                        {formatJakartaDateTime(
                          activeCamp.submission_deadline_at,
                          user.preferredLocale,
                        )}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Batas Verifikasi</p>
                    <p className="mt-0.5 text-xs font-semibold text-foreground">
                      {activeCamp.review_deadline_at
                        ? formatJakartaDateTime(activeCamp.review_deadline_at, user.preferredLocale)
                        : 'Mengikuti akhir periode'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    <strong className="text-foreground">{metrics.eligibleParticipants}</strong>{' '}
                    peserta memenuhi syarat ·{' '}
                    <strong className="text-foreground">{metrics.activeCampaigns}</strong> kompetisi
                    berjalan
                  </span>
                  <Link
                    href="/admin/campaigns"
                    className="inline-flex min-h-9 items-center font-semibold text-primary hover:underline dark:text-brand-gold"
                  >
                    Atur kompetisi &amp; aturan poin →
                  </Link>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Buat dan aktifkan kompetisi pertama pada menu Kelola Kompetisi.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border-brand-gold/35 bg-accent/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Tindakan Prioritas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5">
              <div>
                <p className="font-medium text-foreground">Antrean Verifikasi</p>
                <p className="text-xs text-muted-foreground">
                  {metrics.revisionSubmissions} klaim menunggu revisi peserta
                </p>
              </div>
              <Link
                href="/reviewer/queue"
                className={buttonVariants({
                  size: 'sm',
                  variant: metrics.pendingSubmissions > 0 ? 'default' : 'outline',
                })}
              >
                {metrics.pendingSubmissions} Klaim
              </Link>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5">
              <div>
                <p className="font-medium text-foreground">Distribusi Reward</p>
                <p className="text-xs text-muted-foreground">
                  {metrics.activeRewards} program reward aktif dikatalogkan
                </p>
              </div>
              <Link
                href="/admin/rewards"
                className={buttonVariants({ size: 'sm', variant: 'outline' })}
              >
                {metrics.pendingRewardFulfillments} Menunggu Kirim
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Focused 4-Card KPI Strip (with actionable links) */}
      <section aria-label="Metrik operasional utama">
        <div className="grid grid-cols-1 gap-3.5 min-[360px]:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Menunggu Verifikasi"
            value={String(metrics.pendingSubmissions)}
            detail="Klaim siap diputuskan reviewer"
            icon={Clock3}
            accent="navy"
            href="/reviewer/queue"
          />
          <MetricCard
            label="Partisipasi Lintas Program"
            value={`${metrics.participationRate}%`}
            detail={`Cakupan ${metrics.eligibleParticipants} peserta unik aktif`}
            icon={Activity}
            accent="success"
            href="/admin/participants"
          />
          <MetricCard
            label="Total Poin Terverifikasi"
            value={formatPoints(metrics.totalAwardedPoints)}
            detail={`${metrics.approvedSubmissions} disetujui · ${metrics.rejectedSubmissions} ditolak`}
            icon={Trophy}
            accent="gold"
            href="/admin/reports"
          />
          <MetricCard
            label="Antrean Distribusi Reward"
            value={String(metrics.pendingRewardFulfillments)}
            detail={`Dari ${metrics.activeRewards} program reward aktif`}
            icon={Gift}
            accent="neutral"
            href="/admin/rewards"
          />
        </div>
      </section>

      {/* Regional & Category Performance Comparison */}
      <section aria-label="Perbandingan performa wilayah dan kategori" className="space-y-4">
        <SectionHeader
          title="Perbandingan Performa Keseluruhan"
          description="Akumulasi poin resmi seluruh kompetisi aktif dan selesai per wilayah dan kategori."
          action={
            <Link
              href="/admin/reports"
              className="inline-flex min-h-9 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
            >
              Buka laporan lengkap →
            </Link>
          }
        />

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Poin Resmi per Wilayah Area 3</CardTitle>
            </CardHeader>
            <CardContent>
              <ComparisonBarChart
                title="Grafik poin terverifikasi per wilayah"
                data={metrics.regionalPoints}
                tone="navy"
                emptyMessage="Belum ada poin regional yang disetujui."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Poin Resmi per Kategori</CardTitle>
            </CardHeader>
            <CardContent>
              <ComparisonBarChart
                title="Grafik poin terverifikasi per kategori"
                data={metrics.categoryPoints}
                tone="success"
                emptyMessage="Belum ada poin kategori yang disetujui."
              />
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Priority Queue Preview + Administrative Audit Feed (no redundant sidebar copy) */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)] lg:items-start">
        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-2 border-b border-border/80 py-4">
            <CardTitle>Antrean Verifikasi Terbaru</CardTitle>
            <Link
              href="/reviewer/queue"
              className="inline-flex min-h-9 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
            >
              Lihat semua antrean
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {metrics.pendingQueuePreview.length ? (
              <div className="divide-y divide-border/80">
                {metrics.pendingQueuePreview.map((row) => {
                  const prof = unwrapRelation(row.profiles);
                  const reg = unwrapRelation(row.regions);
                  const act = unwrapRelation(row.activities);
                  const cat = act ? unwrapRelation(act.categories) : undefined;
                  return (
                    <Link
                      key={row.id}
                      href={`/reviewer/queue?selected=${row.id}`}
                      className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {row.title}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span>{prof?.full_name ?? 'Peserta'}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <RegionalAccentMark regionName={reg?.name} />
                            <span>{reg?.name ?? 'Wilayah'}</span>
                          </span>
                          {cat?.name ? <span>· {cat.name}</span> : null}
                          {row.submitted_at ? (
                            <span>
                              · {formatJakartaDateTime(row.submitted_at, user.preferredLocale)}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <StatusBadge status={row.status} />
                        <span className="text-xs font-semibold tabular-nums">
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
                  title="Antrean verifikasi bersih"
                  description="Tidak ada klaim menunggu keputusan reviewer saat ini."
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-2 border-b border-border/80 py-4">
            <CardTitle>Aktivitas Audit Terbaru</CardTitle>
            <Link
              href="/admin/audit"
              className="inline-flex min-h-9 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
            >
              Jejak audit →
            </Link>
          </CardHeader>
          <CardContent className="pt-2 pb-2">
            {auditTimeline.length > 0 ? (
              <ActivityTimeline items={auditTimeline} />
            ) : (
              <div className="py-6">
                <EmptyState
                  icon={Activity}
                  illustration="empty-filter"
                  title="Belum ada log audit"
                  description="Tindakan penting admin dan reviewer akan tercatat di sini."
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ContentContainer>
  );
}
