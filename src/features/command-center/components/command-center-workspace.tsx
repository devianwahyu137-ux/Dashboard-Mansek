'use client';

import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  EyeOff,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import type { ComputedKpiCard } from '@/features/command-center/calculations';
import {
  KpiMetricTile,
  MorMeetBanner,
  PrivacyVeilOverlay,
  SessionWatermarkOverlay,
} from '@/features/command-center/components/cc-shared';
import { type MatrixFilterState, MatrixTab } from '@/features/command-center/components/matrix-tab';
import {
  PerformanceTab,
  QuickEditKpiDialog,
} from '@/features/command-center/components/performance-tab';
import {
  ProgramDetailSheet,
  ProgramFormDialog,
} from '@/features/command-center/components/program-dialogs';
import { RadarTab } from '@/features/command-center/components/radar-tab';
import {
  type MatrixStatusFilter,
  SummaryTab,
} from '@/features/command-center/components/summary-tab';
import {
  CommandCenterGuidebookPanel,
  ToolsSettingsTab,
} from '@/features/command-center/components/tools-settings-tab';
import type {
  CcPortfolioCode,
  CcProgramRecord,
  CcRegionCode,
} from '@/features/command-center/contracts';
import type { CommandCenterOverviewData } from '@/features/command-center/server';
import type { CcScopeCode } from '@/lib/auth/rbac';
import { cn } from '@/lib/utils';

export type CommandCenterTabKey = 'ringkasan' | 'kegiatan' | 'performa' | 'agenda' | 'tools';

const INITIAL_FILTER: MatrixFilterState = {
  view: 'active',
  search: '',
  portfolio: 'all',
  scope: 'all',
  status: 'all',
  sortBy: 'priority',
  groupByPortfolio: true,
  showDeadlineCol: true,
};

interface CommandCenterWorkspaceProps {
  overview: CommandCenterOverviewData;
  currentUserId: string;
  initialTab?: CommandCenterTabKey;
  initialMatrixView?: 'active' | 'archived';
  hasTeamBanner?: boolean;
}

