import {
  CC_MATRIX_SCOPE_ORDER,
  type CcKpiCode,
  type CcKpiDefinitionRow,
  type CcKpiRegionValue,
  type CcPortfolioCode,
  type CcProgramRecord,
  type CcRegionCode,
  type CcStatusCode,
} from '@/features/command-center/contracts';
import { type CcScopeCode } from '@/lib/auth/rbac';
import { toJakartaDateInputValue } from '@/lib/time/jakarta';

// ----------------------------------------------------------------------------
// 1. Binary Status Semantics & Matrix Progress Roll-up (Preserved Legacy Math)
// ----------------------------------------------------------------------------

export function statusToBinaryCompletion(status: CcStatusCode): 1 | 0 | null {
  if (status === 'na') return null;
  if (status === 'approved' || status === 'legacy') return 1;
  return 0;
}

export function computeProgramProgress(
  program: Pick<CcProgramRecord, 'scopes'>,
  scopeFilter: 'all' | CcScopeCode = 'all',
): {
  applicableCount: number;
  doneCount: number;
  outstandingCount: number;
  progressPercent: number | null;
} {
  const targetScopes =
    scopeFilter === 'all' ? CC_MATRIX_SCOPE_ORDER : ([scopeFilter] as readonly CcScopeCode[]);

  let applicableCount = 0;
  let doneCount = 0;
  for (const code of targetScopes) {
    const bit = statusToBinaryCompletion(program.scopes[code].status);
    if (bit === null) continue;
    applicableCount += 1;
    if (bit === 1) doneCount += 1;
  }

  return {
    applicableCount,
    doneCount,
    outstandingCount: applicableCount - doneCount,
    progressPercent: applicableCount > 0 ? Math.round((doneCount / applicableCount) * 100) : null,
  };
}

// ----------------------------------------------------------------------------
// 2. Executive Scorecard (Preserved: Checklist Execution Rate, NOT Business KPI)
// ----------------------------------------------------------------------------

export interface ExecutiveScorecardSummary {
  trackedItems: number;
  checkedCount: number;
  totalChecklist: number;
  outstandingCount: number;
  followupItemsCount: number;
  executionRatePct: number;
}

export function computeExecutiveScorecard(
  programs: readonly CcProgramRecord[],
  scopeFilter: 'all' | CcScopeCode = 'all',
): ExecutiveScorecardSummary {
  const active = programs.filter((p) => !p.archivedAt);
  let checkedCount = 0;
  let totalChecklist = 0;
  let followupItemsCount = 0;

  for (const prog of active) {
    const progStats = computeProgramProgress(prog, scopeFilter);
    checkedCount += progStats.doneCount;
    totalChecklist += progStats.applicableCount;
    if (progStats.outstandingCount > 0) {
      followupItemsCount += 1;
    }
  }

  const outstandingCount = totalChecklist - checkedCount;
  const executionRatePct =
    totalChecklist > 0 ? Number(((checkedCount / totalChecklist) * 100).toFixed(1)) : 0;

  return {
    trackedItems: active.length,
    checkedCount,
    totalChecklist,
    outstandingCount,
    followupItemsCount,
    executionRatePct,
  };
}

// ----------------------------------------------------------------------------
// 3. Priority Alerts (Preserved Legacy Ordering & Independent Filter Overrides)
// ----------------------------------------------------------------------------

export interface PriorityAlertItem {
  programId: string;
  title: string;
  portfolioCode: CcPortfolioCode;
  portfolioName: string;
  outstandingScopes: CcScopeCode[];
  outstandingCount: number;
  priorityRank: number;
}

