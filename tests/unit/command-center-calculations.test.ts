import { describe, expect, it } from 'vitest';

import {
  buildRadarPeriodEntries,
  computeCompetitionRanks,
  computeExecutiveScorecard,
  computePerformanceMonitor,
  computePriorityAlerts,
  computeProgramProgress,
  computeUnweightedRegionalMean,
  getRadarHolidayInfo,
  isScheduleOccurringOnDate,
  shouldAutoArchiveHistorisDone,
} from '@/features/command-center/calculations';
import {
  type CcKpiDefinitionRow,
  type CcKpiRegionValue,
  type CcProgramRecord,
  type CcStatusCode,
} from '@/features/command-center/contracts';
import { type CcScopeCode } from '@/lib/auth/rbac';

function makeProgram(
  id: string,
  title: string,
  statuses: Partial<Record<CcScopeCode, CcStatusCode>>,
  overrides: Partial<CcProgramRecord> = {},
): CcProgramRecord {
  const mkScope = (scopeCode: CcScopeCode) => ({
    id: `${id}-${scopeCode}`,
    programId: id,
    scopeCode,
    regionId: null,
    assignedPicUserId: null,
    status: statuses[scopeCode] ?? 'na',
    statusNote: '',
    evidenceRef: '',
    hoResult: '',
    version: 1,
    updatedBy: null,
    updatedAt: '2026-12-16T00:00:00Z',
  });

  return {
    id,
    portfolioCode: 'hnw',
    portfolioName: 'HNW / Mandatory HO',
    externalCollabId: null,
    importKey: null,
    title,
    originalTitle: title,
    deadlineLabel: 'Belum tercantum',
    deadlineDate: null,
    rhythmLabel: '',
    scheduleRepeat: 'none',
    scheduleTimeWib: null,
    scheduleReminder: 'off',
    scheduleUntil: null,
    routineKey: null,
    notes: '',
    nextAction: '',
    picName: '',
    targetSummary: '',
    priorityRank: 0,
    isKpiProtected: false,
    hoNotes: '',
    hoAction: '',
    hoPic: '',
    hoTarget: '',
    hoSource: '',
    hoUpdatedAt: null,
    archivedAt: null,
    version: 1,
    scopes: {
      JABAR_JUARA: mkScope('JABAR_JUARA'),
      JATENG_DIY: mkScope('JATENG_DIY'),
      KALIMANTAN: mkScope('KALIMANTAN'),
      BUDDY: mkScope('BUDDY'),
      AREA_3: mkScope('AREA_3'),
    },
    ...overrides,
  };
}

