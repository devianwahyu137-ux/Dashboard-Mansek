'use client';

import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Layers,
} from 'lucide-react';
import { useMemo } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type {
  ComputedKpiCard,
  ExecutiveScorecardSummary,
  PriorityAlertItem,
  RadarAgendaEntry,
} from '@/features/command-center/calculations';
import {
  CC_SCOPE_META,
  CC_STATUS_META,
  KpiMetricTile,
  PORTFOLIO_BADGE_CLASSES,
} from '@/features/command-center/components/cc-shared';
import {
  CC_MATRIX_SCOPE_ORDER,
  CC_PORTFOLIO_LABELS,
  type CcProgramRecord,
  type CcRegionCode,
  type CcStatusCode,
} from '@/features/command-center/contracts';
import { cn } from '@/lib/utils';

export type MatrixStatusFilter = 'all' | 'outstanding' | CcStatusCode;

interface SummaryTabProps {
  programs: readonly CcProgramRecord[];
  scorecard: ExecutiveScorecardSummary;
  alerts: readonly PriorityAlertItem[];
  kpis: readonly ComputedKpiCard[];
  upcomingAgenda: readonly RadarAgendaEntry[];
  todayIso: string;
  todayHolidayLabels: readonly string[];
  editableKpiRegionIds: readonly string[];
  canEditKpi: boolean;
  onJumpToMatrix: (filter?: { statusFilter?: MatrixStatusFilter; search?: string }) => void;
  onJumpToTab: (tab: 'ringkasan' | 'kegiatan' | 'performa' | 'agenda' | 'tools') => void;
  onOpenProgram: (programId: string) => void;
  onQuickEditKpi: (kpi: ComputedKpiCard, regionCode?: CcRegionCode) => void;
}

