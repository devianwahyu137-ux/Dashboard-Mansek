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

import { FirstUseGuide } from '@/components/help/first-use-guide';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { PageHeader } from '@/components/ui/page-header';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StateBanner } from '@/components/ui/state-banner';
import { requireSessionUser } from '@/features/auth/server';
import { getUnifiedHomeSummary } from '@/features/home/server';
import { ROLE_LABELS, resolveModuleAccess, resolveV3LandingRoute } from '@/lib/auth/rbac';
import { formatPoints } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function UnifiedHomePage() {
  const user = await requireSessionUser();
  const access = resolveModuleAccess(user);

  if (!access.isMultiModule) {
    redirect(resolveV3LandingRoute(user));
  }

  const summary = await getUnifiedHomeSummary(user);
  const { roles, commandCenter, employee, governance, management } = summary;
  const hasEmployee = roles.includes('EMPLOYEE');
  const canReview = roles.includes('REVIEWER') || roles.includes('ADMIN');
  const isAdmin = roles.includes('ADMIN');
  const isManagement = roles.includes('MANAGEMENT');

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Pusat Tugas Terpadu Area 3"
        title={`Selamat datang, ${user.fullName}`}
        description="Akses langsung Command Center operasional dan program Gamification Area 3 sesuai hak akun Anda tanpa perlu berpindah mode."
        status={
          access.isManagementOnly
            ? 'Manajemen · Pantau Baca-Saja'
            : access.commandCenterLevel === 'pic'
              ? 'Multi-Modul · PIC Wilayah'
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
                <span>Antrean Review ({governance?.pendingReviewCount ?? 0})</span>
              </Link>
            ) : null}
            <Link href="/command-center" className={buttonVariants({ variant: 'gold' })}>
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Buka Command Center</span>
            </Link>
          </div>
        }
      />

      {/* Skippable First-Use Guide */}
      <FirstUseGuide
        userId={user.id}
        hasCommandCenter={access.hasCommandCenter}
        hasGamification={access.hasGamification}
        hasEmployeeRole={hasEmployee}
        canReview={canReview}
        canManageAdmin={isAdmin}
        isManagementOnly={access.isManagementOnly}
      />

      {/* Actionable Revision or Queue Alert Strips (Concise, Non-Duplicate) */}
      {employee && employee.revisionCount > 0 ? (
        <StateBanner
          tone="warning"
          title={`${employee.revisionCount} pengajuan Anda menunggu perbaikan`}
          description="Perbarui rincian atau bukti pengajuan Anda agar dapat ditinjau ulang oleh Reviewer."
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

      {/* Two-Module Compact Launchpad */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Module 1: Command Center */}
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
                      Modul 1 · Operasional Wilayah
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
                  <span>Ringkasan &amp; Matriks</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/command-center?tab=performa"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <span>Performa 4 KPI</span>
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

        {/* Module 2: Gamification & Governance */}
        <Card variant="elevated" className="flex flex-col justify-between">
          <CardHeader className="border-b border-border/80 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-accent text-accent-foreground">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Modul 2 · Kompetisi &amp; Tata Kelola
                  </p>
                  <CardTitle className="text-base">Gamification &amp; Verifikasi</CardTitle>
                </div>
              </div>
              {hasEmployee && employee ? (
                <Badge variant="gold" className="tabular-nums">
                  {formatPoints(employee.verifiedPoints)} poin
                </Badge>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col justify-between space-y-4 pt-5">
            {employee ? (
              <div className="space-y-3 rounded-lg border border-border bg-elevated/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Kompetisi Berjalan
                    </p>
                    <p className="truncate text-sm font-semibold text-foreground">
                      {employee.activeCampaignTitle ?? 'Belum ada kompetisi aktif'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-primary dark:text-brand-gold tabular-nums">
                    {employee.rankPosition
                      ? `Peringkat #${employee.rankPosition}`
                      : 'Peserta Aktif'}
                  </span>
                </div>
                <ProgressBar
                  label={`${employee.approvedCount} disetujui · ${employee.pendingCount} menunggu verifikasi`}
                  value={employee.approvedCount}
                  max={Math.max(
                    1,
                    employee.approvedCount + employee.pendingCount + employee.revisionCount,
                  )}
                  tone="gold"
                />
              </div>
            ) : null}

            {governance ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated/60 p-3.5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Antrean Persetujuan
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">
                    {governance.pendingReviewCount} pengajuan siap diputuskan
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {governance.revisionReviewCount} menunggu revisi dari peserta
                  </p>
                </div>
                <Link href="/reviewer/queue" className={buttonVariants({ size: 'sm' })}>
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tinjau</span>
                </Link>
              </div>
            ) : null}

            {management ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-elevated/60 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Partisipasi Kompetisi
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
              {hasEmployee ? (
                <>
                  <Link href="/employee" className={buttonVariants({ size: 'sm' })}>
                    <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Beranda Poin</span>
                  </Link>
                  <Link
                    href="/employee/leaderboard"
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <span>Klasemen</span>
                  </Link>
                </>
              ) : null}
              {isAdmin ? (
                <>
                  <Link
                    href="/admin/campaigns"
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Kelola Kompetisi</span>
                  </Link>
                  <Link
                    href="/admin/participants"
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Peserta &amp; Reward</span>
                  </Link>
                </>
              ) : null}
              {isManagement && !isAdmin ? (
                <Link href="/management" className={buttonVariants({ size: 'sm' })}>
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ringkasan Eksekutif</span>
                </Link>
              ) : null}
              {isManagement ? (
                <Link
                  href={isAdmin ? '/admin/reports' : '/management/reports'}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <span>Laporan CSV</span>
                </Link>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        <strong>Catatan Tata Kelola:</strong> Checklist kegiatan &amp; angka KPI pada Command Center
        terpisah dari poin karyawan. Poin resmi hanya ditambahkan pada Point Ledger setelah
        pengajuan pencapaian disetujui Peninjau.
      </p>
    </ContentContainer>
  );
}