export function computePriorityAlerts(
  programs: readonly CcProgramRecord[],
  options: {
    scopeFilter?: 'all' | CcScopeCode;
    portfolioFilter?: 'all' | CcPortfolioCode;
  } = {},
): PriorityAlertItem[] {
  const scopeFilter = options.scopeFilter ?? 'all';
  const portfolioFilter = options.portfolioFilter ?? 'all';
  const targetScopes =
    scopeFilter === 'all' ? CC_MATRIX_SCOPE_ORDER : ([scopeFilter] as readonly CcScopeCode[]);

  const alerts: PriorityAlertItem[] = [];

  for (const prog of programs) {
    if (prog.archivedAt) continue;
    if (portfolioFilter !== 'all' && prog.portfolioCode !== portfolioFilter) continue;

    const outstandingScopes: CcScopeCode[] = [];
    for (const code of targetScopes) {
      const bit = statusToBinaryCompletion(prog.scopes[code].status);
      if (bit === 0) {
        outstandingScopes.push(code);
      }
    }

    if (outstandingScopes.length > 0) {
      alerts.push({
        programId: prog.id,
        title: prog.title,
        portfolioCode: prog.portfolioCode,
        portfolioName: prog.portfolioName,
        outstandingScopes,
        outstandingCount: outstandingScopes.length,
        priorityRank: prog.priorityRank,
      });
    }
  }

  return alerts.sort(
    (a, b) => b.outstandingCount - a.outstandingCount || a.priorityRank - b.priorityRank,
  );
}

// ----------------------------------------------------------------------------
// 4. Performance Monitor KPIs (Preserved Legacy Math & Dense Ranking)
// ----------------------------------------------------------------------------

export interface ComputedKpiRegionMetric extends CcKpiRegionValue {
  achievementPct: number | null;
  rank: number | null;
  isTargetMet: boolean | null;
}

export interface ComputedKpiCard {
  code: CcKpiCode;
  name: string;
  programId: string | null;
  unit: 'count' | 'percent';
  areaAggregation: 'target_ratio' | 'unweighted_mean';
  regions: ComputedKpiRegionMetric[];
  areaActualTotal: number | null;
  areaTargetTotal: number | null;
  areaAchievementPct: number | null;
  isAreaTargetMet: boolean | null;
}

/** Legacy dense/competition rank: 1 + count(y > x). */
export function computeCompetitionRanks(
  values: ReadonlyArray<number | null>,
): Array<number | null> {
  return values.map((val) => {
    if (val === null || !Number.isFinite(val)) return null;
    let ahead = 0;
    for (const other of values) {
      if (other !== null && Number.isFinite(other) && other > val) {
        ahead += 1;
      }
    }
    return 1 + ahead;
  });
}

/** Legacy unweighted 3-region arithmetic mean (`areaAverage`), NOT weighted HO ratio. */
export function computeUnweightedRegionalMean(values: readonly number[]): number | null {
  if (values.length !== 3 || values.some((v) => !Number.isFinite(v))) {
    return null;
  }
  return (values[0]! + values[1]! + values[2]!) / 3;
}

export function computePerformanceMonitor(
  definitions: readonly CcKpiDefinitionRow[],
  observationsByKpi: Readonly<Record<string, readonly CcKpiRegionValue[]>>,
): ComputedKpiCard[] {
  const sortedDefs = [...definitions].sort((a, b) => a.displayOrder - b.displayOrder);
  const regionOrder: Record<CcRegionCode, number> = {
    JABAR_JUARA: 0,
    JATENG_DIY: 1,
    KALIMANTAN: 2,
  };

  return sortedDefs.map((def) => {
    const rawRegions = [...(observationsByKpi[def.code] ?? [])].sort(
      (a, b) => regionOrder[a.regionCode] - regionOrder[b.regionCode],
    );

    const pcts = rawRegions.map((reg) => {
      if (def.areaAggregation === 'target_ratio') {
        if (!reg.targetValue || reg.targetValue <= 0) return null;
        return (reg.actualValue / reg.targetValue) * 100;
      }
      return reg.actualValue;
    });

    const ranks = computeCompetitionRanks(pcts);

    const regions: ComputedKpiRegionMetric[] = rawRegions.map((reg, idx) => {
      const pct = pcts[idx] ?? null;
      return {
        ...reg,
        achievementPct: pct !== null ? Number(pct.toFixed(2)) : null,
        rank: ranks[idx] ?? null,
        isTargetMet:
          def.areaAggregation === 'target_ratio' && reg.targetValue !== null
            ? reg.actualValue >= reg.targetValue
            : null,
      };
    });

    if (def.areaAggregation === 'target_ratio') {
      const areaActualTotal = rawRegions.reduce((acc, r) => acc + r.actualValue, 0);
      const allHaveTargets =
        rawRegions.length === 3 && rawRegions.every((r) => (r.targetValue ?? 0) > 0);
      const areaTargetTotal = allHaveTargets
        ? rawRegions.reduce((acc, r) => acc + (r.targetValue ?? 0), 0)
        : null;
      const areaPct =
        areaTargetTotal && areaTargetTotal > 0 ? (areaActualTotal / areaTargetTotal) * 100 : null;

      return {
        code: def.code,
        name: def.name,
        programId: def.programId,
        unit: def.unit,
        areaAggregation: def.areaAggregation,
        regions,
        areaActualTotal,
        areaTargetTotal,
        areaAchievementPct: areaPct !== null ? Number(areaPct.toFixed(2)) : null,
        isAreaTargetMet: areaTargetTotal !== null ? areaActualTotal >= areaTargetTotal : null,
      };
    }

    const mean = computeUnweightedRegionalMean(rawRegions.map((r) => r.actualValue));
    return {
      code: def.code,
      name: def.name,
      programId: def.programId,
      unit: def.unit,
      areaAggregation: def.areaAggregation,
      regions,
      areaActualTotal: null,
      areaTargetTotal: null,
      areaAchievementPct: mean !== null ? Number(mean.toFixed(2)) : null,
      isAreaTargetMet: null,
    };
  });
}

