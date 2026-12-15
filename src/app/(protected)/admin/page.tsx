import {
  Activity,
  BarChart3,
  CalendarClock,
  CheckSquare,
  Clock3,
  Gift,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
  Users,
} from 'lucide-react';
import Link from 'next/link';

import { ActivityTimeline, type TimelineEntry } from '@/components/arena/activity-timeline';
import { ComparisonBarChart } from '@/components/charts/comparison-bar-chart';
import { Badge } from '@/components/ui/badge';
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

export const dynamic = 'force-dynamic';

const CONTROL_MODULES = [
  {
    href: '/reviewer/queue',
    title: 'Pusat Persetujuan',
    description: 'Verifikasi klaim tertunda, periksa bukti, dan putuskan poin atau revisi.',
    icon: CheckSquare,
  },
  {
    href: '/admin/campaigns',
    title: 'Kelola Kompetisi & Aturan',
    description: 'Atur periode kompetisi, template kategori, aturan poin, dan finalisasi.',
    icon: SlidersHorizontal,
  },
  {
    href: '/admin/participants',
    title: 'Peserta & Peran Akses',
    description: 'Kelola wilayah kerja, tim, status akun aktif, dan penugasan peran.',
    icon: Users,
  },
  {
    href: '/admin/rewards',
    title: 'Reward & Distribusi',
    description: 'Tetapkan syarat peringkat/poin, pemenang terverifikasi, dan pengiriman.',
    icon: Gift,
  },
  {
    href: '/admin/reports',
    title: 'Laporan Area 3',
    description: 'Pantau partisipasi lintas wilayah & unduh ekspor CSV bebas formula berbahaya.',
    icon: BarChart3,
  },
  {
    href: '/admin/audit',
    title: 'Audit & Penyesuaian Poin',
    description: 'Periksa riwayat perubahan sensitif dan koreksi kompensasi poin terkontrol.',
    icon: ShieldCheck,
  },
] as const;

