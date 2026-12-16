'use client';

import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock3,
  EyeOff,
  MinusCircle,
  PencilLine,
  RotateCcw,
} from 'lucide-react';
import { useState, useTransition } from 'react';

import { TeamBannerArtwork } from '@/components/arena/team-banner-artwork';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useToast } from '@/components/ui/toast';
import { updateCcScopeStatusAction } from '@/features/command-center/actions';
import {
  type ComputedKpiCard,
  computeProgramProgress,
} from '@/features/command-center/calculations';
import {
  CC_STATUS_CODES,
  CC_STATUS_LABELS,
  type CcPortfolioCode,
  type CcProgramRecord,
  type CcProgramScopeRow,
  type CcRegionCode,
  type CcStatusCode,
} from '@/features/command-center/contracts';
import type { CcScopeCode } from '@/lib/auth/rbac';
import { cn } from '@/lib/utils';

export interface ScopeVisualMeta {
  code: CcScopeCode;
  shortLabel: string;
  label: string;
  dotClass: string;
  pillClass: string;
  headerClass: string;
  cardBorderClass: string;
}

export const CC_SCOPE_META: Record<CcScopeCode, ScopeVisualMeta> = {
  JABAR_JUARA: {
    code: 'JABAR_JUARA',
    shortLabel: 'Jabar',
    label: 'Jabar Juara',
    dotClass: 'bg-[#7C5CE6] dark:bg-[#A68BF5]',
    pillClass:
      'border-[#BBA3F7]/70 bg-[#EFE9FC] text-[#4C2D7A] dark:border-[#7C5CE6]/50 dark:bg-[#2E224A] dark:text-[#DECFFB]',
    headerClass: 'bg-[#EFE9FC]/85 text-[#4C2D7A] dark:bg-[#2E224A]/75 dark:text-[#DECFFB]',
    cardBorderClass: 'border-l-4 border-l-[#7C5CE6]',
  },
  JATENG_DIY: {
    code: 'JATENG_DIY',
    shortLabel: 'JT-DIY',
    label: 'Jateng DIY',
    dotClass: 'bg-[#0E7C90] dark:bg-[#57BED1]',
    pillClass:
      'border-[#76C7DD]/70 bg-[#E3F4F7] text-[#0D4E5B] dark:border-[#0E7C90]/55 dark:bg-[#143741] dark:text-[#BCEAF2]',
    headerClass: 'bg-[#E3F4F7]/85 text-[#0D4E5B] dark:bg-[#143741]/75 dark:text-[#BCEAF2]',
    cardBorderClass: 'border-l-4 border-l-[#0E7C90]',
  },
  KALIMANTAN: {
    code: 'KALIMANTAN',
    shortLabel: 'Kal',
    label: 'Kalimantan',
    dotClass: 'bg-[#1E7A4C] dark:bg-[#66C290]',
    pillClass:
      'border-[#8BD8A3]/75 bg-[#E4F4EA] text-[#1D5430] dark:border-[#1E7A4C]/55 dark:bg-[#143824] dark:text-[#BEEAD0]',
    headerClass: 'bg-[#E4F4EA]/85 text-[#1D5430] dark:bg-[#143824]/75 dark:text-[#BEEAD0]',
    cardBorderClass: 'border-l-4 border-l-[#1E7A4C]',
  },
  BUDDY: {
    code: 'BUDDY',
    shortLabel: 'Buddy',
    label: 'Buddy / HO',
    dotClass: 'bg-[#B38632] dark:bg-[#DFB96C]',
    pillClass:
      'border-[#D9BA74]/70 bg-[#FBF4E4] text-[#6B4B10] dark:border-[#B38632]/50 dark:bg-[#3A2D15] dark:text-[#F1DCAD]',
    headerClass: 'bg-[#FBF4E4]/85 text-[#6B4B10] dark:bg-[#3A2D15]/75 dark:text-[#F1DCAD]',
    cardBorderClass: 'border-l-4 border-l-[#B38632]',
  },
  AREA_3: {
    code: 'AREA_3',
    shortLabel: 'Area 3',
    label: 'Area 3',
    dotClass: 'bg-[#173758] dark:bg-[#D5B26B]',
    pillClass:
      'border-[#173758]/30 bg-[#173758] text-[#FFCF71] dark:border-[#C7A15A]/50 dark:bg-[#1E334D] dark:text-[#FFE09D]',
    headerClass: 'bg-[#173758] text-[#FFCF71] dark:bg-[#1E334D] dark:text-[#FFE09D]',
    cardBorderClass: 'border-l-4 border-l-[#173758] dark:border-l-[#C7A15A]',
  },
};

