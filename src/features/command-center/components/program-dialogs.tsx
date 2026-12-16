'use client';

import {
  Archive,
  CalendarClock,
  FileText,
  History,
  PencilLine,
  Plus,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import {
  addCcEvidenceReferenceAction,
  archiveCcProgramAction,
  loadProgramStatusHistoryAction,
  upsertCcProgramAction,
} from '@/features/command-center/actions';
import {
  CC_SCOPE_META,
  CC_STATUS_META,
  CcStatusPill,
  PORTFOLIO_BADGE_CLASSES,
  ProgressBarMini,
  QuickStatusPopover,
} from '@/features/command-center/components/cc-shared';
import {
  CC_MATRIX_SCOPE_ORDER,
  CC_PORTFOLIO_CODES,
  CC_PORTFOLIO_LABELS,
  CC_STATUS_CODES,
  type CcPortfolioCode,
  type CcProgramRecord,
  type CcStatusCode,
} from '@/features/command-center/contracts';
import type { CcEvidenceReferenceRow } from '@/features/command-center/server';
import type { CcScopeCode } from '@/lib/auth/rbac';
import { formatJakartaDateTime } from '@/lib/time/jakarta';
import { cn } from '@/lib/utils';

interface ProgramFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialProgram: CcProgramRecord | null;
  defaultDeadlineDate?: string | null;
  onSuccess: () => void;
  onConflict: (message: string) => void;
}

const DEFAULT_SCOPE_STATUSES: Record<CcScopeCode, CcStatusCode> = {
  JABAR_JUARA: 'open',
  JATENG_DIY: 'open',
  KALIMANTAN: 'open',
  BUDDY: 'na',
  AREA_3: 'open',
};