// ----------------------------------------------------------------------------
// 5. Deadline Radar: SKB 3 Menteri Holidays (2026–2027), Recurrence & Auto-Archive
// ----------------------------------------------------------------------------

const NATIONAL_HOLIDAYS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  '2026': {
    '01-01': 'Tahun Baru Masehi',
    '01-16': 'Isra Mikraj Nabi Muhammad SAW',
    '02-17': 'Tahun Baru Imlek',
    '03-19': 'Hari Suci Nyepi',
    '03-21': 'Hari Raya Idulfitri',
    '03-22': 'Hari Raya Idulfitri',
    '04-03': 'Wafat Yesus Kristus',
    '04-05': 'Paskah',
    '05-01': 'Hari Buruh Internasional',
    '05-14': 'Kenaikan Yesus Kristus',
    '05-27': 'Hari Raya Iduladha',
    '05-31': 'Hari Raya Waisak',
    '06-01': 'Hari Lahir Pancasila',
    '06-16': 'Tahun Baru Islam',
    '08-17': 'Hari Kemerdekaan RI',
    '08-25': 'Maulid Nabi Muhammad SAW',
    '12-25': 'Hari Natal',
  },
  '2027': {
    '01-01': 'Tahun Baru Masehi',
    '01-05': 'Isra Mikraj Nabi Muhammad SAW',
    '02-06': 'Tahun Baru Imlek',
    '03-08': 'Hari Suci Nyepi',
    '03-10': 'Hari Raya Idulfitri',
    '03-11': 'Hari Raya Idulfitri',
    '03-26': 'Wafat Yesus Kristus',
    '03-28': 'Paskah',
    '05-01': 'Hari Buruh Internasional',
    '05-06': 'Kenaikan Yesus Kristus',
    '05-17': 'Hari Raya Iduladha',
    '05-20': 'Hari Raya Waisak',
    '06-01': 'Hari Lahir Pancasila',
    '06-06': 'Tahun Baru Islam',
    '08-15': 'Maulid Nabi Muhammad SAW',
    '08-17': 'Hari Kemerdekaan RI',
    '12-25': 'Hari Natal',
    '12-26': 'Isra Mikraj Nabi Muhammad SAW',
  },
};