export function CommandCenterWorkspace({
  overview,
  currentUserId,
  initialTab = 'ringkasan',
  initialMatrixView = 'active',
  hasTeamBanner = false,
}: CommandCenterWorkspaceProps) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<CommandCenterTabKey>(initialTab);
  const [presentationMode, setPresentationMode] = useState<'standard' | 'command'>('standard');
  const [matrixFilter, setMatrixFilter] = useState<MatrixFilterState>({
    ...INITIAL_FILTER,
    view: initialMatrixView,
  });

  // Visual presentation helpers (user preference state)
  const [showMorMeet, setShowMorMeet] = useState(false);
  const [commandBannerHidden, setCommandBannerHidden] = useState(false);
  const [privacyVeil, setPrivacyVeil] = useState(false);
  const [watermarkEnabled, setWatermarkEnabled] = useState(false);
  const [watermarkOpacity, setWatermarkOpacity] = useState(14);
  const [guidebookSheetOpen, setGuidebookSheetOpen] = useState(false);

  // Conflict notice banner
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  // Shared Modals & Drawers
  const [detailProgramId, setDetailProgramId] = useState<string | null>(null);
  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    program: CcProgramRecord | null;
    defaultDeadlineDate?: string | null;
  }>({ open: false, program: null, defaultDeadlineDate: null });
  const [quickKpiState, setQuickKpiState] = useState<{
    kpi: ComputedKpiCard | null;
    regionCode: CcRegionCode;
  } | null>(null);

  const allProgramsMap = useMemo(() => {
    const map = new Map<string, CcProgramRecord>();
    for (const p of overview.programs) map.set(p.id, p);
    for (const p of overview.archivedPrograms) map.set(p.id, p);
    return map;
  }, [overview.programs, overview.archivedPrograms]);

  const activeDetailProgram = detailProgramId
    ? (allProgramsMap.get(detailProgramId) ?? null)
    : null;

  const todayEntry = useMemo(
    () => overview.radar.dates.find((d) => d.iso === overview.radar.todayIso) ?? null,
    [overview.radar],
  );

  const upcomingAgenda = useMemo(() => {
    return overview.radar.dates
      .filter((d) => d.iso >= overview.radar.todayIso)
      .flatMap((d) => d.entries);
  }, [overview.radar]);

  const { capabilities } = overview;
  const canWriteOperational =
    !capabilities.isManagementOnly &&
    (capabilities.accessLevel === 'pic' || capabilities.accessLevel === 'manager');

  function handleRefresh() {
    setConflictBanner(null);
    router.refresh();
  }

  function handleJumpToMatrix(nextFilter?: {
    statusFilter?: MatrixStatusFilter;
    search?: string;
    portfolio?: 'all' | CcPortfolioCode;
    scope?: 'all' | CcScopeCode;
  }) {
    setMatrixFilter((prev) => ({
      ...prev,
      view: 'active',
      status: nextFilter?.statusFilter ?? prev.status,
      search: nextFilter?.search ?? prev.search,
      portfolio: nextFilter?.portfolio ?? prev.portfolio,
      scope: nextFilter?.scope ?? prev.scope,
    }));
    setActiveTab('kegiatan');
    setPresentationMode('standard');
  }

  function togglePresentationMode(nextMode: 'standard' | 'command') {
    setPresentationMode(nextMode);
    if (typeof document !== 'undefined') {
      if (nextMode === 'command' && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => undefined);
      } else if (nextMode === 'standard' && document.fullscreenElement) {
        document.exitFullscreen().catch(() => undefined);
      }
    }
  }

  function handleApplyPreset(config: Record<string, unknown>) {
    if (config.matrixFilter && typeof config.matrixFilter === 'object') {
      setMatrixFilter((prev) => ({
        ...prev,
        ...(config.matrixFilter as Partial<MatrixFilterState>),
      }));
      setActiveTab('kegiatan');
    } else if (
      typeof config.portfolio === 'string' ||
      typeof config.statusFilter === 'string' ||
      typeof config.status === 'string' ||
      typeof config.scope === 'string' ||
      typeof config.search === 'string' ||
      typeof config.view === 'string'
    ) {
      setMatrixFilter((prev) => ({
        ...prev,
        portfolio:
          typeof config.portfolio === 'string'
            ? (config.portfolio as MatrixFilterState['portfolio'])
            : prev.portfolio,
        status:
          typeof config.statusFilter === 'string'
            ? (config.statusFilter as MatrixStatusFilter)
            : typeof config.status === 'string'
              ? (config.status as MatrixStatusFilter)
              : prev.status,
        scope:
          typeof config.scope === 'string'
            ? (config.scope as MatrixFilterState['scope'])
            : prev.scope,
        search: typeof config.search === 'string' ? config.search : prev.search,
        view:
          config.view === 'archived' || config.view === 'active' ? config.view : prev.view,
      }));
      setActiveTab('kegiatan');
    }
    if (config.presentationMode === 'command' || config.presentationMode === 'standard') {
      togglePresentationMode(config.presentationMode);
    }
    if (typeof config.showMorMeet === 'boolean') setShowMorMeet(config.showMorMeet);
    if (typeof config.watermarkEnabled === 'boolean') setWatermarkEnabled(config.watermarkEnabled);
    if (typeof config.watermarkOpacity === 'number') setWatermarkOpacity(config.watermarkOpacity);
    pushToast({ title: 'Preset workspace diterapkan', tone: 'success' });
  }

  const accessBadgeLabel =
    capabilities.accessLevel === 'manager'
      ? 'Administrator Penuh'
      : capabilities.accessLevel === 'pic'
        ? 'PIC Operasional'
        : 'Mode Pantau Baca-Saja';

  const presentationBar = (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-[var(--surface-shadow)]">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-brand-navy px-2 py-0.5 text-[10px] font-bold tracking-wider text-brand-gold">
            COMMAND CENTER AREA 3
          </span>
          <Badge variant={capabilities.isManagementOnly ? 'gold' : 'navy'}>
            {accessBadgeLabel}
          </Badge>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {overview.scorecard.executionRatePct.toFixed(1)}% Eksekusi · {overview.programs.length}{' '}
            Program Aktif
          </span>
        </div>
        <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">
          Operasional &amp; Performa Wilayah Area 3
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={showMorMeet ? 'gold' : 'outline'}
          size="sm"
          onClick={() => setShowMorMeet((v) => !v)}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">MORMEET</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setGuidebookSheetOpen(true)}
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Guidebook</span>
        </Button>

        <Button
          type="button"
          variant={privacyVeil ? 'destructive' : 'outline'}
          size="sm"
          onClick={() => setPrivacyVeil(true)}
        >
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Privasi</span>
        </Button>

        <div className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5">
          <button
            type="button"
            onClick={() => togglePresentationMode('standard')}
            className={cn(
              'inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors',
              presentationMode === 'standard'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Standard View</span>
          </button>
          <button
            type="button"
            onClick={() => togglePresentationMode('command')}
            className={cn(
              'inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors',
              presentationMode === 'command'
                ? 'bg-brand-navy text-brand-gold shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {presentationMode === 'command' ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Command View</span>
          </button>
        </div>

        {capabilities.canManagePrograms ? (
          <Button
            type="button"
            size="sm"
            onClick={() =>
              setFormModalState({ open: true, program: null, defaultDeadlineDate: null })
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kegiatan</span>
          </Button>
        ) : null}
      </div>
    </div>
  );

  const conflictAlertBanner = conflictBanner ? (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive-surface px-4 py-3 text-xs text-destructive"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          <strong>Konflik Versi Terdeteksi:</strong> {conflictBanner}
        </span>
      </div>
      <Button type="button" size="sm" variant="destructive" onClick={handleRefresh}>
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Muat Ulang Data Terbaru</span>
      </Button>
    </div>
  ) : null;

  return (
    <>
      {privacyVeil ? <PrivacyVeilOverlay onDisable={() => setPrivacyVeil(false)} /> : null}
      {watermarkEnabled ? (
        <SessionWatermarkOverlay
          viewerName={capabilities.viewerName}
          viewerCode={capabilities.viewerCode}
          opacityPercent={watermarkOpacity}
        />
      ) : null}

      {presentationMode === 'command' ? (
        /* COMMAND VIEW: Fullscreen Cockpit (Top Banner | Left Matrix | Middle 4 KPIs & Alerts | Right Radar & Scorecard) */
        <div
          aria-label="Command View Operasional"
          className="fixed inset-0 z-40 overflow-y-auto bg-background p-3 sm:p-4"
        >
          <div className="mx-auto max-w-[1680px] space-y-3.5">
            {presentationBar}
            {conflictAlertBanner}
            {!commandBannerHidden ? (
              <MorMeetBanner
                allowPhoto={hasTeamBanner}
                onClose={() => setCommandBannerHidden(true)}
              />
            ) : null}

            <div className="grid gap-3.5 xl:grid-cols-12 xl:items-start">
              {/* LEFT: Mission Control Matrix */}
              <div className="space-y-3 xl:col-span-6">
                <div className="rounded-xl border border-border bg-card p-3.5 shadow-[var(--surface-shadow)]">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-foreground">
                        Mission Control Matrix (Live Sync)
                      </h2>
                      <p className="text-[11px] text-muted-foreground">
                        {overview.programs.length} kegiatan aktif · klik status wilayah untuk
                        perbarui cepat
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleJumpToMatrix({ statusFilter: 'all' })}
                    >
                      Filter Lengkap
                    </Button>
                  </div>
                  <MatrixTab
                    programs={overview.programs}
                    archivedPrograms={overview.archivedPrograms}
                    filter={matrixFilter}
                    onFilterChange={setMatrixFilter}
                    currentUserId={currentUserId}
                    canManagePrograms={capabilities.canManagePrograms}
                    isManagementOnly={capabilities.isManagementOnly}
                    editableScopesByProgram={capabilities.editableScopesByProgram}
                    onOpenProgram={(prog) => setDetailProgramId(prog.id)}
                    onCreateProgram={() =>
                      setFormModalState({ open: true, program: null, defaultDeadlineDate: null })
                    }
                    onSuccess={handleRefresh}
                    onConflict={(msg) => setConflictBanner(msg)}
                    hideDeadlineCol
                    cockpitCompact
                  />
                </div>
              </div>

              {/* MIDDLE: 4 KPI Groups + Priority Alerts */}
              <div className="space-y-3.5 xl:col-span-3">
                <div className="rounded-xl border border-border bg-card p-3.5 shadow-[var(--surface-shadow)]">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-foreground">4 KPI Utama Area 3</h2>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        togglePresentationMode('standard');
                        setActiveTab('performa');
                      }}
                    >
                      Riwayat
                    </Button>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
                    {overview.kpis.map((kpi) => (
                      <KpiMetricTile
                        key={kpi.code}
                        kpi={kpi}
                        compact
                        editableRegionIds={capabilities.editableKpiRegionIds}
                        canEditAnyRegion={canWriteOperational}
                        onQuickEditRegion={(targetKpi, regionCode) =>
                          setQuickKpiState({
                            kpi: targetKpi,
                            regionCode:
                              regionCode ?? targetKpi.regions[0]?.regionCode ?? 'JABAR_JUARA',
                          })
                        }
                      />
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-3.5 shadow-[var(--surface-shadow)]">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <ShieldAlert className="h-4 w-4 text-destructive" aria-hidden="true" />
                      <span>Priority Alerts ({overview.alerts.length})</span>
                    </h2>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleJumpToMatrix({ statusFilter: 'outstanding' })}
                    >
                      Semua
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {overview.alerts.slice(0, 4).map((alert) => {
                      const prog = allProgramsMap.get(alert.programId);
                      return (
                        <button
                          key={alert.programId}
                          type="button"
                          onClick={() => setDetailProgramId(alert.programId)}
                          className="block w-full rounded-lg border border-border bg-elevated/55 p-2.5 text-left transition-colors hover:bg-muted/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant={alert.outstandingCount >= 3 ? 'destructive' : 'gold'}>
                              {alert.outstandingCount} Terbuka
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              {prog?.deadlineLabel ?? alert.portfolioName}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs font-semibold text-foreground">
                            {alert.title}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* RIGHT: Deadline Radar, Executive Scorecard & Quick Tools */}
              <div className="space-y-3.5 xl:col-span-3">
                <div className="rounded-xl border border-[#1B3E5D]/25 bg-card p-3.5 shadow-[var(--surface-shadow)]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Executive Scorecard
                      </p>
                      <p className="text-xl font-bold tracking-tight text-foreground tabular-nums">
                        {overview.scorecard.executionRatePct.toFixed(1)}%
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        togglePresentationMode('standard');
                        setActiveTab('tools');
                      }}
                    >
                      Tools &amp; Preset
                    </Button>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {overview.scorecard.checkedCount}/{overview.scorecard.totalChecklist} cakupan
                    tuntas · {overview.scorecard.outstandingCount} perlu tindak lanjut
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card p-3.5 shadow-[var(--surface-shadow)]">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Deadline Radar ({overview.radar.todayIso})</span>
                    </h2>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        togglePresentationMode('standard');
                        setActiveTab('agenda');
                      }}
                    >
                      Kalender
                    </Button>
                  </div>
                  <RadarTab
                    programs={overview.programs}
                    radarArchives={overview.radarArchives}
                    initialTodayIso={overview.radar.todayIso}
                    canManagePrograms={capabilities.canManagePrograms}
                    canWriteOperational={canWriteOperational}
                    isManagementOnly={capabilities.isManagementOnly}
                    onOpenProgram={(id) => setDetailProgramId(id)}
                    onCreateProgramOnDate={(iso) =>
                      setFormModalState({ open: true, program: null, defaultDeadlineDate: iso })
                    }
                    onSuccess={handleRefresh}
                    compactMode
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* STANDARD VIEW: Clean Daily Operational Workspace inside Shared AppShell */
        <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
          {presentationBar}
          {conflictAlertBanner}
          {showMorMeet ? (
            <MorMeetBanner allowPhoto={hasTeamBanner} onClose={() => setShowMorMeet(false)} />
          ) : null}

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as CommandCenterTabKey)}
            className="space-y-4"
          >
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
              <TabsTrigger value="kegiatan">Kegiatan ({overview.programs.length})</TabsTrigger>
              <TabsTrigger value="performa">Performa</TabsTrigger>
              <TabsTrigger value="agenda">Agenda</TabsTrigger>
              <TabsTrigger value="tools">Tools &amp; Pengaturan</TabsTrigger>
            </TabsList>

            <TabsContent value="ringkasan">
              <SummaryTab
                programs={overview.programs}
                scorecard={overview.scorecard}
                alerts={overview.alerts}
                kpis={overview.kpis}
                upcomingAgenda={upcomingAgenda}
                todayIso={overview.radar.todayIso}
                todayHolidayLabels={todayEntry?.holiday.labels ?? []}
                editableKpiRegionIds={capabilities.editableKpiRegionIds}
                canEditKpi={canWriteOperational}
                onJumpToMatrix={handleJumpToMatrix}
                onJumpToTab={setActiveTab}
                onOpenProgram={(id) => setDetailProgramId(id)}
                onQuickEditKpi={(kpi, regionCode) =>
                  setQuickKpiState({
                    kpi,
                    regionCode: regionCode ?? kpi.regions[0]?.regionCode ?? 'JABAR_JUARA',
                  })
                }
              />
            </TabsContent>

            <TabsContent value="kegiatan">
              <MatrixTab
                programs={overview.programs}
                archivedPrograms={overview.archivedPrograms}
                filter={matrixFilter}
                onFilterChange={setMatrixFilter}
                currentUserId={currentUserId}
                canManagePrograms={capabilities.canManagePrograms}
                isManagementOnly={capabilities.isManagementOnly}
                editableScopesByProgram={capabilities.editableScopesByProgram}
                onOpenProgram={(prog) => setDetailProgramId(prog.id)}
                onCreateProgram={() =>
                  setFormModalState({ open: true, program: null, defaultDeadlineDate: null })
                }
                onSuccess={handleRefresh}
                onConflict={(msg) => setConflictBanner(msg)}
              />
            </TabsContent>

            <TabsContent value="performa">
              <PerformanceTab
                kpis={overview.kpis}
                scorecard={overview.scorecard}
                snapshots={overview.snapshots}
                todayIso={overview.radar.todayIso}
                editableKpiRegionIds={capabilities.editableKpiRegionIds}
                canEditTargets={capabilities.canEditTargets}
                isManagementOnly={capabilities.isManagementOnly}
                canWriteOperational={canWriteOperational}
                onQuickEditKpi={(kpi, regionCode) =>
                  setQuickKpiState({
                    kpi,
                    regionCode: regionCode ?? kpi.regions[0]?.regionCode ?? 'JABAR_JUARA',
                  })
                }
                onSuccess={handleRefresh}
                onConflict={(msg) => setConflictBanner(msg)}
              />
            </TabsContent>

            <TabsContent value="agenda">
              <RadarTab
                programs={overview.programs}
                radarArchives={overview.radarArchives}
                initialTodayIso={overview.radar.todayIso}
                canManagePrograms={capabilities.canManagePrograms}
                canWriteOperational={canWriteOperational}
                isManagementOnly={capabilities.isManagementOnly}
                onOpenProgram={(id) => setDetailProgramId(id)}
                onCreateProgramOnDate={(iso) =>
                  setFormModalState({ open: true, program: null, defaultDeadlineDate: iso })
                }
                onSuccess={handleRefresh}
              />
            </TabsContent>

            <TabsContent value="tools">
              <ToolsSettingsTab
                accessLevel={capabilities.accessLevel}
                canManagePrograms={capabilities.canManagePrograms}
                isManagementOnly={capabilities.isManagementOnly}
                viewerName={capabilities.viewerName}
                viewerCode={capabilities.viewerCode}
                workspacePreferences={overview.workspacePreferences}
                adminDirectory={overview.adminDirectory}
                matrixFilter={matrixFilter}
                presentationMode={presentationMode}
                showMorMeet={showMorMeet}
                privacyVeil={privacyVeil}
                watermarkEnabled={watermarkEnabled}
                watermarkOpacity={watermarkOpacity}
                onPresentationModeChange={togglePresentationMode}
                onToggleMorMeet={setShowMorMeet}
                onTogglePrivacyVeil={setPrivacyVeil}
                onToggleWatermark={setWatermarkEnabled}
                onWatermarkOpacityChange={setWatermarkOpacity}
                onApplyWorkspacePreset={handleApplyPreset}
                onRefreshData={handleRefresh}
              />
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* Shared Program Detail Sheet, Program Create/Edit Dialog, Quick KPI Edit Dialog & Guidebook Drawer */}
      <ProgramDetailSheet
        key={activeDetailProgram?.id ?? 'none'}
        program={activeDetailProgram}
        open={Boolean(activeDetailProgram)}
        onOpenChange={(open) => {
          if (!open) setDetailProgramId(null);
        }}
        currentUserId={currentUserId}
        canManagePrograms={capabilities.canManagePrograms}
        isManagementOnly={capabilities.isManagementOnly}
        editableScopes={
          activeDetailProgram
            ? (capabilities.editableScopesByProgram[activeDetailProgram.id] ?? [])
            : []
        }
        evidenceReferences={overview.evidenceReferences}
        onEditProgram={(prog) =>
          setFormModalState({ open: true, program: prog, defaultDeadlineDate: null })
        }
        onSuccess={handleRefresh}
        onConflict={(msg) => setConflictBanner(msg)}
      />

      <ProgramFormDialog
        key={`${formModalState.program?.id ?? 'new'}-${formModalState.defaultDeadlineDate ?? 'none'}-${formModalState.open}`}
        open={formModalState.open}
        onOpenChange={(open) => setFormModalState((prev) => ({ ...prev, open }))}
        initialProgram={formModalState.program}
        defaultDeadlineDate={formModalState.defaultDeadlineDate}
        onSuccess={handleRefresh}
        onConflict={(msg) => setConflictBanner(msg)}
      />

      <QuickEditKpiDialog
        key={`${quickKpiState?.kpi?.code ?? 'none'}-${quickKpiState?.regionCode ?? 'none'}`}
        state={quickKpiState}
        editableRegionIds={capabilities.editableKpiRegionIds}
        onClose={() => setQuickKpiState(null)}
        onSuccess={handleRefresh}
        onConflict={(msg) => setConflictBanner(msg)}
      />

      <Sheet open={guidebookSheetOpen} onOpenChange={setGuidebookSheetOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto p-5 sm:max-w-lg">
          <SheetHeader className="border-b border-border pb-3 pr-8">
            <SheetTitle>User Guidebook Command Center Area 3</SheetTitle>
            <SheetDescription>
              Panduan ringkas operasional matriks, status wilayah, 4 KPI utama, dan agenda WIB.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            <CommandCenterGuidebookPanel />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