export function SummaryTab({
  programs,
  scorecard,
  alerts,
  kpis,
  upcomingAgenda,
  todayIso,
  todayHolidayLabels,
  editableKpiRegionIds,
  canEditKpi,
  onJumpToMatrix,
  onJumpToTab,
  onOpenProgram,
  onQuickEditKpi,
}: SummaryTabProps) {
  const programById = useMemo(() => new Map(programs.map((p) => [p.id, p])), [programs]);

  const revisionScopesCount = useMemo(() => {
    let count = 0;
    for (const p of programs) {
      for (const sc of CC_MATRIX_SCOPE_ORDER) {
        if (p.scopes[sc].status === 'revision') count += 1;
      }
    }
    return count;
  }, [programs]);

  const scorecardTiles: Array<{
    id: string;
    label: string;
    value: string;
    subtext: string;
    icon: typeof ClipboardCheck;
    toneClass: string;
    filterStatus: MatrixStatusFilter;
  }> = [
    {
      id: 'exec-rate',
      label: 'Eksekusi Checklist',
      value: `${scorecard.executionRatePct.toFixed(1)}%`,
      subtext: `${scorecard.checkedCount} dari ${scorecard.totalChecklist} cakupan tuntas`,
      icon: ClipboardCheck,
      toneClass: 'border-primary/25 bg-primary/6 text-primary dark:text-sky-200',
      filterStatus: 'all',
    },
    {
      id: 'exec-programs',
      label: 'Program Aktif',
      value: String(scorecard.trackedItems),
      subtext: `${programs.filter((p) => p.isKpiProtected).length} program terkait KPI Area 3`,
      icon: Layers,
      toneClass: 'border-border bg-elevated/70 text-foreground',
      filterStatus: 'all',
    },
    {
      id: 'exec-done',
      label: 'Disetujui & Historis',
      value: String(scorecard.checkedCount),
      subtext: 'Cakupan berstatus Disetujui / Historis',
      icon: CheckCircle2,
      toneClass: 'border-brand-success/35 bg-success-surface text-success',
      filterStatus: 'approved',
    },
    {
      id: 'exec-outstanding',
      label: 'Perlu Tindak Lanjut',
      value: String(scorecard.outstandingCount),
      subtext: `${scorecard.followupItemsCount} program masih memiliki cakupan terbuka`,
      icon: Clock3,
      toneClass: 'border-brand-gold/45 bg-accent text-accent-foreground',
      filterStatus: 'outstanding',
    },
    {
      id: 'exec-revision',
      label: 'Perlu Revisi',
      value: String(revisionScopesCount),
      subtext: 'Prioritas klarifikasi wilayah / HO',
      icon: AlertTriangle,
      toneClass: 'border-destructive/35 bg-destructive-surface text-destructive',
      filterStatus: 'revision',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Scorecard */}
      <section className="space-y-3" aria-labelledby="scorecard-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="scorecard-heading" className="text-base font-semibold text-foreground">
              Executive Scorecard Operasional
            </h2>
            <p className="text-xs text-muted-foreground">
              Mengukur tingkat eksekusi checklist kegiatan wilayah &amp; Area 3 — terpisah dari KPI
              bisnis dan poin Gamifikasi.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onJumpToMatrix({ statusFilter: 'all' })}
          >
            <span>Buka Mission Control Matrix</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {scorecardTiles.map((tile, index) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => onJumpToMatrix({ statusFilter: tile.filterStatus })}
                className={cn(
                  'group flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  index === 0 && 'col-span-2 xl:col-span-1',
                  tile.toneClass,
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider opacity-85">
                    {tile.label}
                  </span>
                  <Icon className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{tile.value}</p>
                <p className="mt-1 text-[11px] leading-4 opacity-80">{tile.subtext}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Performance Monitor 4 KPI */}
      <section className="space-y-3" aria-labelledby="perf-summary-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="perf-summary-heading" className="text-base font-semibold text-foreground">
              Performance Monitor (4 KPI Utama Area 3)
            </h2>
            <p className="text-xs text-muted-foreground">
              Menghitung Pre Eligible Margin (rasio total aktual/target) serta rata-rata 3 wilayah
              untuk Mass to Pareto, Dormant Activation, dan DayTrade.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => onJumpToTab('performa')}>
            <span>Detail &amp; Rekap Bulanan</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((kpi) => (
            <KpiMetricTile
              key={kpi.code}
              kpi={kpi}
              editableRegionIds={editableKpiRegionIds}
              canEditAnyRegion={canEditKpi}
              onQuickEditRegion={onQuickEditKpi}
            />
          ))}
        </div>
      </section>

      {/* Bottom Split: Priority Alerts + Upcoming Radar */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Priority Alerts Operasional</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Item yang masih memiliki cakupan terbuka, menunggu verifikasi, atau revisi (
                {alerts.length} program).
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onJumpToMatrix({ statusFilter: 'outstanding' })}
            >
              Filter Prioritas
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {alerts.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Tidak ada Priority Alert aktif"
                description="Semua cakupan program aktif sudah berjalan sesuai target eksekusi."
              />
            ) : (
              alerts.slice(0, 6).map((alert) => {
                const prog = programById.get(alert.programId);
                const hasRevision =
                  prog &&
                  alert.outstandingScopes.some((sc) => prog.scopes[sc].status === 'revision');
                const badgeVariant =
                  hasRevision || alert.outstandingCount >= 3
                    ? 'destructive'
                    : alert.outstandingCount === 2
                      ? 'gold'
                      : 'navy';
                return (
                  <div
                    key={alert.programId}
                    className="flex flex-col justify-between gap-2.5 rounded-lg border border-border bg-elevated/50 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                        <Badge variant={badgeVariant}>
                          {alert.outstandingCount} Cakupan Belum Tuntas
                        </Badge>
                        <span
                          className={cn(
                            'rounded border px-1.5 py-0.5 text-[10px] font-semibold',
                            PORTFOLIO_BADGE_CLASSES[alert.portfolioCode],
                          )}
                        >
                          {CC_PORTFOLIO_LABELS[alert.portfolioCode]}
                        </span>
                        {prog?.deadlineLabel ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <span aria-hidden="true">·</span>
                            <span>{prog.deadlineLabel}</span>
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-sm font-semibold text-foreground">
                        {alert.title}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {alert.outstandingScopes.slice(0, 4).map((sc) => {
                          const st = prog?.scopes[sc].status ?? 'open';
                          return (
                            <span
                              key={`${alert.programId}-${sc}`}
                              className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                            >
                              <span>{CC_SCOPE_META[sc].shortLabel}:</span>
                              <span className="font-semibold text-foreground">
                                {CC_STATUS_META[st].shortLabel}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() => onOpenProgram(alert.programId)}
                    >
                      Buka Detail
                    </Button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Deadline Radar Terdekat</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                WIB Hari Ini: {todayIso}
                {todayHolidayLabels.length > 0 ? ` · ${todayHolidayLabels[0]}` : ''}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onJumpToTab('agenda')}>
              Kalender
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingAgenda.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="Belum ada agenda pada periode ini"
                description="Buka tab Agenda untuk meninjau kalender bulanan atau menambah tenggat."
              />
            ) : (
              upcomingAgenda.slice(0, 6).map((entry) => (
                <div
                  key={entry.archiveKey}
                  className="flex items-start justify-between gap-2 rounded-lg border border-border bg-elevated/45 p-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span className="text-[11px] font-semibold text-foreground tabular-nums">
                        {entry.isoDate}
                      </span>
                      {entry.isReminder ? <Badge variant="gold">Pengingat</Badge> : null}
                      {entry.isRepeat ? <Badge variant="navy">Berulang</Badge> : null}
                    </div>
                    <p className="truncate text-xs font-semibold text-foreground">{entry.title}</p>
                    <p className="text-[11px] text-muted-foreground">{entry.note}</p>
                  </div>
                  {entry.programId ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onOpenProgram(entry.programId!)}
                      className="shrink-0 text-xs"
                    >
                      Lihat
                    </Button>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