const COLLECTIVE_LEAVE: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  '2026': {
    '02-16': 'Tahun Baru Imlek',
    '03-18': 'Hari Suci Nyepi',
    '03-20': 'Hari Raya Idulfitri',
    '03-23': 'Hari Raya Idulfitri',
    '03-24': 'Hari Raya Idulfitri',
    '05-15': 'Kenaikan Yesus Kristus',
    '05-28': 'Hari Raya Iduladha',
    '12-24': 'Hari Natal',
  },
  '2027': {
    '02-05': 'Tahun Baru Imlek',
    '03-09': 'Hari Raya Idulfitri',
    '03-12': 'Hari Raya Idulfitri',
    '03-15': 'Hari Raya Idulfitri',
    '03-25': 'Wafat Yesus Kristus',
    '05-18': 'Hari Raya Iduladha',
    '05-19': 'Hari Raya Waisak',
    '12-24': 'Hari Natal',
  },
};

export function parseIsoDateParts(
  iso: string,
): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function addIsoDays(iso: string, deltaDays: number): string {
  const parts = parseIsoDateParts(iso);
  if (!parts) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function getRadarHolidayInfo(iso: string): {
  national: string | null;
  collectiveLeave: string | null;
  weekend: string | null;
  labels: string[];
  hasHolidayDataset: boolean;
} {
  const parts = parseIsoDateParts(iso);
  if (!parts) {
    return {
      national: null,
      collectiveLeave: null,
      weekend: null,
      labels: [],
      hasHolidayDataset: false,
    };
  }
  const yearKey = String(parts.year);
  const mdKey = `${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
  const dow = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  const national = NATIONAL_HOLIDAYS[yearKey]?.[mdKey] ?? null;
  const collectiveLeave = COLLECTIVE_LEAVE[yearKey]?.[mdKey] ?? null;
  const weekend = dow === 0 ? 'Minggu' : dow === 6 ? 'Sabtu' : null;
  const labels: string[] = [];
  if (national) labels.push(`Libur nasional: ${national}`);
  if (collectiveLeave) labels.push(`Cuti bersama: ${collectiveLeave}`);
  if (weekend) labels.push(`Akhir pekan: ${weekend}`);

  return {
    national,
    collectiveLeave,
    weekend,
    labels,
    hasHolidayDataset: Boolean(NATIONAL_HOLIDAYS[yearKey]),
  };
}

/** Exact legacy recurrence matcher (`baselineOccurs`) with monthly end-of-month clamping. */
export function isScheduleOccurringOnDate(
  deadlineDate: string | null,
  repeat: 'none' | 'daily' | 'weekly' | 'monthly',
  untilDate: string | null,
  targetIso: string,
): boolean {
  if (!deadlineDate) return false;
  if (targetIso < deadlineDate) return false;
  if (untilDate && targetIso > untilDate) return false;

  const start = parseIsoDateParts(deadlineDate);
  const target = parseIsoDateParts(targetIso);
  if (!start || !target) return false;

  if (repeat === 'daily') return true;
  if (repeat === 'weekly') {
    const startUtc = Date.UTC(start.year, start.month - 1, start.day);
    const targetUtc = Date.UTC(target.year, target.month - 1, target.day);
    return Math.round((targetUtc - startUtc) / 86_400_000) % 7 === 0;
  }
  if (repeat === 'monthly') {
    const lastDayInTargetMonth = new Date(Date.UTC(target.year, target.month, 0)).getUTCDate();
    return target.day === Math.min(start.day, lastDayInTargetMonth);
  }
  return targetIso === deadlineDate;
}

/** Matches legacy `baselineRadarDone`: auto-archives only when ALL linked active items are done AND >=1 uses `legacy` (`Historis Done`). */
export function shouldAutoArchiveHistorisDone(linkedPrograms: readonly CcProgramRecord[]): boolean {
  if (linkedPrograms.length === 0) return false;
  let hasLegacy = false;
  for (const prog of linkedPrograms) {
    if (prog.archivedAt) return false;
    let applicable = 0;
    for (const code of CC_MATRIX_SCOPE_ORDER) {
      const status = prog.scopes[code].status;
      if (status === 'na') continue;
      applicable += 1;
      if (status === 'legacy') {
        hasLegacy = true;
      } else if (status !== 'approved') {
        return false;
      }
    }
    if (applicable === 0) return false;
  }
  return hasLegacy;
}

export interface RadarAgendaEntry {
  archiveKey: string;
  programId: string | null;
  title: string;
  note: string;
  isoDate: string;
  kind: 'event' | 'rule';
  isRepeat: boolean;
  isReminder: boolean;
}

export function buildRadarPeriodEntries(
  programs: readonly CcProgramRecord[],
  options: {
    anchorIso?: string;
    mode?: 'week' | 'month';
    archivedKeys?: ReadonlySet<string>;
  } = {},
): {
  todayIso: string;
  anchorIso: string;
  dates: Array<{
    iso: string;
    holiday: ReturnType<typeof getRadarHolidayInfo>;
    entries: RadarAgendaEntry[];
  }>;
} {
  const todayIso = toJakartaDateInputValue(new Date());
  const anchorIso = parseIsoDateParts(options.anchorIso ?? '') ? options.anchorIso! : todayIso;
  const mode = options.mode ?? 'month';
  const archivedKeys = options.archivedKeys ?? new Set<string>();
  const anchorParts = parseIsoDateParts(anchorIso)!;

  const rangeIsos: string[] = [];
  if (mode === 'week') {
    const dow = new Date(
      Date.UTC(anchorParts.year, anchorParts.month - 1, anchorParts.day),
    ).getUTCDay();
    const mondayOffset = -((dow + 6) % 7);
    const mondayIso = addIsoDays(anchorIso, mondayOffset);
    for (let i = 0; i < 7; i += 1) {
      rangeIsos.push(addIsoDays(mondayIso, i));
    }
  } else {
    const daysInMonth = new Date(Date.UTC(anchorParts.year, anchorParts.month, 0)).getUTCDate();
    for (let d = 1; d <= daysInMonth; d += 1) {
      rangeIsos.push(
        `${anchorParts.year}-${String(anchorParts.month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      );
    }
  }

  const activePrograms = programs.filter((p) => !p.archivedAt);

  const dates = rangeIsos.map((iso) => {
    const holiday = getRadarHolidayInfo(iso);
    const entries: RadarAgendaEntry[] = [];
    const seenKeys = new Set<string>();

    for (const prog of activePrograms) {
      const archiveKey = `event|${iso}|${prog.id}`;
      const autoHistoris = shouldAutoArchiveHistorisDone([prog]);
      if (archivedKeys.has(archiveKey) || autoHistoris) {
        continue;
      }

      const timeNote = prog.scheduleTimeWib ? ` · ${prog.scheduleTimeWib} WIB` : '';
      const repeatLabel =
        prog.scheduleRepeat === 'daily'
          ? 'Harian'
          : prog.scheduleRepeat === 'weekly'
            ? 'Mingguan'
            : prog.scheduleRepeat === 'monthly'
              ? 'Bulanan'
              : 'Deadline';

      if (
        isScheduleOccurringOnDate(prog.deadlineDate, prog.scheduleRepeat, prog.scheduleUntil, iso)
      ) {
        seenKeys.add(archiveKey);
        entries.push({
          archiveKey,
          programId: prog.id,
          title: prog.title,
          note: `${repeatLabel}${timeNote}`,
          isoDate: iso,
          kind: 'event',
          isRepeat: prog.scheduleRepeat !== 'none',
          isReminder: prog.scheduleReminder === '0',
        });
      }

      if (prog.scheduleReminder !== 'off' && prog.scheduleReminder !== '0') {
        const daysBefore = Number(prog.scheduleReminder);
        const upcomingIso = addIsoDays(iso, daysBefore);
        if (
          isScheduleOccurringOnDate(
            prog.deadlineDate,
            prog.scheduleRepeat,
            prog.scheduleUntil,
            upcomingIso,
          )
        ) {
          const remKey = `reminder|${iso}|${prog.id}|h-${daysBefore}`;
          if (!archivedKeys.has(remKey) && !seenKeys.has(remKey)) {
            seenKeys.add(remKey);
            entries.push({
              archiveKey: remKey,
              programId: prog.id,
              title: prog.title,
              note: `Pengingat H-${daysBefore} · ${upcomingIso}${timeNote}`,
              isoDate: iso,
              kind: 'event',
              isRepeat: false,
              isReminder: true,
            });
          }
        }
      }
    }

    return { iso, holiday, entries };
  });

  return { todayIso, anchorIso, dates };
}
