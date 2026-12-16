'use client';

import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  FolderKanban,
  GripVertical,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { Fragment, useMemo, useState, useTransition } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { archiveCcProgramAction, reorderCcProgramsAction } from '@/features/command-center/actions';
import { computeProgramProgress } from '@/features/command-center/calculations';
import {
  CC_SCOPE_META,
  CcStatusPill,
  PORTFOLIO_BADGE_CLASSES,
  ProgressBarMini,
  QuickStatusPopover,
} from '@/features/command-center/components/cc-shared';
import type { MatrixStatusFilter } from '@/features/command-center/components/summary-tab';
import {
  CC_MATRIX_SCOPE_ORDER,
  CC_PORTFOLIO_CODES,
  CC_PORTFOLIO_LABELS,
  CC_STATUS_CODES,
  CC_STATUS_LABELS,
  CC_STATUS_RANK,
  type CcPortfolioCode,
  type CcProgramRecord,
} from '@/features/command-center/contracts';
import type { CcScopeCode } from '@/lib/auth/rbac';
import { formatJakartaDateOnly } from '@/lib/time/jakarta';
import { cn } from '@/lib/utils';

export type MatrixSortField = 'priority' | 'progress_desc' | 'progress_asc' | 'title';

export interface MatrixFilterState {
  view: 'active' | 'archived';
  search: string;
  portfolio: 'all' | CcPortfolioCode;
  scope: 'all' | CcScopeCode;
  status: MatrixStatusFilter;
  sortBy: MatrixSortField;
  groupByPortfolio: boolean;
  showDeadlineCol: boolean;
}

interface MatrixTabProps {
  programs: readonly CcProgramRecord[];
  archivedPrograms: readonly CcProgramRecord[];
  filter: MatrixFilterState;
  onFilterChange: (next: MatrixFilterState) => void;
  currentUserId: string;
  canManagePrograms: boolean;
  isManagementOnly: boolean;
  editableScopesByProgram: Readonly<Record<string, CcScopeCode[]>>;
  onOpenProgram: (program: CcProgramRecord) => void;
  onCreateProgram: () => void;
  onSuccess: () => void;
  onConflict: (message: string) => void;
  compactMode?: boolean;
  hideDeadlineCol?: boolean;
  cockpitCompact?: boolean;
}

