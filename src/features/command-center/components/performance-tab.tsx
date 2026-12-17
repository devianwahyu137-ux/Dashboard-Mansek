'use client';

import { Camera, Download, PencilLine, Target, Trash2, TrendingUp } from 'lucide-react';
import { useMemo, useState, useTransition } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import {
  captureCcKpiSnapshotAction,
  deleteCcKpiSnapshotAction,
  updateCcKpiObservationAction,
  updateCcKpiTargetAction,
} from '@/features/command-center/actions';
import type {
  ComputedKpiCard,
  ExecutiveScorecardSummary,
} from '@/features/command-center/calculations';
import { CC_SCOPE_META, KpiMetricTile } from '@/features/command-center/components/cc-shared';
import type { CcRegionCode } from '@/features/command-center/contracts';
import type { CommandCenterSnapshotRow } from '@/features/command-center/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';
import { cn } from '@/lib/utils';

interface QuickKpiDialogState {
  kpi: ComputedKpiCard | null;
  regionCode: CcRegionCode;
}

export function QuickEditKpiDialog({
  state,
  editableRegionIds,
  onClose,
  onSuccess,
  onConflict,
}: {
  state: QuickKpiDialogState | null;
  editableRegionIds: readonly string[];
  onClose: () => void;
  onSuccess: () => void;
  onConflict: (message: string) => void;
}) {
  const { pushToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const kpi = state?.kpi ?? null;
  const initialPreferredRegion = useMemo(() => {
    if (!kpi) return null;
    return (
      kpi.regions.find(
        (r) => r.regionCode === state?.regionCode && editableRegionIds.includes(r.regionId),
      ) ??
      kpi.regions.find((r) => editableRegionIds.includes(r.regionId)) ??
      kpi.regions[0] ??
      null
    );
  }, [kpi, state?.regionCode, editableRegionIds]);

  const [selectedRegion, setSelectedRegion] = useState<CcRegionCode>(
    () => initialPreferredRegion?.regionCode ?? 'JABAR_JUARA',
  );
  const [actualValue, setActualValue] = useState(() =>
    initialPreferredRegion ? String(initialPreferredRegion.actualValue) : '',
  );
  const [sourceKind, setSourceKind] = useState<'manual' | 'ho_verified' | 'seed'>(() =>
    initialPreferredRegion?.sourceKind === 'ho_verified' ? 'ho_verified' : 'manual',
  );
  const [sourceNote, setSourceNote] = useState(() => initialPreferredRegion?.sourceNote ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeRegionRow = useMemo(
    () => kpi?.regions.find((r) => r.regionCode === selectedRegion) ?? kpi?.regions[0] ?? null,
    [kpi, selectedRegion],
  );

  function handleRegionSwitch(nextCode: CcRegionCode) {
    setSelectedRegion(nextCode);
    const nextRow = kpi?.regions.find((r) => r.regionCode === nextCode);
    if (nextRow) {
      setActualValue(String(nextRow.actualValue));
      setSourceKind(nextRow.sourceKind === 'seed' ? 'manual' : nextRow.sourceKind);
      setSourceNote(nextRow.sourceNote);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!kpi || !activeRegionRow) return;
    setErrorMsg(null);
    startTransition(async () => {
      const res = await updateCcKpiObservationAction({
        kpiCode: kpi.code,
        regionCode: activeRegionRow.regionCode,
        actualValue: Number(actualValue),
        sourceKind,
        sourceNote,
        expectedVersion: activeRegionRow.observationVersion,
      });

      if (!res.ok) {
        setErrorMsg(res.error ?? 'Gagal menyimpan KPI.');
        if (res.conflict) onConflict(res.error ?? 'Konflik versi KPI.');
        return;
      }

      pushToast({
        title: `KPI ${kpi.name} diperbarui`,
        description: `${activeRegionRow.regionName}: ${actualValue}`,
        tone: 'success',
      });
      onClose();
      onSuccess();
    });
  }

  const canEditSelected = Boolean(
    activeRegionRow && editableRegionIds.includes(activeRegionRow.regionId),
  );

  return (
    <Dialog open={Boolean(state?.kpi)} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Quick Edit KPI — {kpi?.name}</DialogTitle>
          <DialogDescription>
            Perubahan angka aktual otomatis memperbarui peringkat wilayah dan agregat Area 3.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errorMsg ? (
            <div className="rounded-lg border border-destructive/35 bg-destructive-surface px-3 py-2 text-xs text-destructive">
              {errorMsg}
            </div>
          ) : null}

          <div>
            <Label htmlFor="kpi-edit-region">Wilayah</Label>
            <Select
              id="kpi-edit-region"
              value={selectedRegion}
              onChange={(e) => handleRegionSwitch(e.target.value as CcRegionCode)}
              className="mt-1"
            >
              {(kpi?.regions ?? []).map((reg) => {
                const allowed = editableRegionIds.includes(reg.regionId);
                return (
                  <option key={reg.regionCode} value={reg.regionCode} disabled={!allowed}>
                    {reg.regionName}{' '}
                    {allowed ? `(v${reg.observationVersion})` : '(Di luar izin PIC)'}
                  </option>
                );
              })}
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="kpi-edit-val">
                Nilai Aktual ({kpi?.unit === 'percent' ? '%' : 'Jumlah'})
              </Label>
              <Input
                id="kpi-edit-val"
                type="number"
                step="0.01"
                min="0"
                required
                value={actualValue}
                onChange={(e) => setActualValue(e.target.value)}
                disabled={!canEditSelected}
                className="mt-1 tabular-nums"
              />
            </div>
            <div>
              <Label htmlFor="kpi-edit-source">Sumber Angka</Label>
              <Select
                id="kpi-edit-source"
                value={sourceKind}
                onChange={(e) => setSourceKind(e.target.value as 'manual' | 'ho_verified' | 'seed')}
                disabled={!canEditSelected}
                className="mt-1"
              >
                <option value="manual">Pembaruan Manual Wilayah</option>
                <option value="ho_verified">Terverifikasi HO</option>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="kpi-edit-note">Catatan Sumber Data</Label>
            <Input
              id="kpi-edit-note"
              value={sourceNote}
              onChange={(e) => setSourceNote(e.target.value)}
              placeholder="Contoh: Rekonsiliasi harian cabang per WIB"
              disabled={!canEditSelected}
              className="mt-1"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={!canEditSelected || isPending}>
              {isPending ? 'Menyimpan...' : 'Simpan Nilai KPI'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface PerformanceTabProps {
  kpis: readonly ComputedKpiCard[];
  scorecard: ExecutiveScorecardSummary;
  snapshots: readonly CommandCenterSnapshotRow[];
  todayIso: string;
  editableKpiRegionIds: readonly string[];
  canEditTargets: boolean;
  isManagementOnly: boolean;
  canWriteOperational: boolean;
  onQuickEditKpi: (kpi: ComputedKpiCard, regionCode?: CcRegionCode) => void;
  onSuccess: () => void;
  onConflict: (message: string) => void;
}

const FIXED_REGION_COLUMNS: readonly CcRegionCode[] = [
  'JABAR_JUARA',
  'JATENG_DIY',
  'KALIMANTAN',
];

export function PerformanceTab({
  kpis,
  scorecard,
  snapshots,
  todayIso,
  editableKpiRegionIds,
  canEditTargets,
  isManagementOnly,
  canWriteOperational,
  onQuickEditKpi,
  onSuccess,
  onConflict,
}: PerformanceTabProps) {
  const { pushToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [targetDialogOpen, setTargetDialogOpen] = useState(false);
  const [targetRegion, setTargetRegion] = useState<CcRegionCode>('JABAR_JUARA');
  const [targetValueInput, setTargetValueInput] = useState('25');

  const currentMonth = todayIso.slice(0, 7);
  const [snapMonth, setSnapMonth] = useState(currentMonth);
  const [snapMode, setSnapMode] = useState<'manual' | 'ho_sync'>('manual');
  const [snapNote, setSnapNote] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');
  const [deleteSnapId, setDeleteSnapId] = useState<string | null>(null);

  const marginKpi = kpis.find((k) => k.code === 'pre_eligible_margin') ?? null;

  function openTargetEditor(regionCode: CcRegionCode) {
    if (!marginKpi) return;
    const row = marginKpi.regions.find((r) => r.regionCode === regionCode);
    setTargetRegion(regionCode);
    setTargetValueInput(String(row?.targetValue ?? 20));
    setTargetDialogOpen(true);
  }

  function handleSaveTarget(e: React.FormEvent) {
    e.preventDefault();
    if (!marginKpi) return;
    const row = marginKpi.regions.find((r) => r.regionCode === targetRegion);
    if (!row) return;
    startTransition(async () => {
      const res = await updateCcKpiTargetAction({
        kpiCode: 'pre_eligible_margin',
        regionCode: targetRegion,
        targetValue: Number(targetValueInput),
        expectedVersion: row.targetVersion ?? 1,
      });
      if (!res.ok) {
        if (res.conflict) onConflict(res.error ?? 'Konflik versi target KPI.');
        pushToast({ title: 'Target gagal disimpan', description: res.error, tone: 'error' });
        return;
      }
      pushToast({
        title: 'Target Pre Eligible Margin diperbarui',
        description: `${row.regionName}: ${targetValueInput}`,
        tone: 'success',
      });
      setTargetDialogOpen(false);
      onSuccess();
    });
  }

  function handleCaptureSnapshot(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await captureCcKpiSnapshotAction({
        periodMonth: snapMonth,
        captureMode: snapMode,
        note: snapNote,
      });
      if (!res.ok) {
        pushToast({ title: 'Snapshot KPI gagal dicatat', description: res.error, tone: 'error' });
        return;
      }
      pushToast({
        title: `Rekap KPI bulan ${snapMonth} disimpan`,
        tone: 'success',
      });
      setSnapNote('');
      onSuccess();
    });
  }

  function handleConfirmDeleteSnapshot() {
    if (!deleteSnapId) return;
    const id = deleteSnapId;
    startTransition(async () => {
      const res = await deleteCcKpiSnapshotAction(id);
      setDeleteSnapId(null);
      if (!res.ok) {
        pushToast({ title: 'Hapus snapshot gagal', description: res.error, tone: 'error' });
        return;
      }
      pushToast({ title: 'Snapshot KPI dihapus', tone: 'success' });
      onSuccess();
    });
  }

  const availableMonths = useMemo(() => {
    const set = new Set(snapshots.map((s) => s.periodMonth));
    return [...set].sort().reverse();
  }, [snapshots]);

  const filteredSnapshots = useMemo(
    () =>
      monthFilter === 'all' ? snapshots : snapshots.filter((s) => s.periodMonth === monthFilter),
    [snapshots, monthFilter],
  );

  return (
    <div className="space-y-6">
      {/* KPI 4 Pillars Overview */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Performance Monitor &amp; Peringkat Wilayah Area 3
          </h2>
          <p className="text-xs text-muted-foreground">
            Perhitungan otomatis menggunakan rumus resmi Area 3. Klik kartu wilayah yang berizin
            untuk memperbarui angka aktual.
          </p>
        </div>
        {canEditTargets && marginKpi ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openTargetEditor('JABAR_JUARA')}
          >
            <Target className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Atur Target Margin</span>
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <KpiMetricTile
            key={kpi.code}
            kpi={kpi}
            editableRegionIds={editableKpiRegionIds}
            canEditAnyRegion={canWriteOperational && !isManagementOnly}
            onQuickEditRegion={onQuickEditKpi}
          />
        ))}
      </div>

      {/* Detailed Regional KPI Matrix */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Tabel Perbandingan 3 Wilayah &amp; Target</span>
            </CardTitle>
            <Badge variant="navy" className="tabular-nums">
              Eksekusi Scorecard Checklist: {scorecard.executionRatePct.toFixed(1)}%
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-elevated/70">
                  <th className="px-3 py-2 font-semibold text-muted-foreground">Indikator KPI</th>
                  <th className="px-3 py-2 font-semibold text-muted-foreground">Metode Area 3</th>
                  <th className="px-3 py-2 font-semibold text-muted-foreground">Jabar Juara</th>
                  <th className="px-3 py-2 font-semibold text-muted-foreground">Jateng DIY</th>
                  <th className="px-3 py-2 font-semibold text-muted-foreground">Kalimantan</th>
                  <th className="px-3 py-2 font-semibold text-muted-foreground">Agregat Area 3</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {kpis.map((kpi) => (
                  <tr key={kpi.code} className="hover:bg-muted/35">
                    <td className="px-3 py-2.5 font-semibold text-foreground">{kpi.name}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {kpi.areaAggregation === 'target_ratio'
                        ? 'Total Aktual / Total Target × 100%'
                        : 'Rata-rata 3 wilayah'}
                    </td>
                    {FIXED_REGION_COLUMNS.map((regionCode) => {
                      const reg = kpi.regions.find((r) => r.regionCode === regionCode);
                      if (!reg) {
                        return (
                          <td
                            key={regionCode}
                            className="px-3 py-2.5 align-middle text-muted-foreground"
                          >
                            —
                          </td>
                        );
                      }
                      const canEdit =
                        canWriteOperational &&
                        !isManagementOnly &&
                        editableKpiRegionIds.includes(reg.regionId);
                      return (
                        <td key={reg.regionCode} className="px-3 py-2.5 align-middle">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded border px-2 py-0.5 font-semibold tabular-nums',
                                CC_SCOPE_META[reg.regionCode].pillClass,
                              )}
                            >
                              <span>
                                {kpi.unit === 'percent'
                                  ? `${reg.actualValue.toFixed(1)}%`
                                  : reg.actualValue}
                              </span>
                              <span className="text-[10px] opacity-80">#{reg.rank}</span>
                            </span>
                            {reg.targetValue !== null ? (
                              <span className="text-[11px] text-muted-foreground tabular-nums">
                                / {reg.targetValue}
                              </span>
                            ) : null}
                            {canEdit ? (
                              <button
                                type="button"
                                aria-label={`Edit ${kpi.name} ${reg.regionName}`}
                                onClick={() => onQuickEditKpi(kpi, reg.regionCode)}
                                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-[10px] text-muted-foreground">
                            {reg.sourceKind} · {formatJakartaDateTime(reg.updatedAt)}
                          </p>
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 font-bold text-foreground tabular-nums">
                      {kpi.areaAchievementPct !== null
                        ? `${kpi.areaAchievementPct.toFixed(kpi.areaAggregation === 'target_ratio' ? 2 : 1)}%`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Monthly Recap & Snapshot History */}
      <Card>
        <CardHeader className="space-y-3 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <CardTitle className="text-base">Rekap &amp; Snapshot KPI Bulanan</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Simpan potret historis performa wilayah dan unduh laporan JSON tervalidasi.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Filter bulan snapshot"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="h-9 w-40 text-xs"
              >
                <option value="all">Semua Bulan ({snapshots.length})</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    Bulan {m}
                  </option>
                ))}
              </Select>
              <a
                href={
                  monthFilter !== 'all'
                    ? `/api/command-center/kpi-export?month=${encodeURIComponent(monthFilter)}`
                    : '/api/command-center/kpi-export'
                }
                download
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ekspor JSON KPI</span>
              </a>
            </div>
          </div>

          {canWriteOperational && !isManagementOnly ? (
            <form
              onSubmit={handleCaptureSnapshot}
              className="grid gap-2.5 rounded-xl border border-border bg-elevated/55 p-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-3">
                <Label htmlFor="snap-month" className="text-[11px]">
                  Bulan Periode (WIB)
                </Label>
                <Input
                  id="snap-month"
                  type="month"
                  value={snapMonth}
                  onChange={(e) => setSnapMonth(e.target.value)}
                  required
                  className="mt-1 h-9 text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <Label htmlFor="snap-mode" className="text-[11px]">
                  Mode Pencatatan
                </Label>
                <Select
                  id="snap-mode"
                  value={snapMode}
                  onChange={(e) => setSnapMode(e.target.value as 'manual' | 'ho_sync')}
                  className="mt-1 h-9 text-xs"
                >
                  <option value="manual">Snapshot Manual</option>
                  <option value="ho_sync">Sinkronisasi HO</option>
                </Select>
              </div>
              <div className="sm:col-span-4">
                <Label htmlFor="snap-note" className="text-[11px]">
                  Catatan Rekap
                </Label>
                <Input
                  id="snap-note"
                  value={snapNote}
                  onChange={(e) => setSnapNote(e.target.value)}
                  placeholder="Contoh: Tutup buku minggu ke-3"
                  className="mt-1 h-9 text-xs"
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <Button type="submit" size="sm" className="w-full" disabled={isPending}>
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Simpan Rekap</span>
                </Button>
              </div>
            </form>
          ) : null}
        </CardHeader>

        <CardContent>
          {filteredSnapshots.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="Belum ada snapshot KPI tersimpan"
              description="Gunakan tombol Simpan Rekap di atas untuk merekam baseline KPI Area 3 bulan ini."
            />
          ) : (
            <div className="space-y-2.5">
              {filteredSnapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="navy" className="tabular-nums">
                        {snap.periodMonth}
                      </Badge>
                      <Badge variant="outline">{snap.captureMode}</Badge>
                      <span className="text-[11px] text-muted-foreground">
                        Direkam: {formatJakartaDateTime(snap.capturedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-foreground">
                      {snap.note || 'Snapshot performa wilayah Area 3'}
                    </p>
                  </div>
                  {canEditTargets ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="self-start text-destructive hover:bg-destructive-surface hover:text-destructive sm:self-center"
                      onClick={() => setDeleteSnapId(snap.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hapus</span>
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Margin Target Dialog */}
      <Dialog open={targetDialogOpen} onOpenChange={setTargetDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Atur Target Bulanan Pre Eligible Margin</DialogTitle>
            <DialogDescription>
              Rasio Area 3 dihitung otomatis dari total aktual ketiga wilayah dibagi total target.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveTarget} className="space-y-3.5">
            <div>
              <Label htmlFor="tgt-region">Wilayah</Label>
              <Select
                id="tgt-region"
                value={targetRegion}
                onChange={(e) => {
                  const code = e.target.value as CcRegionCode;
                  setTargetRegion(code);
                  const row = marginKpi?.regions.find((r) => r.regionCode === code);
                  if (row?.targetValue) setTargetValueInput(String(row.targetValue));
                }}
                className="mt-1"
              >
                {(marginKpi?.regions ?? []).map((reg) => (
                  <option key={reg.regionCode} value={reg.regionCode}>
                    {reg.regionName} (Target saat ini: {reg.targetValue ?? '—'})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="tgt-value">Target Bulanan (Jumlah Nasabah / Akun)</Label>
              <Input
                id="tgt-value"
                type="number"
                min={1}
                max={999999}
                step={1}
                required
                value={targetValueInput}
                onChange={(e) => setTargetValueInput(e.target.value)}
                className="mt-1 tabular-nums"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTargetDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? 'Menyimpan...' : 'Simpan Target'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteSnapId)}
        title="Hapus Snapshot KPI?"
        description="Snapshot historis ini akan dihapus permanen dari riwayat rekap."
        confirmLabel="Ya, Hapus"
        destructive
        pending={isPending}
        onConfirm={handleConfirmDeleteSnapshot}
        onCancel={() => setDeleteSnapId(null)}
      />
    </div>
  );
}