describe('Command Center KPI parity & operational calculations', () => {
  it('preserves exact legacy Area 3 KPI formulas and competition ranks', () => {
    const defs: CcKpiDefinitionRow[] = [
      {
        id: 'kpi-margin',
        code: 'pre_eligible_margin',
        name: 'Pre Eligible Margin',
        programId: 'p-margin',
        unit: 'count',
        areaAggregation: 'target_ratio',
        defaultTarget: 5,
        displayOrder: 1,
      },
      {
        id: 'kpi-mass',
        code: 'mass_to_pareto',
        name: 'Mass to Pareto',
        programId: 'p-mass',
        unit: 'percent',
        areaAggregation: 'unweighted_mean',
        defaultTarget: null,
        displayOrder: 2,
      },
      {
        id: 'kpi-dormant',
        code: 'dormant_activation',
        name: 'Dormant Activation',
        programId: 'p-dormant',
        unit: 'percent',
        areaAggregation: 'unweighted_mean',
        defaultTarget: null,
        displayOrder: 3,
      },
      {
        id: 'kpi-daytrade',
        code: 'daytrade',
        name: 'DayTrade',
        programId: 'p-daytrade',
        unit: 'percent',
        areaAggregation: 'unweighted_mean',
        defaultTarget: null,
        displayOrder: 4,
      },
    ];

    const mkObs = (
      regionCode: CcKpiRegionValue['regionCode'],
      actualValue: number,
      targetValue: number | null = null,
    ): CcKpiRegionValue => ({
      regionId: `reg-${regionCode}`,
      regionCode,
      regionName: regionCode,
      actualValue,
      targetValue,
      sourceKind: 'seed',
      sourceNote: '',
      observationVersion: 1,
      targetVersion: targetValue ? 1 : null,
      updatedAt: '2026-12-16T00:00:00Z',
    });

    const cards = computePerformanceMonitor(defs, {
      pre_eligible_margin: [
        mkObs('JABAR_JUARA', 9, 5),
        mkObs('JATENG_DIY', 4, 5),
        mkObs('KALIMANTAN', 6, 5),
      ],
      mass_to_pareto: [
        mkObs('JABAR_JUARA', 100),
        mkObs('JATENG_DIY', 75),
        mkObs('KALIMANTAN', 100),
      ],
      dormant_activation: [
        mkObs('JABAR_JUARA', 30.0),
        mkObs('JATENG_DIY', 5.2),
        mkObs('KALIMANTAN', 46.7),
      ],
      daytrade: [mkObs('JABAR_JUARA', 58.2), mkObs('JATENG_DIY', 83.2), mkObs('KALIMANTAN', 76.3)],
    });

    // Pre Eligible Margin: sum(actual) / sum(target) * 100% = 19 / 15 * 100 = 126.67%
    const margin = cards[0]!;
    expect(margin.areaActualTotal).toBe(19);
    expect(margin.areaTargetTotal).toBe(15);
    expect(margin.areaAchievementPct).toBe(126.67);
    expect(margin.isAreaTargetMet).toBe(true);
    expect(margin.regions.map((r) => r.rank)).toEqual([1, 3, 2]);
    expect(margin.regions.map((r) => r.isTargetMet)).toEqual([true, false, true]);

    // Mass to Pareto: unweighted mean (100 + 75 + 100) / 3 = 91.67%, tied ranks [1, 3, 1]
    const mass = cards[1]!;
    expect(mass.areaAchievementPct).toBe(91.67);
    expect(mass.regions.map((r) => r.rank)).toEqual([1, 3, 1]);

    // Dormant Activation: (30.0 + 5.2 + 46.7) / 3 = 27.3%
    expect(cards[2]!.areaAchievementPct).toBe(27.3);

    // DayTrade: (58.2 + 83.2 + 76.3) / 3 = 72.57%
    expect(cards[3]!.areaAchievementPct).toBe(72.57);

    expect(computeCompetitionRanks([100, 100, 75])).toEqual([1, 1, 3]);
    expect(computeUnweightedRegionalMean([10, 20])).toBeNull();
  });

  it('computes matrix progress, executive scorecard, and priority alerts identically to legacy rules', () => {
    const programs = [
      makeProgram(
        'p1',
        'Program A',
        { JABAR_JUARA: 'approved', JATENG_DIY: 'open', KALIMANTAN: 'revision', BUDDY: 'na' },
        { priorityRank: 1 },
      ),
      makeProgram(
        'p2',
        'Program B',
        { JABAR_JUARA: 'legacy', JATENG_DIY: 'pending', KALIMANTAN: 'open', AREA_3: 'open' },
        { portfolioCode: 'trader', portfolioName: 'Trader Community', priorityRank: 0 },
      ),
      makeProgram(
        'p3',
        'Archived Program',
        { JABAR_JUARA: 'open' },
        { archivedAt: '2026-12-01T00:00:00Z' },
      ),
    ];

    expect(computeProgramProgress(programs[0]!)).toEqual({
      applicableCount: 3,
      doneCount: 1,
      outstandingCount: 2,
      progressPercent: 33,
    });

    // Scorecard excludes archived programs
    const scorecard = computeExecutiveScorecard(programs, 'all');
    expect(scorecard).toEqual({
      trackedItems: 2,
      checkedCount: 2,
      totalChecklist: 7,
      outstandingCount: 5,
      followupItemsCount: 2,
      executionRatePct: 28.6,
    });

    // Alerts sorted by outstandingCount DESC then priorityRank ASC
    const alerts = computePriorityAlerts(programs);
    expect(alerts.map((a) => [a.programId, a.outstandingCount])).toEqual([
      ['p2', 3],
      ['p1', 2],
    ]);

    // Independent portfolio filter on Alerts
    const traderAlerts = computePriorityAlerts(programs, { portfolioFilter: 'trader' });
    expect(traderAlerts.map((a) => a.programId)).toEqual(['p2']);
  });

  it('evaluates Deadline Radar recurrence, month-end clamping, SKB 3 Menteri holidays, H-n reminders, and Historis Done auto-archive', () => {
    expect(isScheduleOccurringOnDate('2026-01-31', 'monthly', null, '2026-02-28')).toBe(true);
    expect(isScheduleOccurringOnDate('2026-01-31', 'monthly', '2026-02-20', '2026-02-28')).toBe(
      false,
    );
    expect(isScheduleOccurringOnDate('2026-12-01', 'weekly', null, '2026-12-15')).toBe(true);
    expect(isScheduleOccurringOnDate('2026-12-01', 'weekly', null, '2026-12-16')).toBe(false);

    const christmas = getRadarHolidayInfo('2026-12-25');
    expect(christmas.national).toBe('Hari Natal');
    expect(getRadarHolidayInfo('2026-12-24').collectiveLeave).toBe('Hari Natal');

    const legacyProg = makeProgram('p-leg', 'Legacy Done', {
      JABAR_JUARA: 'legacy',
      JATENG_DIY: 'approved',
    });
    const approvedOnlyProg = makeProgram('p-apr', 'Approved Only', {
      JABAR_JUARA: 'approved',
    });
    expect(shouldAutoArchiveHistorisDone([legacyProg])).toBe(true);
    expect(shouldAutoArchiveHistorisDone([approvedOnlyProg])).toBe(false);

    const recurringProg = makeProgram(
      'p-rec',
      'Weekly Sync',
      { AREA_3: 'open' },
      {
        deadlineDate: '2026-12-15',
        scheduleRepeat: 'weekly',
        scheduleTimeWib: '09:00',
        scheduleReminder: '1',
      },
    );

    const radar = buildRadarPeriodEntries([recurringProg, legacyProg], {
      anchorIso: '2026-12-15',
      mode: 'week',
    });

    const dec14 = radar.dates.find((d) => d.iso === '2026-12-14');
    const dec15 = radar.dates.find((d) => d.iso === '2026-12-15');
    expect(dec14?.entries.some((e) => e.isReminder && e.note.includes('Pengingat H-1'))).toBe(true);
    expect(
      dec15?.entries.some((e) => e.programId === 'p-rec' && e.note.includes('09:00 WIB')),
    ).toBe(true);
    // Legacy-done item is auto-archived from Radar entries
    expect(radar.dates.flatMap((d) => d.entries).some((e) => e.programId === 'p-leg')).toBe(false);
  });
});
