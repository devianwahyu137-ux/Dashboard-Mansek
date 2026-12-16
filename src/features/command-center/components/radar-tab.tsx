'use client';

import {
  Archive,
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { useMemo, useState, useTransition } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import {
  archiveCcRadarAgendaAction,
  restoreCcRadarAgendaAction,
} from '@/features/command-center/actions';
import {
  addIsoDays,
  buildRadarPeriodEntries,
  parseIsoDateParts,
  type RadarAgendaEntry,
} from '@/features/command-center/calculations';
import type { CcProgramRecord } from '@/features/command-center/contracts';
import type { CcRadarArchiveRow } from '@/features/command-center/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';
import { cn } from '@/lib/utils';

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function shiftMonthIso(anchorIso: string, deltaMonths: number): string {
  const parts = parseIsoDateParts(anchorIso);
  if (!parts) return anchorIso;
  const target = new Date(Date.UTC(parts.year, parts.month - 1 + deltaMonths, 1));
  return target.toISOString().slice(0, 10);
}

interface RadarTabProps {
  programs: readonly CcProgramRecord[];
  radarArchives: readonly CcRadarArchiveRow[];
  initialTodayIso: string;
  canManagePrograms: boolean;
  canWriteOperational: boolean;
  isManagementOnly: boolean;
  onOpenProgram: (programId: string) => void;
  onCreateProgramOnDate: (isoDate: string) => void;
  onSuccess: () => void;
  compactMode?: boolean;
}

export function RadarTab({
  programs,
  radarArchives,
  initialTodayIso,
  canManagePrograms,
  canWriteOperational,
  isManagementOnly,
  onOpenProgram,
  onCreateProgramOnDate,
  onSuccess,
  compactMode = false,
}: RadarTabProps) {
  const { pushToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<'month' | 'week'>(compactMode ? 'week' : 'month');
  const [anchorIso, setAnchorIso] = useState(initialTodayIso);
  const [selectedIso, setSelectedIso] = useState(initialTodayIso);

  const archivedKeySet = useMemo(
    () => new Set(radarArchives.map((r) => r.archiveKey)),
    [radarArchives],
  );

  const radarData = useMemo(
    () =>
      buildRadarPeriodEntries(programs, {
        anchorIso,
        mode,
        archivedKeys: archivedKeySet,
      }),
    [programs, anchorIso, mode, archivedKeySet],
  );

  const leadingSpacerCount = useMemo(() => {
    if (mode !== 'month' || radarData.dates.length === 0) return 0;
    const firstParts = parseIsoDateParts(radarData.dates[0]!.iso);
    if (!firstParts) return 0;
    const dow = new Date(
      Date.UTC(firstParts.year, firstParts.month - 1, firstParts.day),
    ).getUTCDay();
    return (dow + 6) % 7;
  }, [mode, radarData.dates]);

  const selectedDay =
    radarData.dates.find((d) => d.iso === selectedIso) ??
    radarData.dates.find((d) => d.iso === initialTodayIso) ??
    radarData.dates[0] ??
    null;

  const periodMonthLabel = useMemo(() => {
    const parts = parseIsoDateParts(anchorIso);
    if (!parts) return anchorIso;
    const d = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    return new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  }, [anchorIso]);

  const nextActionPrograms = useMemo(
    () => programs.filter((p) => Boolean(p.nextAction.trim())).slice(0, 8),
    [programs],
  );

  function handleArchiveAgenda(entry: RadarAgendaEntry) {
    startTransition(async () => {
      const res = await archiveCcRadarAgendaAction({
        archiveKey: entry.archiveKey,
        programId: entry.programId,
        itemTitle: entry.title,
        agendaDate: entry.isoDate,
        archiveKind: entry.kind,
        reason: 'manual',
      });
      if (!res.ok) {
        pushToast({ title: 'Arsip agenda gagal', description: res.error, tone: 'error' });
        return;
      }
      pushToast({ title: 'Agenda Radar diarsipkan', description: entry.title, tone: 'success' });
      onSuccess();
    });
  }

  function handleRestoreArchive(archiveKey: string, title: string) {
    startTransition(async () => {
      const res = await restoreCcRadarAgendaAction(archiveKey);
      if (!res.ok) {
        pushToast({ title: 'Pemulihan gagal', description: res.error, tone: 'error' });
        return;
      }
      pushToast({ title: 'Agenda dipulihkan ke Radar', description: title, tone: 'success' });
      onSuccess();
    });
  }

  const canArchiveRadar = canWriteOperational && !isManagementOnly;

  return (
    <div className="space-y-6">
      {/* Period Navigation & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Deadline Radar &amp; Kalender Operasional (WIB)
          </h2>
          <p className="text-xs text-muted-foreground">
            Jadwal rutin, pengingat H-n, dan penanda Libur Nasional / Cuti Bersama SKB 3 Menteri
            (2026–2027).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-muted/60 p-1">
            <button
              type="button"
              onClick={() => setMode('month')}
              className={cn(
                'min-h-8 rounded px-2.5 text-xs font-semibold',
                mode === 'month' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground',
              )}
            >
              1 Bulan (1M)
            </button>
            <button
              type="button"
              onClick={() => setMode('week')}
              className={cn(
                'min-h-8 rounded px-2.5 text-xs font-semibold',
                mode === 'week' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground',
              )}
            >
              1 Minggu (1W)
            </button>
          </div>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Periode sebelumnya"
              onClick={() =>
                setAnchorIso((prev) =>
                  mode === 'week' ? addIsoDays(prev, -7) : shiftMonthIso(prev, -1),
                )
              }
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setAnchorIso(initialTodayIso);
                setSelectedIso(initialTodayIso);
              }}
            >
              Hari Ini
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Periode berikutnya"
              onClick={() =>
                setAnchorIso((prev) =>
                  mode === 'week' ? addIsoDays(prev, 7) : shiftMonthIso(prev, 1),
                )
              }
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <Input
            type="month"
            aria-label="Pilih bulan Radar"
            value={anchorIso.slice(0, 7)}
            onChange={(e) => {
              if (!e.target.value) return;
              setAnchorIso(`${e.target.value}-01`);
              setSelectedIso(`${e.target.value}-01`);
            }}
            className="h-9 w-40 text-xs"
          />
        </div>
      </div>

      {/* Holiday Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-elevated/55 px-3.5 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-foreground">{periodMonthLabel}</span>
          <span className="inline-flex items-center gap-1.5 text-destructive">
            <span className="h-2 w-2 rounded-full bg-destructive" />
            Libur Nasional SKB 3 Menteri
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
            <span className="h-2 w-2 rounded-full bg-brand-gold" />
            Cuti Bersama
          </span>
          <span className="inline-flex items-center gap-1.5 text-primary dark:text-sky-300">
            <span className="h-2 w-2 rounded-full bg-primary" />
            Jadwal / Pengingat H-n
          </span>
        </div>
        {!radarData.dates[0]?.holiday.hasHolidayDataset ? (
          <span className="text-muted-foreground">
            Catatan: Dataset libur nasional SKB 3 Menteri mencakup tahun 2026–2027.
          </span>
        ) : null}
      </div>

      {/* Calendar + Day Inspector Split */}
      <div className={cn('grid gap-4', compactMode ? 'grid-cols-1' : 'lg:grid-cols-12')}>
        <Card className={cn('order-2 lg:order-1', compactMode ? '' : 'lg:col-span-8')}>
          <CardContent className="p-3 sm:p-4">
            {/* Desktop/Tablet 7-Col Grid */}
            <div className="hidden md:block">
              <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {WEEKDAY_HEADERS.map((wd) => (
                  <div key={wd} className="py-1">
                    {wd}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: leadingSpacerCount }).map((_, idx) => (
                  <div key={`pad-${idx}`} className="min-h-24 rounded-lg bg-muted/20" />
                ))}
                {radarData.dates.map((day) => {
                  const isToday = day.iso === initialTodayIso;
                  const isSelected = day.iso === selectedDay?.iso;
                  const dayNum = day.iso.slice(8, 10);
                  const hasNational = Boolean(day.holiday.national);
                  const hasCuti = Boolean(day.holiday.collectiveLeave);
                  const isWeekend = Boolean(day.holiday.weekend);
                  return (
                    <button
                      key={day.iso}
                      type="button"
                      onClick={() => setSelectedIso(day.iso)}
                      onDoubleClick={() => {
                        if (canManagePrograms) onCreateProgramOnDate(day.iso);
                      }}
                      title={
                        day.holiday.labels.length > 0
                          ? day.holiday.labels.join(' · ')
                          : `${day.iso} WIB (klik 2x untuk tambah jadwal)`
                      }
                      className={cn(
                        'flex min-h-24 flex-col justify-between rounded-lg border p-2 text-left transition-all',
                        isSelected
                          ? 'border-primary bg-primary/8 ring-1 ring-primary dark:border-brand-gold'
                          : hasNational
                            ? 'border-destructive/35 bg-destructive-surface/40'
                            : hasCuti
                              ? 'border-brand-gold/45 bg-accent/45'
                              : isWeekend
                                ? 'border-border/70 bg-muted/40'
                                : 'border-border bg-card hover:bg-muted/35',
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={cn(
                            'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums',
                            isToday
                              ? 'bg-primary text-primary-foreground'
                              : hasNational
                                ? 'text-destructive'
                                : 'text-foreground',
                          )}
                        >
                          {Number(dayNum)}
                        </span>
                        {day.entries.length > 0 ? (
                          <span className="rounded bg-primary/12 px-1.5 py-0.5 text-[10px] font-bold text-primary dark:text-sky-200 tabular-nums">
                            {day.entries.length}
                          </span>
                        ) : null}
                      </div>

                      {hasNational || hasCuti ? (
                        <p className="mt-1 line-clamp-1 text-[10px] font-medium text-destructive dark:text-amber-300">
                          {day.holiday.national ?? day.holiday.collectiveLeave}
                        </p>
                      ) : null}

                      <div className="mt-1 space-y-1">
                        {day.entries.slice(0, 2).map((ent) => (
                          <div
                            key={ent.archiveKey}
                            className={cn(
                              'truncate rounded px-1.5 py-0.5 text-[10px] font-medium',
                              ent.isReminder
                                ? 'bg-accent text-accent-foreground'
                                : 'bg-primary/10 text-primary dark:bg-sky-950/60 dark:text-sky-200',
                            )}
                          >
                            {ent.title}
                          </div>
                        ))}
                        {day.entries.length > 2 ? (
                          <p className="text-[10px] font-semibold text-muted-foreground">
                            +{day.entries.length - 2} agenda lagi
                          </p>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile Responsive List (< md) */}
            <div className="space-y-2 md:hidden">
              {radarData.dates
                .filter(
                  (d) =>
                    d.iso === initialTodayIso ||
                    d.iso === selectedDay?.iso ||
                    d.entries.length > 0 ||
                    Boolean(d.holiday.national) ||
                    Boolean(d.holiday.collectiveLeave),
                )
                .map((day) => (
                  <button
                    key={day.iso}
                    type="button"
                    onClick={() => setSelectedIso(day.iso)}
                    className={cn(
                      'w-full rounded-lg border p-3 text-left transition-colors',
                      day.iso === selectedDay?.iso
                        ? 'border-primary bg-primary/8'
                        : 'border-border bg-card',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground tabular-nums">
                        {day.iso} {day.iso === initialTodayIso ? '(Hari Ini)' : ''}
                      </span>
                      <Badge variant="outline">{day.entries.length} agenda</Badge>
                    </div>
                    {day.holiday.labels.length > 0 ? (
                      <p className="mt-1 text-[11px] text-destructive dark:text-amber-300">
                        {day.holiday.labels.join(' · ')}
                      </p>
                    ) : null}
                    {day.entries.length > 0 ? (
                      <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                        {day.entries.map((e) => (
                          <li key={e.archiveKey} className="truncate font-medium text-foreground">
                            • {e.title} ({e.note})
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </button>
                ))}
            </div>
          </CardContent>
        </Card>

        {/* Selected Day + Next Actions (Appears first on mobile < lg) */}
        <div className={cn('order-1 space-y-4 lg:order-2', compactMode ? '' : 'lg:col-span-4')}>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <CalendarIcon className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Agenda {selectedDay?.iso ?? initialTodayIso}</span>
                </CardTitle>
                {selectedDay && selectedDay.holiday.labels.length > 0 ? (
                  <p className="mt-1 text-[11px] text-destructive dark:text-amber-300">
                    {selectedDay.holiday.labels.join(' · ')}
                  </p>
                ) : null}
              </div>
              {canManagePrograms && selectedDay ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onCreateProgramOnDate(selectedDay.iso)}
                >
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tambah</span>
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-2.5">
              {!selectedDay || selectedDay.entries.length === 0 ? (
                <EmptyState
                  icon={CalendarIcon}
                  title="Tidak ada agenda pada tanggal ini"
                  description={
                    canManagePrograms
                      ? 'Klik Tambah di kanan atas atau klik 2x tanggal kalender untuk menjadwalkan kegiatan.'
                      : 'Pilih tanggal lain yang bertanda jadwal atau pengingat.'
                  }
                />
              ) : (
                selectedDay.entries.map((entry) => (
                  <div
                    key={entry.archiveKey}
                    className="space-y-2 rounded-lg border border-border bg-elevated/55 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {entry.isReminder ? <Badge variant="gold">Pengingat</Badge> : null}
                      {entry.isRepeat ? <Badge variant="navy">Berulang</Badge> : null}
                      <span className="text-[11px] text-muted-foreground">{entry.note}</span>
                    </div>
                    <p className="text-xs font-semibold text-foreground">{entry.title}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {entry.programId ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onOpenProgram(entry.programId!)}
                        >
                          Buka di Matriks
                        </Button>
                      ) : null}
                      {canArchiveRadar ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleArchiveAgenda(entry)}
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Arsipkan Agenda</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Next Actions Operasional Aktif</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {nextActionPrograms.length === 0 ? (
                <p className="text-xs text-muted-foreground">Belum ada next action tercatat.</p>
              ) : (
                nextActionPrograms.map((prog) => (
                  <button
                    key={prog.id}
                    type="button"
                    onClick={() => onOpenProgram(prog.id)}
                    className="block w-full rounded-lg border border-border bg-card p-2.5 text-left transition-colors hover:bg-muted/50"
                  >
                    <p className="truncate text-xs font-semibold text-foreground">{prog.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                      {prog.nextAction}
                    </p>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Radar Archive & Historis Done Panel */}
      {!compactMode ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Arsip Agenda Radar &amp; Aturan Historis Done
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Agenda yang diarsipkan manual dapat dipulihkan kapan saja. Program yang seluruh
              cakupan aktifnya berstatus Disetujui / Historis (minimal 1 Historis Done) otomatis
              disembunyikan dari kalender aktif tanpa menghapus baris matriks.
            </p>
          </CardHeader>
          <CardContent>
            {radarArchives.length === 0 ? (
              <p className="text-xs text-muted-foreground">Tidak ada agenda Radar diarsipkan.</p>
            ) : (
              <div className="space-y-2">
                {radarArchives.map((arch) => (
                  <div
                    key={arch.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-elevated/45 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">
                          {arch.reason === 'historis_done' ? 'Historis Done' : 'Arsip Manual'}
                        </Badge>
                        {arch.agendaDate ? (
                          <span className="text-[11px] font-semibold text-foreground tabular-nums">
                            {arch.agendaDate}
                          </span>
                        ) : null}
                        <span className="text-[11px] text-muted-foreground">
                          Diarsipkan: {formatJakartaDateTime(arch.archivedAt)}
                        </span>
                      </div>
                      <p className="truncate text-xs font-semibold text-foreground">
                        {arch.itemTitle}
                      </p>
                    </div>
                    {canArchiveRadar ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleRestoreArchive(arch.archiveKey, arch.itemTitle)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pulihkan ke Radar</span>
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