export function MatrixTab({
  programs,
  archivedPrograms,
  filter,
  onFilterChange,
  currentUserId,
  canManagePrograms,
  isManagementOnly,
  editableScopesByProgram,
  onOpenProgram,
  onCreateProgram,
  onSuccess,
  onConflict,
  compactMode = false,
  hideDeadlineCol = false,
  cockpitCompact = false,
}: MatrixTabProps) {
  const showDeadline = filter.showDeadlineCol && !hideDeadlineCol;
  const { pushToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [collapsedPortfolios, setCollapsedPortfolios] = useState<Record<string, boolean>>({});
  const [reorderMode, setReorderMode] = useState(false);
  const [draftOrderIds, setDraftOrderIds] = useState<string[]>(() => programs.map((p) => p.id));
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const isArchivedView = filter.view === 'archived';
  const baseList = isArchivedView ? archivedPrograms : programs;

  const filteredPrograms = useMemo(() => {
    const q = filter.search.trim().toLowerCase();
    const list = baseList.filter((prog) => {
      if (filter.portfolio !== 'all' && prog.portfolioCode !== filter.portfolio) {
        return false;
      }
      if (filter.status !== 'all') {
        const scopesToCheck = filter.scope === 'all' ? CC_MATRIX_SCOPE_ORDER : [filter.scope];
        if (filter.status === 'outstanding') {
          const hasOutstanding = scopesToCheck.some((sc) => {
            const st = prog.scopes[sc].status;
            return st === 'open' || st === 'pending' || st === 'revision';
          });
          if (!hasOutstanding) return false;
        } else {
          const hasExactStatus = scopesToCheck.some(
            (sc) => prog.scopes[sc].status === filter.status,
          );
          if (!hasExactStatus) return false;
        }
      }
      if (q) {
        const haystack = [
          prog.title,
          prog.picName,
          prog.deadlineLabel,
          prog.notes,
          prog.nextAction,
          prog.portfolioName,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (reorderMode) {
      const rankMap = new Map(draftOrderIds.map((id, idx) => [id, idx]));
      return [...list].sort(
        (a, b) => (rankMap.get(a.id) ?? a.priorityRank) - (rankMap.get(b.id) ?? b.priorityRank),
      );
    }

    return [...list].sort((a, b) => {
      if (filter.sortBy === 'priority') {
        return a.priorityRank - b.priorityRank;
      }
      if (filter.sortBy === 'title') {
        return a.title.localeCompare(b.title, 'id');
      }
      const pa = computeProgramProgress(a, filter.scope).progressPercent ?? -1;
      const pb = computeProgramProgress(b, filter.scope).progressPercent ?? -1;
      if (filter.sortBy === 'progress_desc') return pb - pa;
      if (filter.sortBy === 'progress_asc') return pa - pb;
      return a.priorityRank - b.priorityRank;
    });
  }, [baseList, filter, reorderMode, draftOrderIds]);

  const groupedSections = useMemo(() => {
    if (!filter.groupByPortfolio || reorderMode) {
      return [{ code: 'all' as const, label: 'Semua Kegiatan', items: filteredPrograms }];
    }
    const groups: Array<{
      code: CcPortfolioCode;
      label: string;
      items: CcProgramRecord[];
    }> = [];
    for (const code of CC_PORTFOLIO_CODES) {
      const items = filteredPrograms.filter((p) => p.portfolioCode === code);
      if (items.length > 0) {
        groups.push({ code, label: CC_PORTFOLIO_LABELS[code], items });
      }
    }
    return groups;
  }, [filteredPrograms, filter.groupByPortfolio, reorderMode]);

  const visibleScopes = filter.scope === 'all' ? CC_MATRIX_SCOPE_ORDER : ([filter.scope] as const);

  function moveDraftOrder(programId: string, delta: -1 | 1) {
    setDraftOrderIds((prev) => {
      const index = prev.indexOf(programId);
      const targetIndex = index + delta;
      if (index === -1 || targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved!);
      return copy;
    });
  }

  function dropOnProgram(targetId: string) {
    if (!draggedId || draggedId === targetId) return;
    setDraftOrderIds((prev) => {
      const fromIndex = prev.indexOf(draggedId);
      const toIndex = prev.indexOf(targetId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved!);
      return copy;
    });
    setDraggedId(null);
  }

  function handleSaveOrder() {
    if (!canManagePrograms || draftOrderIds.length === 0) return;
    startTransition(async () => {
      const res = await reorderCcProgramsAction(draftOrderIds);
      if (!res.ok) {
        pushToast({ title: 'Urutan gagal disimpan', description: res.error, tone: 'error' });
        return;
      }
      pushToast({ title: 'Urutan prioritas program disimpan', tone: 'success' });
      setReorderMode(false);
      onSuccess();
    });
  }

  function handleRestoreProgram(program: CcProgramRecord) {
    startTransition(async () => {
      const res = await archiveCcProgramAction({
        programId: program.id,
        archive: false,
        expectedVersion: program.version,
      });
      if (!res.ok) {
        if (res.conflict) onConflict(res.error ?? 'Konflik versi.');
        pushToast({ title: 'Pemulihan gagal', description: res.error, tone: 'error' });
        return;
      }
      pushToast({
        title: 'Program dipulihkan ke matriks aktif',
        description: program.title,
        tone: 'success',
      });
      onSuccess();
    });
  }

  function resetFilters() {
    onFilterChange({
      ...filter,
      search: '',
      portfolio: 'all',
      scope: 'all',
      status: 'all',
      sortBy: 'priority',
    });
  }

  return (
    <div className="space-y-4">
      {/* Top View & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex rounded-lg border border-border bg-muted/60 p-1">
          <button
            type="button"
            onClick={() => onFilterChange({ ...filter, view: 'active' })}
            className={cn(
              'min-h-9 rounded-md px-3 text-xs font-semibold transition-colors',
              !isArchivedView
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Matriks Aktif ({programs.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setReorderMode(false);
              onFilterChange({ ...filter, view: 'archived' });
            }}
            className={cn(
              'min-h-9 rounded-md px-3 text-xs font-semibold transition-colors',
              isArchivedView
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Arsip Program ({archivedPrograms.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManagePrograms && !isArchivedView ? (
            reorderMode ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDraftOrderIds(programs.map((p) => p.id));
                    setReorderMode(false);
                  }}
                >
                  Batal Urut
                </Button>
                <Button type="button" size="sm" onClick={handleSaveOrder} disabled={isPending}>
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isPending ? 'Menyimpan...' : 'Simpan Urutan Prioritas'}</span>
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDraftOrderIds(programs.map((p) => p.id));
                  setReorderMode(true);
                }}
                disabled={programs.length < 2}
              >
                <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Urutkan Prioritas</span>
              </Button>
            )
          ) : null}

          {canManagePrograms ? (
            <Button type="button" size="sm" onClick={onCreateProgram}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Kegiatan</span>
            </Button>
          ) : null}
        </div>
      </div>

      {!compactMode ? (
        <FilterBar className="space-y-2.5">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative sm:col-span-2">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                aria-label="Cari kegiatan Command Center"
                value={filter.search}
                onChange={(e) => onFilterChange({ ...filter, search: e.target.value })}
                placeholder="Cari kegiatan, PIC, catatan, next action..."
                className="pl-9"
              />
            </div>

            <Select
              aria-label="Filter Portfolio"
              value={filter.portfolio}
              onChange={(e) =>
                onFilterChange({ ...filter, portfolio: e.target.value as 'all' | CcPortfolioCode })
              }
            >
              <option value="all">Semua Portfolio</option>
              {CC_PORTFOLIO_CODES.map((code) => (
                <option key={code} value={code}>
                  {CC_PORTFOLIO_LABELS[code]}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter Wilayah dan Cakupan"
              value={filter.scope}
              onChange={(e) =>
                onFilterChange({ ...filter, scope: e.target.value as 'all' | CcScopeCode })
              }
            >
              <option value="all">Semua Cakupan</option>
              {CC_MATRIX_SCOPE_ORDER.map((sc) => (
                <option key={sc} value={sc}>
                  {CC_SCOPE_META[sc].label}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter Status Operasional"
              value={filter.status}
              onChange={(e) =>
                onFilterChange({ ...filter, status: e.target.value as MatrixStatusFilter })
              }
            >
              <option value="all">Semua Status</option>
              <option value="outstanding">Perlu Tindak Lanjut (Open/Menunggu/Revisi)</option>
              {CC_STATUS_CODES.map((st) => (
                <option key={st} value={st}>
                  {CC_STATUS_LABELS[st]}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Urutkan Matriks"
              value={filter.sortBy}
              onChange={(e) =>
                onFilterChange({ ...filter, sortBy: e.target.value as MatrixSortField })
              }
            >
              <option value="priority">Prioritas Matriks</option>
              <option value="progress_desc">Progres Tertinggi</option>
              <option value="progress_asc">Progres Terendah</option>
              <option value="title">Nama A–Z</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={filter.groupByPortfolio ? 'secondary' : 'outline'}
              size="sm"
              onClick={() =>
                onFilterChange({ ...filter, groupByPortfolio: !filter.groupByPortfolio })
              }
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{filter.groupByPortfolio ? 'Grup Portfolio: On' : 'Grup: Flat'}</span>
            </Button>
            {!hideDeadlineCol ? (
              <Button
                type="button"
                variant={filter.showDeadlineCol ? 'secondary' : 'outline'}
                size="sm"
                className="hidden md:inline-flex"
                onClick={() =>
                  onFilterChange({ ...filter, showDeadlineCol: !filter.showDeadlineCol })
                }
              >
                <span>{filter.showDeadlineCol ? 'Kolom Tenggat: On' : 'Tenggat: Tersembunyi'}</span>
              </Button>
            ) : null}
          </div>
        </FilterBar>
      ) : null}

      {/* Concise Status Legend for Non-Technical Clarity */}
      <div
        aria-label="Legenda status matriks"
        className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/80 bg-elevated/60 px-3 py-2 text-[11px]"
      >
        <span className="mr-1 font-semibold text-muted-foreground">Status:</span>
        {(['open', 'pending', 'revision', 'approved', 'legacy', 'na'] as const).map((st) => (
          <CcStatusPill key={st} status={st} compact />
        ))}
      </div>

      {reorderMode ? (
        <div className="rounded-lg border border-brand-gold/45 bg-accent/60 px-3.5 py-2.5 text-xs text-accent-foreground">
          <strong>Mode Pengurutan Prioritas:</strong> Seret baris pada desktop atau gunakan tombol
          panah Atas/Bawah (ramah sentuh &amp; keyboard), lalu klik{' '}
          <strong>Simpan Urutan Prioritas</strong>.
        </div>
      ) : null}

      {filteredPrograms.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={
            isArchivedView
              ? 'Belum ada program di arsip'
              : 'Tidak ada kegiatan yang cocok dengan filter'
          }
          description={
            isArchivedView
              ? 'Program yang diarsipkan dari Mission Control Matrix akan tampil di sini dan dapat dipulihkan.'
              : 'Ubah kata kunci pencarian atau reset filter wilayah/status untuk melihat seluruh matriks.'
          }
          action={
            !isArchivedView ? (
              <Button variant="outline" size="sm" onClick={resetFilters}>
                Reset Filter Matriks
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Mobile & Tablet Portrait Card List (< lg) — 1 col mobile, 2 cols portrait tablet */}
          <div className={cn('space-y-3', compactMode ? '' : 'lg:hidden')}>
            {groupedSections.map((group) => {
              const isCollapsed = Boolean(collapsedPortfolios[group.code]);
              return (
                <div key={group.code} className="space-y-2">
                  {filter.groupByPortfolio && group.code !== 'all' ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedPortfolios((prev) => ({
                          ...prev,
                          [group.code]: !isCollapsed,
                        }))
                      }
                      className="flex w-full items-center justify-between rounded-lg border border-border bg-elevated px-3 py-2 text-left text-xs font-semibold text-foreground"
                    >
                      <span>
                        {group.label} ({group.items.length})
                      </span>
                      {isCollapsed ? (
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  ) : null}

                  {!isCollapsed ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      {group.items.map((prog) => {
                        const editableScopes = editableScopesByProgram[prog.id] ?? [];
                        const draftIdx = draftOrderIds.indexOf(prog.id);
                        return (
                          <Card key={prog.id} className="space-y-3 p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={cn(
                                      'rounded border px-1.5 py-0.5 text-[10px] font-semibold',
                                      PORTFOLIO_BADGE_CLASSES[prog.portfolioCode],
                                    )}
                                  >
                                    {CC_PORTFOLIO_LABELS[prog.portfolioCode]}
                                  </span>
                                  <Badge variant="outline" className="text-[10px] tabular-nums">
                                    #{reorderMode ? draftIdx + 1 : prog.priorityRank}
                                  </Badge>
                                  {prog.isKpiProtected ? <Badge variant="gold">KPI</Badge> : null}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onOpenProgram(prog)}
                                  className="text-left text-sm font-semibold leading-5 text-foreground hover:text-primary"
                                >
                                  {prog.title}
                                </button>
                                <p className="text-[11px] text-muted-foreground">
                                  {prog.deadlineLabel}
                                  {prog.picName ? ` · PIC: ${prog.picName}` : ''}
                                </p>
                              </div>

                              {/* Concise Status Legend for Non-Technical Clarity */}
                              <div
                                aria-label="Legenda status matriks"
                                className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/80 bg-elevated/60 px-3 py-2 text-[11px]"
                              >
                                <span className="mr-1 font-semibold text-muted-foreground">
                                  Status:
                                </span>
                                {(
                                  [
                                    'open',
                                    'pending',
                                    'revision',
                                    'approved',
                                    'legacy',
                                    'na',
                                  ] as const
                                ).map((st) => (
                                  <CcStatusPill key={st} status={st} compact />
                                ))}
                              </div>

                              {reorderMode ? (
                                <div className="flex shrink-0 items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label={`Naikkan prioritas ${prog.title}`}
                                    disabled={draftIdx <= 0}
                                    onClick={() => moveDraftOrder(prog.id, -1)}
                                  >
                                    <ArrowUp className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label={`Turunkan prioritas ${prog.title}`}
                                    disabled={draftIdx === draftOrderIds.length - 1}
                                    onClick={() => moveDraftOrder(prog.id, 1)}
                                  >
                                    <ArrowDown className="h-4 w-4" />
                                  </Button>
                                </div>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {visibleScopes.map((sc) => (
                                <QuickStatusPopover
                                  key={sc}
                                  programId={prog.id}
                                  programTitle={prog.title}
                                  scopeRow={prog.scopes[sc]}
                                  canEdit={!isManagementOnly && editableScopes.includes(sc)}
                                  currentUserId={currentUserId}
                                  isArchived={Boolean(prog.archivedAt)}
                                  onConflict={onConflict}
                                  onSuccess={onSuccess}
                                  showScopePrefix
                                />
                              ))}
                            </div>

                            <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-2.5">
                              <ProgressBarMini program={prog} scopeFilter={filter.scope} />
                              {isArchivedView && canManagePrograms ? (
                                <Button
                                  type="button"
                                  variant="gold"
                                  size="sm"
                                  onClick={() => handleRestoreProgram(prog)}
                                  disabled={isPending}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Pulihkan</span>
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => onOpenProgram(prog)}
                                >
                                  Detail
                                </Button>
                              )}
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Desktop & iPad Landscape Matrix Table (lg+) */}
          {!compactMode ? (
            <div className="hidden overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--surface-shadow)] lg:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-elevated/85">
                    {reorderMode ? (
                      <th
                        className={cn(
                          'w-20 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground',
                          cockpitCompact ? 'px-1.5' : 'px-2',
                        )}
                      >
                        Urutan
                      </th>
                    ) : (
                      <th
                        className={cn(
                          'py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground',
                          cockpitCompact ? 'w-7 px-1.5' : 'w-10 px-2',
                        )}
                      >
                        #
                      </th>
                    )}
                    <th
                      className={cn(
                        'py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground',
                        cockpitCompact ? 'min-w-[120px] px-1.5' : 'min-w-[150px] px-2.5',
                      )}
                    >
                      Kegiatan &amp; PIC
                    </th>
                    {showDeadline ? (
                      <th className="hidden w-28 px-2 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground xl:table-cell">
                        Tenggat &amp; Ritme
                      </th>
                    ) : null}
                    {visibleScopes.map((sc) => (
                      <th
                        key={sc}
                        className={cn(
                          'py-2.5 text-center font-bold uppercase tracking-wider',
                          cockpitCompact ? 'px-1 text-[10px]' : 'px-1.5 text-[11px]',
                          CC_SCOPE_META[sc].headerClass,
                        )}
                      >
                        {CC_SCOPE_META[sc].shortLabel}
                      </th>
                    ))}
                    <th
                      className={cn(
                        'py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground',
                        cockpitCompact ? 'w-16 px-1.5' : 'w-28 px-2',
                      )}
                    >
                      Progres
                    </th>
                    {!cockpitCompact || isArchivedView ? (
                      <th className="w-16 px-2.5 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Aksi
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {groupedSections.map((group) => {
                    const isCollapsed = Boolean(collapsedPortfolios[group.code]);
                    const colSpan =
                      (cockpitCompact && !isArchivedView ? 3 : 4) +
                      (showDeadline ? 1 : 0) +
                      visibleScopes.length;
                    return (
                      <Fragment key={group.code}>
                        {filter.groupByPortfolio && group.code !== 'all' ? (
                          <tr className="bg-muted/45">
                            <td colSpan={colSpan} className="px-3 py-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setCollapsedPortfolios((prev) => ({
                                    ...prev,
                                    [group.code]: !isCollapsed,
                                  }))
                                }
                                className="flex w-full items-center justify-between text-left text-xs font-bold tracking-tight text-foreground"
                              >
                                <span className="flex items-center gap-2">
                                  {isCollapsed ? (
                                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                                  )}
                                  <span>{group.label}</span>
                                  <Badge variant="outline" className="text-[10px]">
                                    {group.items.length} program
                                  </Badge>
                                </span>
                              </button>
                            </td>
                          </tr>
                        ) : null}

                        {!isCollapsed
                          ? group.items.map((prog) => {
                              const editableScopes = editableScopesByProgram[prog.id] ?? [];
                              const draftIdx = draftOrderIds.indexOf(prog.id);
                              return (
                                <tr
                                  key={prog.id}
                                  draggable={reorderMode}
                                  onDragStart={() => setDraggedId(prog.id)}
                                  onDragOver={(e) => {
                                    if (reorderMode) e.preventDefault();
                                  }}
                                  onDrop={() => {
                                    if (reorderMode) dropOnProgram(prog.id);
                                  }}
                                  className={cn(
                                    'transition-colors hover:bg-muted/40',
                                    reorderMode && draggedId === prog.id && 'opacity-50',
                                  )}
                                >
                                  <td
                                    className={cn(
                                      'align-middle font-semibold text-muted-foreground tabular-nums',
                                      cockpitCompact ? 'px-1.5 py-2 text-[11px]' : 'px-3 py-2.5',
                                    )}
                                  >
                                    {reorderMode ? (
                                      <div className="flex items-center gap-1">
                                        <GripVertical
                                          className="h-4 w-4 cursor-grab text-muted-foreground"
                                          aria-hidden="true"
                                        />
                                        <button
                                          type="button"
                                          aria-label={`Naikkan ${prog.title}`}
                                          disabled={draftIdx <= 0}
                                          onClick={() => moveDraftOrder(prog.id, -1)}
                                          className="rounded p-1 hover:bg-muted disabled:opacity-35"
                                        >
                                          <ArrowUp className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          aria-label={`Turunkan ${prog.title}`}
                                          disabled={draftIdx === draftOrderIds.length - 1}
                                          onClick={() => moveDraftOrder(prog.id, 1)}
                                          className="rounded p-1 hover:bg-muted disabled:opacity-35"
                                        >
                                          <ArrowDown className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      `#${prog.priorityRank}`
                                    )}
                                  </td>
                                  <td
                                    className={cn(
                                      'align-middle',
                                      cockpitCompact ? 'px-1.5 py-2' : 'px-3 py-2.5',
                                    )}
                                  >
                                    <div className="space-y-0.5">
                                      <div className="flex flex-wrap items-center gap-1">
                                        {!filter.groupByPortfolio ? (
                                          <span
                                            className={cn(
                                              'rounded border px-1.5 py-0.5 text-[10px] font-semibold',
                                              PORTFOLIO_BADGE_CLASSES[prog.portfolioCode],
                                            )}
                                          >
                                            {CC_PORTFOLIO_LABELS[prog.portfolioCode]}
                                          </span>
                                        ) : null}
                                        {prog.isKpiProtected ? (
                                          <Badge variant="gold" className="text-[10px]">
                                            KPI
                                          </Badge>
                                        ) : null}
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => onOpenProgram(prog)}
                                        className={cn(
                                          'text-left font-semibold leading-snug text-foreground hover:text-primary',
                                          cockpitCompact ? 'text-[11px]' : 'text-xs leading-5',
                                        )}
                                      >
                                        {prog.title}
                                      </button>
                                      {prog.picName || prog.nextAction ? (
                                        <p className="line-clamp-1 text-[10px] text-muted-foreground">
                                          {prog.picName ? `PIC: ${prog.picName}` : ''}
                                          {prog.picName && prog.nextAction ? ' · ' : ''}
                                          {prog.nextAction}
                                        </p>
                                      ) : null}
                                    </div>
                                  </td>
                                  {showDeadline ? (
                                    <td className="hidden px-2 py-2 align-middle text-[11px] text-muted-foreground xl:table-cell">
                                      <p className="font-medium text-foreground">
                                        {prog.deadlineLabel}
                                      </p>
                                      {prog.deadlineDate ? (
                                        <p className="tabular-nums">{prog.deadlineDate}</p>
                                      ) : null}
                                      {prog.rhythmLabel ? <p>{prog.rhythmLabel}</p> : null}
                                    </td>
                                  ) : null}
                                  {visibleScopes.map((sc) => (
                                    <td
                                      key={sc}
                                      className={cn(
                                        'text-center align-middle',
                                        cockpitCompact ? 'px-0.5 py-1.5' : 'px-1.5 py-2',
                                      )}
                                      data-status-rank={CC_STATUS_RANK[prog.scopes[sc].status]}
                                    >
                                      <QuickStatusPopover
                                        programId={prog.id}
                                        programTitle={prog.title}
                                        scopeRow={prog.scopes[sc]}
                                        canEdit={!isManagementOnly && editableScopes.includes(sc)}
                                        currentUserId={currentUserId}
                                        isArchived={Boolean(prog.archivedAt)}
                                        onConflict={onConflict}
                                        onSuccess={onSuccess}
                                        compactPill={cockpitCompact}
                                      />
                                    </td>
                                  ))}
                                  <td
                                    className={cn(
                                      'align-middle',
                                      cockpitCompact ? 'px-1.5 py-1.5' : 'px-2 py-2',
                                    )}
                                  >
                                    <ProgressBarMini program={prog} scopeFilter={filter.scope} />
                                  </td>
                                  {!cockpitCompact || isArchivedView ? (
                                    <td className="px-2 py-2 text-right align-middle">
                                      {isArchivedView && canManagePrograms ? (
                                        <Button
                                          type="button"
                                          variant="gold"
                                          size="sm"
                                          onClick={() => handleRestoreProgram(prog)}
                                          disabled={isPending}
                                        >
                                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                          <span>Pulihkan</span>
                                        </Button>
                                      ) : (
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => onOpenProgram(prog)}
                                        >
                                          Detail
                                        </Button>
                                      )}
                                    </td>
                                  ) : null}
                                </tr>
                              );
                            })
                          : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          {isArchivedView ? (
            <p className="text-[11px] text-muted-foreground">
              Menampilkan arsip per tanggal diarsipkan dalam zona waktu Asia/Jakarta (
              {formatJakartaDateOnly(new Date())}).
              <Archive className="ml-1 inline h-3 w-3" aria-hidden="true" />
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