export interface StatusVisualMeta {
  code: CcStatusCode;
  shortLabel: string;
  label: string;
  chipClass: string;
  icon: typeof CheckCircle2;
}

export const CC_STATUS_META: Record<CcStatusCode, StatusVisualMeta> = {
  na: {
    code: 'na',
    shortLabel: 'N/A',
    label: CC_STATUS_LABELS.na,
    chipClass: 'border-border/80 bg-muted/65 text-muted-foreground hover:bg-muted',
    icon: MinusCircle,
  },
  open: {
    code: 'open',
    shortLabel: 'Open',
    label: CC_STATUS_LABELS.open,
    chipClass:
      'border-primary/35 bg-primary/8 text-primary hover:bg-primary/14 dark:border-sky-500/40 dark:bg-sky-950/60 dark:text-sky-200',
    icon: Clock3,
  },
  pending: {
    code: 'pending',
    shortLabel: 'Menunggu',
    label: CC_STATUS_LABELS.pending,
    chipClass: 'border-brand-gold/55 bg-accent text-accent-foreground hover:bg-brand-gold/25',
    icon: AlertTriangle,
  },
  revision: {
    code: 'revision',
    shortLabel: 'Revisi',
    label: CC_STATUS_LABELS.revision,
    chipClass:
      'border-destructive/40 bg-destructive-surface text-destructive hover:bg-destructive/15',
    icon: RotateCcw,
  },
  approved: {
    code: 'approved',
    shortLabel: 'Disetujui',
    label: CC_STATUS_LABELS.approved,
    chipClass: 'border-brand-success/45 bg-success-surface text-success hover:bg-brand-success/20',
    icon: CheckCircle2,
  },
  legacy: {
    code: 'legacy',
    shortLabel: 'Historis',
    label: CC_STATUS_LABELS.legacy,
    chipClass:
      'border-emerald-700/35 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-950/55 dark:text-emerald-200',
    icon: Archive,
  },
};

export const PORTFOLIO_BADGE_CLASSES: Record<CcPortfolioCode, string> = {
  hnw: 'border-primary/30 bg-primary/10 text-primary dark:text-sky-200',
  trader: 'border-[#0E7C90]/35 bg-[#E3F4F7] text-[#0D4E5B] dark:bg-[#143741] dark:text-[#BCEAF2]',
  aspirasi: 'border-[#7C5CE6]/35 bg-[#EFE9FC] text-[#4C2D7A] dark:bg-[#2E224A] dark:text-[#DECFFB]',
  strategic: 'border-brand-gold/45 bg-accent text-accent-foreground',
  eskalasi: 'border-destructive/35 bg-destructive-surface text-destructive',
  pipeline: 'border-[#1E7A4C]/35 bg-[#E4F4EA] text-[#1D5430] dark:bg-[#143824] dark:text-[#BEEAD0]',
};

export function CcStatusPill({
  status,
  compact = false,
}: {
  status: CcStatusCode;
  compact?: boolean;
}) {
  const meta = CC_STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap',
        meta.chipClass,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}

interface QuickStatusPopoverProps {
  programId: string;
  programTitle: string;
  scopeRow: CcProgramScopeRow;
  canEdit: boolean;
  currentUserId: string;
  isArchived?: boolean;
  onSuccess: () => void;
  onConflict: (message: string) => void;
  triggerClassName?: string;
  showScopePrefix?: boolean;
  compactPill?: boolean;
}

