import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckSquare,
  Compass,
  Gift,
  PlusCircle,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { RegionalAccentMark } from '@/components/arena/illustrations';
import { TeamBannerArtwork } from '@/components/arena/team-banner-artwork';
import { FirstUseGuide } from '@/components/help/first-use-guide';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { PageHeader } from '@/components/ui/page-header';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireSessionUser } from '@/features/auth/server';
import { getUnifiedHomeSummary } from '@/features/home/server';
import {
  getUniqueRoleCodes,
  ROLE_LABELS,
  resolveModuleAccess,
  resolveV3LandingRoute,
} from '@/lib/auth/rbac';
import { formatAuditActionLabel } from '@/lib/presentation/labels';
import { formatJakartaDateTime } from '@/lib/time/jakarta';
import { formatPoints } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function UnifiedHomePage() {
  const user = await requireSessionUser();
  const access = resolveModuleAccess(user);
  const userRoles = getUniqueRoleCodes(user);
  const hasPengelolaAccess =
    access.isMultiModule ||
    userRoles.some((r) => r === 'ADMIN' || r === 'REVIEWER' || r === 'MANAGEMENT');

  if (!hasPengelolaAccess) {
    redirect(resolveV3LandingRoute(user));
  }

  const summary = await getUnifiedHomeSummary(user);
  const { roles, commandCenter, employee, governance, admin, management } = summary;

  const { isLocalTeamBannerAvailable } = await import('@/lib/assets/team-banner');
  const hasTeamBanner = isLocalTeamBannerAvailable();
  const hasEmployee = roles.includes('EMPLOYEE');
  const canReview = roles.includes('REVIEWER') || roles.includes('ADMIN');
  const isAdmin = roles.includes('ADMIN');
  const isManagement = roles.includes('MANAGEMENT');

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Beranda Pengelola"
        title={`Selamat datang, ${user.fullName}`}
        description="Pantau operasional wilayah, periksa pengajuan peserta, dan kelola program Area 3 dalam satu portal sesuai kewenangan akun Anda."
        status={
          access.isManagementOnly
            ? 'Manajemen · Baca-Saja'
            : access.commandCenterLevel === 'pic'
              ? 'Pengelola · PIC Wilayah'
              : roles.map((r) => ROLE_LABELS[r]).join(' · ')
        }
        statusVariant={access.isManagementOnly ? 'gold' : 'navy'}
        actions={
          <div className="flex flex-wrap gap-2">
            {hasEmployee ? (
              <Link
                href={
                  employee?.activeCampaignId
                    ? `/employee/submissions/new?campaign=${employee.activeCampaignId}`
                    : '/employee/submissions/new'
                }
                className={buttonVariants()}
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>Ajukan Pencapaian</span>
              </Link>
            ) : null}
            {canReview ? (
              <Link
                href="/reviewer/queue"
                className={buttonVariants({ variant: hasEmployee ? 'outline' : 'default' })}
              >
                <CheckSquare className="h-4 w-4" aria-hidden="true" />
                <span>Pengajuan ({governance?.pendingReviewCount ?? 0})</span>
              </Link>
            ) : null}
            {commandCenter ? (
              <Link href="/command-center" className={buttonVariants({ variant: 'gold' })}>
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Buka Command Center</span>
              </Link>
            ) : null}
          </div>
        }
      />

      {hasTeamBanner || commandCenter ? (
        <section
          aria-label="Sorotan tim operasional Area 3"
          className="hidden overflow-hidden rounded-xl border border-[#1B3E5D]/25 bg-gradient-to-r from-[#10273D] via-[#153450] to-[#1B3E5D] p-3.5 text-[#F7F5F0] shadow-[var(--surface-shadow)] md:block"
        >
          <div className="grid items-center gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#E6CE9E]">
                One Team · Area 3
              </p>
              <p className="text-sm font-semibold text-white">
                Kolaborasi Jabar Juara, Jateng DIY, &amp; Kalimantan
              </p>
              <p className="text-xs text-[#F7F5F0]/75">
                Pantau prioritas wilayah dan putuskan pengajuan peserta dari satu beranda.
              </p>
            </div>
            <TeamBannerArtwork allowPhoto={hasTeamBanner} variant="editorial" />
          </div>
        </section>
      ) : null}

      <FirstUseGuide
        userId={user.id}
        hasCommandCenter={access.hasCommandCenter}
        hasGamification={access.hasGamification}
        hasEmployeeRole={hasEmployee}
        canReview={canReview}
        canManageAdmin={isAdmin}
        isManagementOnly={access.isManagementOnly}
      />

      {employee && employee.revisionCount > 0 ? (
        <StateBanner
          tone="warning"
          title={`${employee.revisionCount} pengajuan pribadi menunggu perbaikan`}
          description="Perbarui rincian atau bukti pengajuan Anda agar dapat ditinjau ulang."
          action={
            <Link
              href="/employee/submissions?status=action_required"
              className={buttonVariants({ size: 'sm' })}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Perbaiki Sekarang</span>
            </Link>
          }
        />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Command Center Card */}
        {commandCenter ? (
          <Card variant="elevated" className="flex flex-col justify-between">
            <CardHeader className="border-b border-border/80 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-brand-navy text-brand-gold">
                    <Compass className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                      Operasional Wilayah
                    </p>
                    <CardTitle className="text-base">Command Center Area 3</CardTitle>
                  </div>
                </div>
                <Badge variant={access.commandCenterLevel === 'viewer' ? 'gold' : 'navy'}>
                  {access.commandCenterLevel === 'manager'
                    ? 'Administrator'
                    : access.commandCenterLevel === 'pic'
                      ? 'PIC Wilayah'
                      : 'Baca-Saja'}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col justify-between space-y-4 pt-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-elevated/60 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Eksekusi Checklist
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
                    {commandCenter.executionRatePct.toFixed(1)}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {commandCenter.activeProgramCount} program · {commandCenter.outstandingCount}{' '}
                    cakupan proses
                  </p>
                </div>

                <div className="rounded-lg border border-border bg-elevated/60 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Pre Eligible Margin
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
                    {commandCenter.marginPct !== null
                      ? `${commandCenter.marginPct.toFixed(1)}%`
                      : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {commandCenter.marginMet ? 'Target Area 3 tercapai' : 'Pemantauan target bulan'}
                  </p>
                </div>
              </div>

              {commandCenter.topAlerts.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <AlertTriangle className="h-3.5 w-3.5 text-brand-gold" aria-hidden="true" />
                    <span>Prioritas Tindak Lanjut ({commandCenter.alertsCount})</span>
                  </p>
                  <ul className="space-y-1.5">
                    {commandCenter.topAlerts.map((alert) => (
                      <li
                        key={alert.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-background/60 px-3 py-2 text-xs"
                      >
                        <span className="truncate font-medium text-foreground">{alert.title}</span>
                        <Badge variant="outline" className="shrink-0 text-[10px] tabular-nums">
                          {alert.outstandingCount} cakupan
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {commandCenter.nextAgenda ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-elevated/45 px-3 py-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <CalendarClock
                      className="h-3.5 w-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-foreground">
                      {commandCenter.nextAgenda.title}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                    {commandCenter.nextAgenda.isoDate} WIB
                  </span>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2 border-t border-border/80 pt-4">
                <Link href="/command-center" className={buttonVariants({ size: 'sm' })}>
                  <span>Mission Control Matrix</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/command-center?tab=performa"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <span>Performance Monitor</span>
                </Link>
                <Link
                  href="/command-center?tab=agenda"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <span>Agenda Radar</span>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Program, Review & Governance Card */}
        <Card variant="elevated" className="flex flex-col justify-between">
          <CardHeader className="border-b border-border/80 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-accent text-accent-foreground">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Program, Persetujuan &amp; Poin
                  </p>
                  <CardTitle className="text-base">
                    {admin
                      ? 'Ringkasan Pengelolaan Program'
                      : management
                        ? 'Pemantauan Kinerja Program (Baca-Saja)'
                        : 'Tugas Verifikasi & Aktivitas Pribadi'}
                  </CardTitle>
                </div>
              </div>
              {hasEmployee && employee ? (
                <Badge variant="gold" className="tabular-nums">
                  {formatPoints(employee.verifiedPoints)} poin pribadi
                </Badge>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col justify-between space-y-4 pt-5">
            {admin ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Link
                  href="/reviewer/queue"
                  className="rounded-lg border border-border bg-elevated/60 p-3 transition-colors hover:border-primary/40"
                >
                  <p className="text-[11px] font-semibold text-muted-foreground">Pengajuan Baru</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                    {governance?.pendingReviewCount ?? 0}
                  </p>
                </Link>
                <Link
                  href="/admin/campaigns"
                  className="rounded-lg border border-border bg-elevated/60 p-3 transition-colors hover:border-primary/40"
                >
                  <p className="text-[11px] font-semibold text-muted-foreground">Program Aktif</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                    {admin.activeCampaigns}
                  </p>
                </Link>
                <Link
                  href="/admin/participants"
                  className="rounded-lg border border-border bg-elevated/60 p-3 transition-colors hover:border-primary/40"
                >
                  <p className="text-[11px] font-semibold text-muted-foreground">Partisipasi</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                    {admin.participationRate}%
                  </p>
                </Link>
                <Link
                  href="/admin/rewards"
                  className="rounded-lg border border-border bg-elevated/60 p-3 transition-colors hover:border-primary/40"
                >
                  <p className="text-[11px] font-semibold text-muted-foreground">Antrean Reward</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                    {admin.pendingRewardFulfillments}
                  </p>
                </Link>
              </div>
            ) : null}

            {canReview && !admin ? (
              <Link
                href="/reviewer/queue"
                className="flex items-center justify-between gap-3 rounded-lg border border-brand-gold/45 bg-accent/65 px-3.5 py-2.5 text-xs transition-colors hover:bg-accent"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {governance?.pendingReviewCount
                      ? `${governance.pendingReviewCount} Pengajuan Siap Diperiksa`
                      : 'Antrean Verifikasi Wilayah Bersih'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Periksa klaim tim wilayah Anda secara objektif tanpa klaim pribadi.
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary dark:text-brand-gold">
                  <span>Periksa</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            ) : null}

            {employee ? (
              <div className="space-y-3 rounded-lg border border-border bg-elevated/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Aktivitas Pribadi Saya
                    </p>
                    <p className="truncate text-sm font-semibold text-foreground">
                      {employee.activeCampaignTitle ?? 'Belum ada program aktif'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-primary dark:text-brand-gold tabular-nums">
                    {employee.rankPosition
                      ? `Peringkat #${employee.rankPosition}`
                      : 'Peserta Aktif'}
                  </span>
                </div>
                <ProgressBar
                  label={`${employee.approvedCount} disetujui · ${employee.pendingCount} menunggu keputusan`}
                  value={employee.approvedCount}
                  max={Math.max(
                    1,
                    employee.approvedCount + employee.pendingCount + employee.revisionCount,
                  )}
                  tone="gold"
                />
              </div>
            ) : null}

            {management ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-elevated/60 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Partisipasi Program
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
                    {management.participationRate}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">Peserta aktif wilayah</p>
                </div>
                <div className="rounded-lg border border-border bg-elevated/60 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Laju Persetujuan
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
                    {management.approvalRate}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {formatPoints(management.totalAwardedPoints)} poin tercatat
                  </p>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 border-t border-border/80 pt-4">
              {isAdmin ? (
                <>
                  <Link
                    href="/admin/campaigns"
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Program &amp; Reward</span>
                  </Link>
                  <Link
                    href="/admin/participants"
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tim &amp; Akses</span>
                  </Link>
                  <Link
                    href="/admin/reports"
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <span>Laporan</span>
                  </Link>
                </>
              ) : null}
              {isManagement && !isAdmin ? (
                <>
                  <Link href="/management" className={buttonVariants({ size: 'sm' })}>
                    <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Analisis Eksekutif</span>
                  </Link>
                  <Link
                    href="/management/reports"
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <span>Laporan &amp; CSV</span>
                  </Link>
                </>
              ) : null}
              {hasEmployee ? (
                <>
                  <Link href="/employee" className={buttonVariants({ size: 'sm' })}>
                    <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Beranda Pribadi</span>
                  </Link>
                  <Link
                    href="/employee/leaderboard"
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <span>Klasemen</span>
                  </Link>
                </>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actionable Pengajuan Queue + Admin Audit Feed (Merged from /reviewer & /admin) */}
      {governance || admin ? (
        <div
          className={
            governance && admin
              ? 'grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)] lg:items-start'
              : ''
          }
        >
          {governance ? (
            <Card className="overflow-hidden">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-border/80 py-4">
                <div>
                  <CardTitle className="text-base">
                    Pengajuan Menunggu Keputusan ({governance.pendingReviewCount})
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {governance.revisionReviewCount} menunggu revisi ·{' '}
                    {governance.completedReviewCount} selesai ditinjau dalam wilayah Anda
                  </p>
                </div>
                <Link
                  href="/reviewer/queue"
                  className={buttonVariants({
                    size: 'sm',
                    variant: governance.pendingReviewCount > 0 ? 'default' : 'outline',
                  })}
                >
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Buka Semua Pengajuan</span>
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {governance.pendingPreview.length > 0 ? (
                  <div className="divide-y divide-border/80">
                    {governance.pendingPreview.map((item) => (
                      <Link
                        key={item.id}
                        href={`/reviewer/queue?selected=${item.id}`}
                        className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {item.title}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span>{item.participantName}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <RegionalAccentMark regionName={item.regionName} />
                              <span>{item.regionName}</span>
                            </span>
                            {item.categoryName ? <span>· {item.categoryName}</span> : null}
                            {item.submittedAt ? (
                              <span>
                                · {formatJakartaDateTime(item.submittedAt, user.preferredLocale)}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5">
                          <StatusBadge status={item.status} />
                          <span className="text-xs font-semibold tabular-nums text-foreground">
                            Estimasi {formatPoints(item.claimedPoints)} poin
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="px-5 py-6 text-sm text-muted-foreground">
                    Semua pengajuan dalam cakupan tugas Anda sudah ditinjau.
                  </p>
                )}
              </CardContent>
            </Card>
          ) : null}

          {admin ? (
            <Card className="overflow-hidden">
              <CardHeader className="flex-row items-center justify-between gap-2 border-b border-border/80 py-4">
                <div>
                  <CardTitle className="text-base">Aktivitas Audit Terbaru</CardTitle>
                  {admin.activeCampaignTitle ? (
                    <p className="text-xs text-muted-foreground">
                      Program aktif: {admin.activeCampaignTitle}
                    </p>
                  ) : null}
                </div>
                <Link
                  href="/admin/audit"
                  className="inline-flex min-h-9 items-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
                >
                  Lihat audit →
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {admin.recentAudit.length > 0 ? (
                  <div className="divide-y divide-border/80">
                    {admin.recentAudit.map((entry) => (
                      <div key={entry.id} className="px-5 py-3 text-xs">
                        <p className="font-medium text-foreground">
                          {formatAuditActionLabel(entry.action)}
                        </p>
                        <p className="mt-0.5 text-muted-foreground">
                          {entry.actorName ? `${entry.actorName} · ` : ''}
                          {formatJakartaDateTime(entry.createdAt, user.preferredLocale)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="px-5 py-6 text-xs text-muted-foreground">
                    Belum ada catatan aktivitas terbaru.
                  </p>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      <p className="text-xs leading-5 text-muted-foreground">
        <strong>Catatan Tata Kelola:</strong> Checklist kegiatan dan angka KPI pada Command Center
        terpisah dari poin karyawan. Poin terverifikasi hanya dicatat setelah pengajuan pencapaian
        disetujui Peninjau.
      </p>
    </ContentContainer>
  );
}