export default async function AdminWorkspacePage() {
  const user = await requireWorkspaceAccess('/admin');
  const roles = getUniqueRoleCodes(user);
  const metrics = await getAdminMetrics();

  const auditTimeline: TimelineEntry[] = metrics.recentAudit.map((row) => {
    const actor = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const actorName = actor?.full_name ? `${actor.full_name} · ` : '';
    return {
      id: row.id,
      title: formatAuditActionLabel(row.action),
      subtitle: `${actorName}${formatJakartaDateTime(row.created_at)}`,
    };
  });

  const activeCamp = metrics.activeCampaign;

  return (
    <ContentContainer variant="dashboard" className="space-y-8">
      <PageHeader
        eyebrow="Control Center"
        title={`Ringkasan Operasional — ${user.fullName}`}
        description="Pusat kendali antrean verifikasi, tingkat partisipasi kompetisi Area 3, dan kesiapan distribusi reward."
        status="Administrator"
        actions={
          <div className="flex flex-wrap gap-2">
            {roles.includes('MANAGEMENT') ? (
              <Link href="/management" className={buttonVariants({ variant: 'outline' })}>
                Mode Eksekutif
              </Link>
            ) : null}
            <Link href="/admin/campaigns" className={buttonVariants({ variant: 'outline' })}>
              Kelola Kompetisi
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

      {/* Highlighted Active Competition + Priority Attention */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <Card className="border-brand-navy/15 bg-card">
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 pb-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Kompetisi Prioritas
                </p>
                {activeCamp?.is_placeholder_demo ? (
                  <Badge variant="gold">Demo Sintetis</Badge>
                ) : null}
              </div>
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
                      {formatJakartaDateOnly(activeCamp.starts_at)} –{' '}
                      {formatJakartaDateOnly(activeCamp.ends_at)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Batas Klaim Peserta</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-foreground">
                      <CalendarClock className="h-3.5 w-3.5 text-brand-gold" aria-hidden="true" />
                      <span>{formatJakartaDateTime(activeCamp.submission_deadline_at)}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Batas Verifikasi</p>
                    <p className="mt-0.5 text-xs font-semibold text-foreground">
                      {activeCamp.review_deadline_at
                        ? formatJakartaDateTime(activeCamp.review_deadline_at)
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
                    className="font-semibold text-primary hover:underline dark:text-brand-gold"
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

      {/* Focused 4-Card Primary KPI Strip */}
      <section aria-label="Metrik operasional utama" className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 min-[360px]:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Menunggu Verifikasi"
            value={String(metrics.pendingSubmissions)}
            detail="Klaim siap diputuskan reviewer"
            icon={Clock3}
            accent="navy"
          />
          <MetricCard
            label="Tingkat Partisipasi"
            value={`${metrics.participationRate}%`}
            detail={`Peserta pengaju ÷ ${metrics.eligibleParticipants} eligible`}
            icon={Activity}
            accent="success"
          />
          <MetricCard
            label="Total Poin Terverifikasi"
            value={String(metrics.totalAwardedPoints)}
            detail={`${metrics.approvedSubmissions} disetujui · ${metrics.rejectedSubmissions} ditolak`}
            icon={Trophy}
            accent="gold"
          />
          <MetricCard
            label="Distribusi Reward"
            value={String(metrics.pendingRewardFulfillments)}
            detail={`Belum terkirim (${metrics.activeRewards} program aktif)`}
            icon={Gift}
            accent="neutral"
          />
        </div>
      </section>

      {/* Priority Queue Preview + Regional & Category Comparison */}
      <section aria-label="Pratinjau antrean dan perbandingan" className="space-y-4">
        <SectionHeader
          title="Perbandingan Performa & Antrean Masuk"
          description="Poin resmi terverifikasi per wilayah dan kategori disertai klaim tertunda terlama."
          action={
            <Link
              href="/admin/reports"
              className="text-xs font-medium text-primary hover:underline dark:text-brand-gold"
            >
              Buka laporan lengkap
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

        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-2 border-b border-border/80 py-4">
            <CardTitle>Antrean Verifikasi Terbaru</CardTitle>
            <Link
              href="/reviewer/queue"
              className="text-xs font-medium text-primary hover:underline dark:text-brand-gold"
            >
              Lihat semua antrean
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {metrics.pendingQueuePreview.length ? (
              <div className="divide-y divide-border/80">
                {metrics.pendingQueuePreview.map((row) => {
                  const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                  const reg = Array.isArray(row.regions) ? row.regions[0] : row.regions;
                  const act = Array.isArray(row.activities) ? row.activities[0] : row.activities;
                  const cat = act
                    ? Array.isArray(act.categories)
                      ? act.categories[0]
                      : act.categories
                    : null;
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
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {prof?.full_name ?? 'Peserta'} · {reg?.name ?? 'Wilayah'}
                          {cat?.name ? ` · ${cat.name}` : ''}
                          {row.submitted_at ? ` · ${formatJakartaDateTime(row.submitted_at)}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <StatusBadge status={row.status} />
                        <span className="text-xs font-semibold tabular-nums">
                          Estimasi {row.claimed_points} poin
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
                  title="Antrean verifikasi bersih"
                  description="Tidak ada klaim menunggu keputusan reviewer saat ini."
                />
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Control Modules + Human-Readable Recent Administrative Activity */}
      <section
        aria-label="Navigasi operasional dan aktivitas"
        className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)] lg:items-start"
      >
        <div className="space-y-4">
          <SectionHeader
            title="Modul Pengelolaan"
            description="Akses terstruktur seluruh fungsi kompetisi, peserta, reward, dan pelaporan."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {CONTROL_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.href}
                  href={mod.href}
                  className="group rounded-xl border border-border bg-card p-4 shadow-[var(--surface-shadow)] transition-all duration-150 hover:border-input hover:bg-elevated/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-elevated text-primary transition-colors group-hover:border-primary/30 dark:text-brand-gold">
                      <Icon className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
                    </div>
                    <h3 className="text-sm font-semibold tracking-tight text-foreground">
                      {mod.title}
                    </h3>
                  </div>
                  <p className="mt-2.5 text-xs leading-5 text-muted-foreground">
                    {mod.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          <SectionHeader
            title="Aktivitas Administrasi Terbaru"
            description="Catatan tindakan penting oleh admin & reviewer."
            action={
              <Link
                href="/admin/audit"
                className="text-xs font-medium text-primary hover:underline dark:text-brand-gold"
              >
                Buka jejak audit
              </Link>
            }
          />
          <Card>
            <CardContent className="pt-2 pb-2">
              {auditTimeline.length > 0 ? (
                <ActivityTimeline items={auditTimeline} />
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Belum ada aktivitas administrasi tercatat.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </ContentContainer>
  );
}