export function QuickStatusPopover({
  programId,
  programTitle,
  scopeRow,
  canEdit,
  currentUserId,
  isArchived = false,
  onSuccess,
  onConflict,
  triggerClassName,
  showScopePrefix = false,
  compactPill = false,
}: QuickStatusPopoverProps) {
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<CcStatusCode>(scopeRow.status);
  const [note, setNote] = useState(scopeRow.statusNote);
  const [evidenceRef, setEvidenceRef] = useState(scopeRow.evidenceRef);
  const [isPending, startTransition] = useTransition();

  const scopeMeta = CC_SCOPE_META[scopeRow.scopeCode];
  const statusMeta = CC_STATUS_META[scopeRow.status];
  const StatusIcon = statusMeta.icon;

  const isSelfPendingApprovalBlocked =
    scopeRow.status === 'pending' && scopeRow.updatedBy === currentUserId;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setSelectedStatus(scopeRow.status);
      setNote(scopeRow.statusNote);
      setEvidenceRef(scopeRow.evidenceRef);
    }
    setOpen(nextOpen);
  }

  function handleSave() {
    if (!canEdit || isArchived) return;
    startTransition(async () => {
      const res = await updateCcScopeStatusAction({
        programId,
        scopeCode: scopeRow.scopeCode,
        status: selectedStatus,
        note,
        evidenceRef,
        expectedVersion: scopeRow.version,
      });

      if (!res.ok) {
        if (res.conflict) {
          onConflict(res.error ?? 'Konflik versi terdeteksi.');
        }
        pushToast({
          title: 'Status gagal diperbarui',
          description: res.error,
          tone: 'error',
        });
        return;
      }

      pushToast({
        title: `Status ${scopeMeta.shortLabel} diperbarui`,
        description: `${programTitle} → ${CC_STATUS_META[selectedStatus].shortLabel}`,
        tone: 'success',
      });
      setOpen(false);
      onSuccess();
    });
  }

  if (!canEdit || isArchived) {
    return (
      <span
        title={
          isArchived
            ? 'Program diarsipkan — pulihkan terlebih dahulu untuk mengubah status'
            : `Status ${scopeMeta.label}: ${statusMeta.label} (baca-saja)`
        }
        className={cn(
          'inline-flex items-center justify-center gap-1 rounded-md border font-semibold whitespace-nowrap opacity-90',
          compactPill ? 'min-h-7 px-1.5 py-0.5 text-[10px]' : 'min-h-8 px-2 py-1 text-[11px]',
          statusMeta.chipClass,
          triggerClassName,
        )}
      >
        {showScopePrefix ? (
          <span className="font-medium opacity-75">{scopeMeta.shortLabel}:</span>
        ) : null}
        <StatusIcon
          className={cn(compactPill ? 'h-2.5 w-2.5' : 'h-3 w-3', 'shrink-0')}
          aria-hidden="true"
        />
        <span>{statusMeta.shortLabel}</span>
      </span>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Ubah status ${scopeMeta.label} untuk ${programTitle}`}
          className={cn(
            'inline-flex cursor-pointer items-center justify-center gap-1 rounded-md border font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring whitespace-nowrap',
            compactPill
              ? 'min-h-8 min-w-0 px-1.5 py-0.5 text-[10px]'
              : 'min-h-9 min-w-[44px] px-2 py-1 text-[11px]',
            statusMeta.chipClass,
            triggerClassName,
          )}
        >
          {showScopePrefix ? (
            <span className="font-medium opacity-80">{scopeMeta.shortLabel}:</span>
          ) : null}
          <StatusIcon
            className={cn(compactPill ? 'h-2.5 w-2.5' : 'h-3 w-3', 'shrink-0')}
            aria-hidden="true"
          />
          <span>{statusMeta.shortLabel}</span>
          {scopeRow.statusNote ? (
            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-65" aria-hidden="true" />
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(22rem,calc(100vw-1.5rem))] space-y-3 p-3.5" align="center">
        <div className="space-y-1 border-b border-border pb-2">
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                scopeMeta.pillClass,
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', scopeMeta.dotClass)} />
              {scopeMeta.label}
            </span>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              v{scopeRow.version}
            </span>
          </div>
          <p className="line-clamp-2 text-xs font-semibold text-foreground">{programTitle}</p>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Pilih Status Operasional
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {CC_STATUS_CODES.map((code) => {
              const meta = CC_STATUS_META[code];
              const Icon = meta.icon;
              const disabledApproval = code === 'approved' && isSelfPendingApprovalBlocked;
              const isSelected = selectedStatus === code;
              return (
                <button
                  key={code}
                  type="button"
                  disabled={disabledApproval || isPending}
                  onClick={() => setSelectedStatus(code)}
                  className={cn(
                    'flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-45',
                    isSelected
                      ? 'border-primary bg-primary/12 text-foreground ring-1 ring-primary dark:border-brand-gold dark:bg-brand-gold/15'
                      : 'border-border bg-card text-foreground hover:bg-muted/70',
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
          {isSelfPendingApprovalBlocked ? (
            <p className="text-[11px] leading-4 text-brand-gold dark:text-amber-300">
              Anda mengajukan status Menunggu pada cakupan ini; persetujuan harus dilakukan oleh
              rekan/Admin lain.
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <div>
            <Label htmlFor={`note-${programId}-${scopeRow.scopeCode}`} className="text-[11px]">
              Catatan Tindak Lanjut
            </Label>
            <Input
              id={`note-${programId}-${scopeRow.scopeCode}`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ringkasan progres wilayah..."
              className="mt-1 h-9 text-xs"
            />
          </div>
          <div>
            <Label htmlFor={`ev-${programId}-${scopeRow.scopeCode}`} className="text-[11px]">
              Referensi Bukti / Dokumen (Opsional)
            </Label>
            <Input
              id={`ev-${programId}-${scopeRow.scopeCode}`}
              value={evidenceRef}
              onChange={(e) => setEvidenceRef(e.target.value)}
              placeholder="Contoh: MOM-2026-12 / Ref Sheet"
              className="mt-1 h-9 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
            Batal
          </Button>
          <Button type="button" size="sm" onClick={handleSave} disabled={isPending}>
            {isPending ? 'Menyimpan...' : 'Simpan Status'}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function ProgressBarMini({
  program,
  scopeFilter = 'all',
}: {
  program: CcProgramRecord;
  scopeFilter?: 'all' | CcScopeCode;
}) {
  const prog = computeProgramProgress(program, scopeFilter);
  const pct = prog.progressPercent ?? 0;

  return (
    <div className="flex min-w-[84px] items-center gap-1.5">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            pct === 100 ? 'bg-brand-success' : pct >= 50 ? 'bg-brand-gold' : 'bg-primary',
          )}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>
      <span className="shrink-0 text-[11px] font-semibold text-foreground tabular-nums">
        {prog.applicableCount === 0 ? 'N/A' : `${pct}% (${prog.doneCount}/${prog.applicableCount})`}
      </span>
    </div>
  );
}

function formatKpiNumber(value: number | null, unit: 'count' | 'percent'): string {
  if (value === null || Number.isNaN(value)) return '—';
  if (unit === 'percent') {
    return `${value.toFixed(1)}%`;
  }
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value);
}

export function KpiMetricTile({
  kpi,
  editableRegionIds,
  canEditAnyRegion,
  onQuickEditRegion,
  compact = false,
}: {
  kpi: ComputedKpiCard;
  editableRegionIds: readonly string[];
  canEditAnyRegion: boolean;
  onQuickEditRegion?: (kpi: ComputedKpiCard, regionCode?: CcRegionCode) => void;
  compact?: boolean;
}) {
  const editableRegions = kpi.regions.filter((r) => editableRegionIds.includes(r.regionId));
  const showEditButton = Boolean(
    onQuickEditRegion && canEditAnyRegion && editableRegions.length > 0,
  );

  const gaugePct =
    kpi.areaAchievementPct !== null && !Number.isNaN(kpi.areaAchievementPct)
      ? Math.min(100, Math.max(0, kpi.areaAchievementPct))
      : 0;

  return (
    <div className="arena-interactive flex flex-col justify-between rounded-xl border border-border bg-card p-3.5 shadow-[var(--surface-shadow)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            {kpi.areaAggregation === 'target_ratio' ? 'Rasio Target Area 3' : 'Rata-Rata 3 Wilayah'}
          </p>
          <h3 className="truncate text-sm font-semibold text-foreground">{kpi.name}</h3>
        </div>
        {showEditButton && onQuickEditRegion ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onQuickEditRegion(kpi, editableRegions[0]?.regionCode)}
            aria-label={`Quick edit ${kpi.name}`}
            className="h-8 shrink-0 px-2 text-xs"
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            {!compact ? <span>Edit</span> : null}
          </Button>
        ) : null}
      </div>

      <div className="mt-2.5 space-y-2 border-b border-border/70 pb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {kpi.areaAggregation === 'target_ratio'
                ? kpi.areaAchievementPct !== null
                  ? `${kpi.areaAchievementPct.toFixed(1)}%`
                  : '—'
                : formatKpiNumber(kpi.areaAchievementPct, kpi.unit)}
            </span>
            {kpi.areaAggregation === 'target_ratio' && kpi.areaActualTotal !== null ? (
              <span className="whitespace-nowrap text-xs font-medium text-muted-foreground tabular-nums">
                ({formatKpiNumber(kpi.areaActualTotal, 'count')}/
                {formatKpiNumber(kpi.areaTargetTotal, 'count')})
              </span>
            ) : null}
          </div>
          {kpi.isAreaTargetMet !== null ? (
            <Badge
              variant={kpi.isAreaTargetMet ? 'success' : 'gold'}
              className="shrink-0 whitespace-nowrap"
            >
              {kpi.isAreaTargetMet ? 'Target Tercapai' : 'Dalam Pencapaian'}
            </Badge>
          ) : (
            <Badge variant="navy" className="shrink-0 whitespace-nowrap">
              Area 3
            </Badge>
          )}
        </div>
        <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-muted/90">
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-300',
              kpi.isAreaTargetMet
                ? 'bg-brand-success'
                : gaugePct >= 65
                  ? 'bg-brand-gold'
                  : 'bg-primary',
            )}
            style={{ width: `${gaugePct}%` }}
          />
        </div>
      </div>

      <div
        className={cn(
          'mt-2.5 grid gap-1.5',
          compact ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-3',
        )}
      >
        {kpi.regions.map((region) => {
          const scopeMeta = CC_SCOPE_META[region.regionCode];
          const isRegionEditable = editableRegionIds.includes(region.regionId);
          return (
            <button
              key={region.regionCode}
              type="button"
              disabled={!showEditButton || !isRegionEditable}
              onClick={() => onQuickEditRegion?.(kpi, region.regionCode)}
              className={cn(
                'flex flex-col rounded-lg border px-2 py-1.5 text-left transition-colors',
                scopeMeta.pillClass,
                showEditButton && isRegionEditable
                  ? 'cursor-pointer hover:brightness-95'
                  : 'cursor-default',
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wide">
                  {scopeMeta.shortLabel}
                </span>
                <span className="text-[10px] font-bold opacity-85 tabular-nums">
                  #{region.rank}
                </span>
              </div>
              <span className="mt-0.5 text-xs font-bold tabular-nums">
                {formatKpiNumber(region.actualValue, kpi.unit)}
              </span>
              {region.targetValue !== null ? (
                <span className="text-[10px] opacity-80 tabular-nums">
                  {region.achievementPct?.toFixed(0)}% vs {region.targetValue}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MorMeetBanner({
  onClose,
  allowPhoto = false,
}: {
  onClose?: () => void;
  allowPhoto?: boolean;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-[#C9A66B]/45 bg-gradient-to-br from-[#10273D] via-[#153450] to-[#1B3E5D] px-4 py-3.5 text-[#F7F5F0] shadow-[var(--surface-shadow-md)] sm:px-5 sm:py-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#C9A66B] via-[#E5C992] to-[#16856E]"
      />
      <div className="relative space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#C9A66B] px-2 py-0.5 text-[10px] font-bold tracking-widest text-[#10273D]">
                MORMEET AREA 3
              </span>
              <span className="text-xs font-medium text-[#E6CE9E]">
                One Team · One Challenge · One Achievement
              </span>
            </div>
            <p className="text-xs text-[#F7F5F0]/80">
              Fokus eksekusi HNW, Trader Community, Aspirasi Wilayah, Isu Strategis, dan Pipeline
              Area 3.
            </p>
          </div>
          {onClose ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="border-white/25 bg-white/10 text-white hover:bg-white/20"
            >
              Sembunyikan Banner
            </Button>
          ) : null}
        </div>

        <TeamBannerArtwork allowPhoto={allowPhoto} variant="command-center" />
      </div>
    </div>
  );
}

export function PrivacyVeilOverlay({ onDisable }: { onDisable: () => void }) {
  return (
    <div
      role="dialog"
      aria-label="Mode Privasi Layar Aktif"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/88 p-6 text-center text-white backdrop-blur-xl"
    >
      <div className="max-w-md space-y-4 rounded-2xl border border-brand-gold/40 bg-[#14283E]/95 p-7 shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-brand-gold/45 bg-brand-gold/15 text-brand-gold">
          <EyeOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold tracking-tight">Mode Privasi Layar Aktif</h2>
        <p className="text-xs leading-5 text-slate-300">
          Konten operasional Command Center sedang disamarkan untuk mencegah tampilan tidak sengaja
          saat presentasi atau berbagi layar.
        </p>
        <Button
          type="button"
          onClick={onDisable}
          className="w-full bg-brand-gold font-semibold text-[#14283E] hover:opacity-90"
        >
          Tampilkan Kembali Command Center
        </Button>
      </div>
    </div>
  );
}

export function SessionWatermarkOverlay({
  viewerName,
  viewerCode,
  opacityPercent,
}: {
  viewerName: string;
  viewerCode: string;
  opacityPercent: number;
}) {
  const safeOpacity = Math.min(0.45, Math.max(0.05, opacityPercent / 100));
  const stamp = `${viewerName.toUpperCase()} · ${viewerCode} · AREA 3 INTERNAL`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden select-none"
      style={{ opacity: safeOpacity }}
    >
      <div className="-rotate-24 grid h-[140%] w-[140%] -translate-x-16 -translate-y-16 grid-cols-3 gap-12 p-8">
        {Array.from({ length: 12 }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-center">
            <span className="text-xs font-bold tracking-[0.22em] text-foreground/80 whitespace-nowrap sm:text-sm">
              {stamp}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