export function ProgramFormDialog({
  open,
  onOpenChange,
  initialProgram,
  defaultDeadlineDate,
  onSuccess,
  onConflict,
}: ProgramFormDialogProps) {
  const { pushToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [portfolioCode, setPortfolioCode] = useState<CcPortfolioCode>(
    () => initialProgram?.portfolioCode ?? 'hnw',
  );
  const [title, setTitle] = useState(() => initialProgram?.title ?? '');
  const [deadlineLabel, setDeadlineLabel] = useState(
    () => initialProgram?.deadlineLabel ?? defaultDeadlineDate ?? 'Belum tercantum',
  );
  const [deadlineDate, setDeadlineDate] = useState(
    () => initialProgram?.deadlineDate ?? defaultDeadlineDate ?? '',
  );
  const [rhythmLabel, setRhythmLabel] = useState(() => initialProgram?.rhythmLabel ?? '');
  const [scheduleRepeat, setScheduleRepeat] = useState<'none' | 'daily' | 'weekly' | 'monthly'>(
    () => initialProgram?.scheduleRepeat ?? 'none',
  );
  const [scheduleTimeWib, setScheduleTimeWib] = useState(
    () => initialProgram?.scheduleTimeWib ?? '',
  );
  const [scheduleReminder, setScheduleReminder] = useState<'off' | '0' | '1' | '3' | '7'>(
    () => initialProgram?.scheduleReminder ?? 'off',
  );
  const [scheduleUntil, setScheduleUntil] = useState(() => initialProgram?.scheduleUntil ?? '');
  const [picName, setPicName] = useState(() => initialProgram?.picName ?? '');
  const [targetSummary, setTargetSummary] = useState(() => initialProgram?.targetSummary ?? '');
  const [nextAction, setNextAction] = useState(() => initialProgram?.nextAction ?? '');
  const [notes, setNotes] = useState(() => initialProgram?.notes ?? '');
  const [scopeStatuses, setScopeStatuses] = useState<Record<CcScopeCode, CcStatusCode>>(() =>
    initialProgram
      ? {
          JABAR_JUARA: initialProgram.scopes.JABAR_JUARA.status,
          JATENG_DIY: initialProgram.scopes.JATENG_DIY.status,
          KALIMANTAN: initialProgram.scopes.KALIMANTAN.status,
          BUDDY: initialProgram.scopes.BUDDY.status,
          AREA_3: initialProgram.scopes.AREA_3.status,
        }
      : DEFAULT_SCOPE_STATUSES,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await upsertCcProgramAction({
        programId: initialProgram?.id ?? null,
        portfolioCode,
        title,
        deadlineLabel: deadlineLabel.trim() || deadlineDate || 'Belum tercantum',
        deadlineDate: deadlineDate.trim() || null,
        rhythmLabel,
        scheduleRepeat,
        scheduleTimeWib: scheduleTimeWib.trim() || null,
        scheduleReminder,
        scheduleUntil: scheduleUntil.trim() || null,
        notes,
        nextAction,
        picName,
        targetSummary,
        scopeStatuses: initialProgram ? undefined : scopeStatuses,
        expectedVersion: initialProgram?.version ?? null,
      });

      if (!res.ok) {
        setErrorMsg(res.error ?? 'Gagal menyimpan kegiatan.');
        if (res.conflict) {
          onConflict(res.error ?? 'Konflik versi program.');
        }
        return;
      }

      pushToast({
        title: initialProgram ? 'Kegiatan diperbarui' : 'Kegiatan baru ditambahkan',
        description: title,
        tone: 'success',
      });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {initialProgram ? 'Edit Kegiatan Command Center' : 'Tambah Kegiatan Operasional Baru'}
          </DialogTitle>
          <DialogDescription>
            Perubahan disimpan langsung ke PostgreSQL Command Center dengan pemeriksaan versi
            kolaboratif.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg ? (
            <div className="rounded-lg border border-destructive/35 bg-destructive-surface px-3 py-2 text-xs text-destructive">
              {errorMsg}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="cc-prog-portfolio">Portfolio *</Label>
              <Select
                id="cc-prog-portfolio"
                value={portfolioCode}
                onChange={(e) => setPortfolioCode(e.target.value as CcPortfolioCode)}
                className="mt-1"
              >
                {CC_PORTFOLIO_CODES.map((code) => (
                  <option key={code} value={code}>
                    {CC_PORTFOLIO_LABELS[code]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="cc-prog-pic">PIC Operasional</Label>
              <Input
                id="cc-prog-pic"
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                placeholder="Nama / Tim penanggung jawab"
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="cc-prog-title">Judul Program / Kegiatan *</Label>
            <Input
              id="cc-prog-title"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Review Pipeline Akuisisi HNW Triwulanan"
              className="mt-1"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="cc-prog-deadline-label">Label Tenggat</Label>
              <Input
                id="cc-prog-deadline-label"
                value={deadlineLabel}
                onChange={(e) => setDeadlineLabel(e.target.value)}
                placeholder="Mingguan · Jumat"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cc-prog-deadline-date">Tanggal Tenggat (WIB)</Label>
              <Input
                id="cc-prog-deadline-date"
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cc-prog-rhythm">Ritme / Kategori Agenda</Label>
              <Input
                id="cc-prog-rhythm"
                value={rhythmLabel}
                onChange={(e) => setRhythmLabel(e.target.value)}
                placeholder="Bulanan / Insidental"
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid gap-3 rounded-lg border border-border bg-elevated/60 p-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="cc-prog-repeat" className="text-xs">
                Pengulangan Radar
              </Label>
              <Select
                id="cc-prog-repeat"
                value={scheduleRepeat}
                onChange={(e) =>
                  setScheduleRepeat(e.target.value as 'none' | 'daily' | 'weekly' | 'monthly')
                }
                className="mt-1 h-9 text-xs"
              >
                <option value="none">Sekali / Tidak Berulang</option>
                <option value="daily">Harian</option>
                <option value="weekly">Mingguan</option>
                <option value="monthly">Bulanan</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="cc-prog-time" className="text-xs">
                Jam WIB
              </Label>
              <Input
                id="cc-prog-time"
                type="time"
                value={scheduleTimeWib}
                onChange={(e) => setScheduleTimeWib(e.target.value)}
                className="mt-1 h-9 text-xs"
              />
            </div>
            <div>
              <Label htmlFor="cc-prog-reminder" className="text-xs">
                Pengingat Radar
              </Label>
              <Select
                id="cc-prog-reminder"
                value={scheduleReminder}
                onChange={(e) =>
                  setScheduleReminder(e.target.value as 'off' | '0' | '1' | '3' | '7')
                }
                className="mt-1 h-9 text-xs"
              >
                <option value="off">Nonaktif</option>
                <option value="0">Hari-H</option>
                <option value="1">H-1</option>
                <option value="3">H-3</option>
                <option value="7">H-7</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="cc-prog-until" className="text-xs">
                Berakhir Sampai
              </Label>
              <Input
                id="cc-prog-until"
                type="date"
                value={scheduleUntil}
                onChange={(e) => setScheduleUntil(e.target.value)}
                className="mt-1 h-9 text-xs"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="cc-prog-target">Ringkasan Target Operasional</Label>
            <Input
              id="cc-prog-target"
              value={targetSummary}
              onChange={(e) => setTargetSummary(e.target.value)}
              placeholder="Contoh: 100% rekonsiliasi data wilayah selesai"
              className="mt-1"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="cc-prog-action">Next Action</Label>
              <Textarea
                id="cc-prog-action"
                rows={3}
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="Langkah konkret berikutnya..."
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cc-prog-notes">Catatan Operasional</Label>
              <Textarea
                id="cc-prog-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Konteks, kendala, atau catatan rapat..."
                className="mt-1"
              />
            </div>
          </div>

          {!initialProgram ? (
            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="text-xs font-semibold text-foreground">Status Awal per Cakupan</p>
              <div className="grid gap-2 sm:grid-cols-5">
                {CC_MATRIX_SCOPE_ORDER.map((scope) => (
                  <div key={scope}>
                    <Label htmlFor={`init-scope-${scope}`} className="text-[11px]">
                      {CC_SCOPE_META[scope].shortLabel}
                    </Label>
                    <Select
                      id={`init-scope-${scope}`}
                      value={scopeStatuses[scope]}
                      onChange={(e) =>
                        setScopeStatuses((prev) => ({
                          ...prev,
                          [scope]: e.target.value as CcStatusCode,
                        }))
                      }
                      className="mt-1 h-9 text-xs"
                    >
                      {CC_STATUS_CODES.map((st) => (
                        <option key={st} value={st}>
                          {CC_STATUS_META[st].shortLabel}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Menyimpan...' : initialProgram ? 'Simpan Perubahan' : 'Buat Kegiatan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface StatusHistoryEntry {
  id: string;
  scopeCode: CcScopeCode;
  previousStatus: CcStatusCode | null;
  newStatus: CcStatusCode;
  note: string;
  evidenceRef: string;
  changedByName: string;
  changedAt: string;
}

interface ProgramDetailSheetProps {
  program: CcProgramRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserId: string;
  canManagePrograms: boolean;
  isManagementOnly: boolean;
  editableScopes: readonly CcScopeCode[];
  evidenceReferences: readonly CcEvidenceReferenceRow[];
  onEditProgram: (program: CcProgramRecord) => void;
  onSuccess: () => void;
  onConflict: (message: string) => void;
}

export function ProgramDetailSheet({
  program,
  open,
  onOpenChange,
  currentUserId,
  canManagePrograms,
  isManagementOnly,
  editableScopes,
  evidenceReferences,
  onEditProgram,
  onSuccess,
  onConflict,
}: ProgramDetailSheetProps) {
  const { pushToast } = useToast();
  const [historyState, setHistoryState] = useState<{
    programId: string;
    rows: StatusHistoryEntry[];
  } | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [isMutating, startMutation] = useTransition();

  const [evScope, setEvScope] = useState<string>(
    () => editableScopes[0] ?? (canManagePrograms ? 'PROGRAM' : ''),
  );
  const [evKind, setEvKind] = useState<'status_evidence' | 'ho_sync_ref'>('status_evidence');
  const [evLabel, setEvLabel] = useState('');
  const [evNote, setEvNote] = useState('');

  useEffect(() => {
    if (!open || !program) {
      return;
    }
    let active = true;
    void loadProgramStatusHistoryAction(program.id).then((res) => {
      if (!active) return;
      setHistoryState({ programId: program.id, rows: res.data ?? [] });
    });
    return () => {
      active = false;
    };
  }, [open, program]);

  const history = program && historyState?.programId === program.id ? historyState.rows : [];
  const loadingHistory = Boolean(open && program && historyState?.programId !== program.id);

  if (!program) return null;

  const progEvidence = evidenceReferences.filter((ev) => ev.programId === program.id);
  const canAddEvidence = !isManagementOnly && (canManagePrograms || editableScopes.length > 0);
  const isArchived = Boolean(program.archivedAt);

  function handleArchiveToggle() {
    if (!program || !canManagePrograms) return;
    startMutation(async () => {
      const res = await archiveCcProgramAction({
        programId: program.id,
        archive: !isArchived,
        expectedVersion: program.version,
      });
      setArchiveConfirmOpen(false);
      if (!res.ok) {
        if (res.conflict) onConflict(res.error ?? 'Konflik versi.');
        pushToast({ title: 'Aksi gagal', description: res.error, tone: 'error' });
        return;
      }
      pushToast({
        title: isArchived ? 'Program dipulihkan' : 'Program diarsipkan',
        description: program.title,
        tone: 'success',
      });
      onOpenChange(false);
      onSuccess();
    });
  }

  function handleAddEvidence(e: React.FormEvent) {
    e.preventDefault();
    if (!program || !evLabel.trim()) return;
    startMutation(async () => {
      const res = await addCcEvidenceReferenceAction({
        programId: program.id,
        scopeCode: evScope && evScope !== 'PROGRAM' ? evScope : null,
        evidenceKind: evKind,
        referenceLabel: evLabel,
        referenceNote: evNote,
      });
      if (!res.ok) {
        pushToast({ title: 'Referensi gagal ditambahkan', description: res.error, tone: 'error' });
        return;
      }
      pushToast({ title: 'Referensi bukti dicatat', description: evLabel, tone: 'success' });
      setEvLabel('');
      setEvNote('');
      onSuccess();
    });
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full overflow-y-auto p-5 sm:max-w-xl"
          aria-describedby="program-sheet-desc"
        >
          <SheetHeader className="border-b border-border pb-3 pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                  PORTFOLIO_BADGE_CLASSES[program.portfolioCode],
                )}
              >
                {CC_PORTFOLIO_LABELS[program.portfolioCode]}
              </span>
              <Badge variant="outline" className="tabular-nums">
                Prioritas #{program.priorityRank}
              </Badge>
              {isArchived ? <Badge variant="destructive">Diarsipkan</Badge> : null}
              {program.isKpiProtected ? <Badge variant="gold">Program KPI Terkait</Badge> : null}
            </div>
            <SheetTitle className="mt-1.5 text-lg leading-6">{program.title}</SheetTitle>
            <SheetDescription id="program-sheet-desc">
              {program.deadlineLabel}
              {program.deadlineDate ? ` (${program.deadlineDate} WIB)` : ''}
              {program.rhythmLabel ? ` · ${program.rhythmLabel}` : ''}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-5">
            {/* Overall Progress & Admin Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-elevated/60 p-3.5">
              <div className="min-w-[180px] flex-1 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Progres Eksekusi Checklist Wilayah
                </p>
                <ProgressBarMini program={program} />
              </div>
              {canManagePrograms ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onOpenChange(false);
                      onEditProgram(program);
                    }}
                  >
                    <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    type="button"
                    variant={isArchived ? 'gold' : 'outline'}
                    size="sm"
                    onClick={() => setArchiveConfirmOpen(true)}
                  >
                    {isArchived ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pulihkan</span>
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Arsipkan</span>
                      </>
                    )}
                  </Button>
                </div>
              ) : null}
            </div>

            {/* Scope Matrix Controls */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Status per Cakupan
                </h3>
                <span className="text-[11px] text-muted-foreground">
                  Klik status yang diizinkan untuk memperbarui
                </span>
              </div>
              <div className="space-y-2">
                {CC_MATRIX_SCOPE_ORDER.map((scopeCode) => {
                  const scopeRow = program.scopes[scopeCode];
                  const scopeMeta = CC_SCOPE_META[scopeCode];
                  const canEditScope = !isManagementOnly && editableScopes.includes(scopeCode);
                  return (
                    <div
                      key={scopeCode}
                      className={cn(
                        'flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between',
                        scopeMeta.cardBorderClass,
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {scopeMeta.label}
                          </span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            v{scopeRow.version}
                          </span>
                        </div>
                        {scopeRow.statusNote ? (
                          <p className="text-xs text-muted-foreground">{scopeRow.statusNote}</p>
                        ) : null}
                        {scopeRow.evidenceRef ? (
                          <p className="text-[11px] text-primary dark:text-sky-300">
                            Ref: {scopeRow.evidenceRef}
                          </p>
                        ) : null}
                      </div>
                      <QuickStatusPopover
                        programId={program.id}
                        programTitle={program.title}
                        scopeRow={scopeRow}
                        canEdit={canEditScope}
                        currentUserId={currentUserId}
                        isArchived={isArchived}
                        onConflict={onConflict}
                        onSuccess={() => {
                          onSuccess();
                          void loadProgramStatusHistoryAction(program.id).then((res) =>
                            setHistoryState({ programId: program.id, rows: res.data ?? [] }),
                          );
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Operational Metadata */}
            <section className="grid gap-3 rounded-xl border border-border bg-card p-3.5 text-xs">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-muted-foreground">PIC Utama:</span>
                  <p className="mt-0.5 font-medium text-foreground">
                    {program.picName || 'Belum ditetapkan'}
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-muted-foreground">Target Operasional:</span>
                  <p className="mt-0.5 font-medium text-foreground">
                    {program.targetSummary || 'Mengikuti cakupan checklist'}
                  </p>
                </div>
              </div>
              {program.nextAction ? (
                <div className="border-t border-border/70 pt-2">
                  <span className="font-semibold text-muted-foreground">Next Action:</span>
                  <p className="mt-0.5 whitespace-pre-wrap text-foreground">{program.nextAction}</p>
                </div>
              ) : null}
              {program.notes ? (
                <div className="border-t border-border/70 pt-2">
                  <span className="font-semibold text-muted-foreground">Catatan Program:</span>
                  <p className="mt-0.5 whitespace-pre-wrap text-foreground">{program.notes}</p>
                </div>
              ) : null}
              {program.scheduleRepeat !== 'none' || program.scheduleReminder !== 'off' ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-2 text-[11px] text-muted-foreground">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pengulangan: {program.scheduleRepeat}</span>
                  {program.scheduleTimeWib ? <span>· {program.scheduleTimeWib} WIB</span> : null}
                  {program.scheduleReminder !== 'off' ? (
                    <span>· Pengingat H-{program.scheduleReminder}</span>
                  ) : null}
                </div>
              ) : null}
              {program.hoSource || program.hoNotes ? (
                <div className="rounded-lg border border-brand-gold/30 bg-accent/50 p-2.5">
                  <p className="font-semibold text-accent-foreground">
                    Referensi Verifikasi HO ({program.hoSource || 'Sinkronisasi'})
                  </p>
                  {program.hoTarget ? <p className="mt-1">Target HO: {program.hoTarget}</p> : null}
                  {program.hoNotes ? <p className="mt-0.5">{program.hoNotes}</p> : null}
                </div>
              ) : null}
            </section>

            {/* Evidence References (Text Metadata Only — OQ-04 Policy Compliant) */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Referensi Bukti Operasional ({progEvidence.length})
                </h3>
              </div>

              {progEvidence.length > 0 ? (
                <ul className="space-y-1.5">
                  {progEvidence.map((ev) => (
                    <li
                      key={ev.id}
                      className="rounded-lg border border-border bg-card px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{ev.referenceLabel}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {ev.scopeCode ? CC_SCOPE_META[ev.scopeCode].shortLabel : 'Program'} ·{' '}
                          {formatJakartaDateTime(ev.createdAt)}
                        </span>
                      </div>
                      {ev.referenceNote ? (
                        <p className="mt-0.5 text-muted-foreground">{ev.referenceNote}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Belum ada referensi bukti tercatat. Unggah berkas/OCR ditunda hingga keputusan
                  tata kelola OQ-04.
                </p>
              )}

              {canAddEvidence ? (
                <form
                  onSubmit={handleAddEvidence}
                  className="grid gap-2 rounded-lg border border-border bg-elevated/50 p-3"
                >
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Select
                      aria-label="Cakupan bukti"
                      value={evScope}
                      onChange={(e) => setEvScope(e.target.value)}
                      className="h-9 text-xs"
                    >
                      {canManagePrograms ? <option value="PROGRAM">Tingkat Program</option> : null}
                      {editableScopes.map((sc) => (
                        <option key={sc} value={sc}>
                          {CC_SCOPE_META[sc].label}
                        </option>
                      ))}
                    </Select>
                    <Select
                      aria-label="Jenis referensi"
                      value={evKind}
                      onChange={(e) =>
                        setEvKind(e.target.value as 'status_evidence' | 'ho_sync_ref')
                      }
                      className="h-9 text-xs"
                    >
                      <option value="status_evidence">Bukti Eksekusi Status</option>
                      <option value="ho_sync_ref">Referensi Verifikasi HO</option>
                    </Select>
                  </div>
                  <Input
                    value={evLabel}
                    onChange={(e) => setEvLabel(e.target.value)}
                    placeholder="Kode / judul referensi dokumen atau MOM..."
                    className="h-9 text-xs"
                    required
                  />
                  <div className="flex gap-2">
                    <Input
                      value={evNote}
                      onChange={(e) => setEvNote(e.target.value)}
                      placeholder="Catatan ringkas (opsional)"
                      className="h-9 text-xs"
                    />
                    <Button type="submit" size="sm" disabled={isMutating}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Catat</span>
                    </Button>
                  </div>
                </form>
              ) : null}
            </section>

            {/* Immutable Audit / Status History */}
            <section className="space-y-2.5 pb-4">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Riwayat Perubahan Status ({history.length})
                </h3>
              </div>

              {loadingHistory ? (
                <p className="text-xs text-muted-foreground">Memuat riwayat status...</p>
              ) : history.length === 0 ? (
                <p className="text-xs text-muted-foreground">Belum ada log transisi status.</p>
              ) : (
                <ol className="space-y-2 border-l-2 border-border pl-3">
                  {history.map((item) => (
                    <li key={item.id} className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-foreground">
                          {CC_SCOPE_META[item.scopeCode].shortLabel}
                        </span>
                        {item.previousStatus ? (
                          <>
                            <CcStatusPill status={item.previousStatus} compact />
                            <span className="text-muted-foreground">→</span>
                          </>
                        ) : null}
                        <CcStatusPill status={item.newStatus} compact />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        <UserCheck className="mr-1 inline h-3 w-3" aria-hidden="true" />
                        {item.changedByName} · {formatJakartaDateTime(item.changedAt)}
                      </p>
                      {item.note ? <p className="text-foreground/90">{item.note}</p> : null}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={archiveConfirmOpen}
        title={isArchived ? 'Pulihkan Program Command Center?' : 'Arsipkan Program Command Center?'}
        description={
          isArchived
            ? `Program "${program.title}" akan dikembalikan ke daftar aktif Mission Control Matrix.`
            : `Program "${program.title}" akan dipindahkan ke tab Arsip tanpa menghapus riwayat statusnya.`
        }
        confirmLabel={isArchived ? 'Ya, Pulihkan' : 'Ya, Arsipkan'}
        destructive={!isArchived}
        pending={isMutating}
        onConfirm={handleArchiveToggle}
        onCancel={() => setArchiveConfirmOpen(false)}
      />
    </>
  );
}
