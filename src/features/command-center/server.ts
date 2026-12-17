import {
  buildRadarPeriodEntries,
  computeExecutiveScorecard,
  computePerformanceMonitor,
  computePriorityAlerts,
  computeProgramProgress,
  type ComputedKpiCard,
  type ExecutiveScorecardSummary,
  type PriorityAlertItem,
} from '@/features/command-center/calculations';
import {
  type CcKpiCode,
  type CcKpiDefinitionRow,
  type CcKpiRegionValue,
  type CcPortfolioCode,
  type CcProgramRecord,
  type CcProgramScopeRow,
  type CcRegionCode,
  type CcStatusCode,
} from '@/features/command-center/contracts';
import {
  type AuthorizedUser,
  canEditCommandCenterKpiRegion,
  canEditCommandCenterScope,
  canManageCommandCenter,
  canViewCommandCenter,
  type CcAccessLevel,
  type CcScopeCode,
  isManagementOnlyUser,
  resolveCommandCenterAccessLevel,
  type RoleCode,
} from '@/lib/auth/rbac';
import { createSupabaseServerClient } from '@/lib/supabase/server';

interface RawProgramDbRow {
  id: string;
  external_collab_id: string | null;
  import_key: string | null;
  title: string;
  original_title: string | null;
  deadline_label: string;
  deadline_date: string | null;
  rhythm_label: string;
  schedule_repeat: 'none' | 'daily' | 'weekly' | 'monthly';
  schedule_time_wib: string | null;
  schedule_reminder: 'off' | '0' | '1' | '3' | '7';
  schedule_until: string | null;
  routine_key: string | null;
  notes: string;
  next_action: string;
  pic_name: string;
  target_summary: string;
  priority_rank: number;
  is_kpi_protected: boolean;
  ho_notes: string;
  ho_action: string;
  ho_pic: string;
  ho_target: string;
  ho_source: string;
  ho_updated_at: string | null;
  archived_at: string | null;
  version: number;
  cc_portfolios: { code: string; name: string } | Array<{ code: string; name: string }> | null;
  cc_program_scopes: Array<{
    id: string;
    program_id: string;
    scope_code: CcScopeCode;
    region_id: string | null;
    assigned_pic_user_id: string | null;
    status: CcStatusCode;
    status_note: string;
    evidence_ref: string;
    ho_result: string;
    version: number;
    updated_by: string | null;
    updated_at: string;
  }>;
}

interface RawKpiDefDbRow {
  id: string;
  code: CcKpiCode;
  name: string;
  program_id: string | null;
  unit: 'count' | 'percent';
  area_aggregation: 'target_ratio' | 'unweighted_mean';
  default_target: number | null;
  display_order: number;
}

interface RawKpiObsDbRow {
  kpi_id: string;
  region_id: string;
  actual_value: number;
  source_kind: 'seed' | 'manual' | 'ho_verified';
  source_note: string;
  version: number;
  updated_at: string;
  regions:
    | { id: string; code: CcRegionCode; name: string }
    | Array<{ id: string; code: CcRegionCode; name: string }>
    | null;
}

interface RawKpiTargetDbRow {
  kpi_id: string;
  region_id: string;
  target_value: number;
  version: number;
}

function extractOne<T>(val: T | T[] | null): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function mapRawProgram(row: RawProgramDbRow): CcProgramRecord {
  const portfolio = extractOne(row.cc_portfolios);
  const emptyScope = (scopeCode: CcScopeCode): CcProgramScopeRow => ({
    id: '',
    programId: row.id,
    scopeCode,
    regionId: null,
    assignedPicUserId: null,
    status: 'na',
    statusNote: '',
    evidenceRef: '',
    hoResult: '',
    version: 1,
    updatedBy: null,
    updatedAt: '',
  });

  const scopes: Record<CcScopeCode, CcProgramScopeRow> = {
    JABAR_JUARA: emptyScope('JABAR_JUARA'),
    JATENG_DIY: emptyScope('JATENG_DIY'),
    KALIMANTAN: emptyScope('KALIMANTAN'),
    BUDDY: emptyScope('BUDDY'),
    AREA_3: emptyScope('AREA_3'),
  };

  for (const s of row.cc_program_scopes ?? []) {
    scopes[s.scope_code] = {
      id: s.id,
      programId: s.program_id,
      scopeCode: s.scope_code,
      regionId: s.region_id,
      assignedPicUserId: s.assigned_pic_user_id,
      status: s.status,
      statusNote: s.status_note,
      evidenceRef: s.evidence_ref,
      hoResult: s.ho_result,
      version: s.version,
      updatedBy: s.updated_by,
      updatedAt: s.updated_at,
    };
  }

  return {
    id: row.id,
    portfolioCode: (portfolio?.code as CcPortfolioCode) ?? 'hnw',
    portfolioName: portfolio?.name ?? 'HNW / Mandatory HO',
    externalCollabId: row.external_collab_id,
    importKey: row.import_key,
    title: row.title,
    originalTitle: row.original_title,
    deadlineLabel: row.deadline_label,
    deadlineDate: row.deadline_date,
    rhythmLabel: row.rhythm_label,
    scheduleRepeat: row.schedule_repeat,
    scheduleTimeWib: row.schedule_time_wib,
    scheduleReminder: row.schedule_reminder,
    scheduleUntil: row.schedule_until,
    routineKey: row.routine_key,
    notes: row.notes,
    nextAction: row.next_action,
    picName: row.pic_name,
    targetSummary: row.target_summary,
    priorityRank: row.priority_rank,
    isKpiProtected: row.is_kpi_protected,
    hoNotes: row.ho_notes,
    hoAction: row.ho_action,
    hoPic: row.ho_pic,
    hoTarget: row.ho_target,
    hoSource: row.ho_source,
    hoUpdatedAt: row.ho_updated_at,
    archivedAt: row.archived_at,
    version: row.version,
    scopes,
  };
}

export interface CommandCenterSnapshotRow {
  id: string;
  periodMonth: string;
  captureMode: 'manual' | 'auto_eom' | 'ho_sync';
  note: string;
  snapshotPayload: unknown;
  capturedAt: string;
}

export interface CcRadarArchiveRow {
  id: string;
  archiveKey: string;
  programId: string | null;
  itemTitle: string;
  agendaDate: string | null;
  archiveKind: 'event' | 'rule';
  reason: 'manual' | 'historis_done';
  archivedAt: string;
}

export interface CcWorkspacePreferenceRow {
  id: string;
  presetType: 'priority_workspace' | 'matrix_filter' | 'radar_view' | 'ui_shell';
  name: string;
  config: Record<string, unknown>;
  isDefault: boolean;
  updatedAt: string;
}

export interface CcEvidenceReferenceRow {
  id: string;
  programId: string;
  scopeCode: CcScopeCode | null;
  evidenceKind: 'status_evidence' | 'ho_sync_ref';
  referenceLabel: string;
  referenceNote: string;
  sourceType: string;
  createdAt: string;
}

export interface CcAdminDirectoryUser {
  id: string;
  fullName: string;
  email: string;
  employeeCode: string;
  regionName: string | null;
  roleCodes: RoleCode[];
  ccPermissions: Array<{
    id: string;
    accessLevel: 'viewer' | 'pic' | 'manager';
    regionId: string | null;
    regionCode: string | null;
    allowAreaScope: boolean;
    allowBuddyScope: boolean;
    isActive: boolean;
  }>;
}

export interface CcAdminDirectoryData {
  regions: Array<{ id: string; code: CcRegionCode; name: string }>;
  users: CcAdminDirectoryUser[];
}

export interface CommandCenterOverviewData {
  programs: CcProgramRecord[];
  archivedPrograms: CcProgramRecord[];
  scorecard: ExecutiveScorecardSummary;
  alerts: PriorityAlertItem[];
  kpis: ComputedKpiCard[];
  snapshots: CommandCenterSnapshotRow[];
  radar: ReturnType<typeof buildRadarPeriodEntries>;
  radarArchives: CcRadarArchiveRow[];
  workspacePreferences: CcWorkspacePreferenceRow[];
  evidenceReferences: CcEvidenceReferenceRow[];
  adminDirectory: CcAdminDirectoryData | null;
  capabilities: {
    accessLevel: CcAccessLevel;
    isManagementOnly: boolean;
    viewerName: string;
    viewerCode: string;
    canManagePrograms: boolean;
    canEditTargets: boolean;
    editableKpiRegionIds: string[];
    editableScopesByProgram: Record<string, CcScopeCode[]>;
  };
}

export async function getCommandCenterOverview(
  user: AuthorizedUser,
  options: {
    anchorIso?: string;
    radarMode?: 'week' | 'month';
    scopeFilter?: 'all' | CcScopeCode;
    portfolioFilter?: 'all' | CcPortfolioCode;
  } = {},
): Promise<{ data: CommandCenterOverviewData | null; error: string | null }> {
  if (!canViewCommandCenter(user)) {
    return { data: null, error: 'Anda tidak memiliki izin mengakses Command Center.' };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const isAdminManager = canManageCommandCenter(user);

    const [
      { data: programRows, error: progErr },
      { data: kpiDefs, error: defErr },
      { data: kpiObs, error: obsErr },
      { data: kpiTargets, error: tgtErr },
      { data: snapshots, error: snapErr },
      { data: radarArchives, error: radErr },
      { data: prefRows, error: prefErr },
      { data: evidenceRows, error: evErr },
    ] = await Promise.all([
      supabase
        .from('cc_programs')
        .select(
          `
          id, external_collab_id, import_key, title, original_title,
          deadline_label, deadline_date, rhythm_label, schedule_repeat,
          schedule_time_wib, schedule_reminder, schedule_until, routine_key,
          notes, next_action, pic_name, target_summary, priority_rank,
          is_kpi_protected, ho_notes, ho_action, ho_pic, ho_target,
          ho_source, ho_updated_at, archived_at, version,
          cc_portfolios(code, name),
          cc_program_scopes(
            id, program_id, scope_code, region_id, assigned_pic_user_id,
            status, status_note, evidence_ref, ho_result, version,
            updated_by, updated_at
          )
        `,
        )
        .order('priority_rank', { ascending: true })
        .returns<RawProgramDbRow[]>(),
      supabase
        .from('cc_kpi_definitions')
        .select('id, code, name, program_id, unit, area_aggregation, default_target, display_order')
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .returns<RawKpiDefDbRow[]>(),
      supabase
        .from('cc_kpi_observations')
        .select(
          'kpi_id, region_id, actual_value, source_kind, source_note, version, updated_at, regions(id, code, name)',
        )
        .returns<RawKpiObsDbRow[]>(),
      supabase
        .from('cc_kpi_targets')
        .select('kpi_id, region_id, target_value, version')
        .returns<RawKpiTargetDbRow[]>(),
      supabase
        .from('cc_kpi_snapshots')
        .select('id, period_month, capture_mode, note, snapshot_payload, captured_at')
        .order('captured_at', { ascending: false })
        .limit(120),
      supabase
        .from('cc_radar_archives')
        .select(
          'id, archive_key, program_id, item_title, agenda_date, archive_kind, reason, archived_at',
        )
        .is('restored_at', null)
        .order('archived_at', { ascending: false }),
      supabase
        .from('user_workspace_preferences')
        .select('id, preset_type, name, config, is_default, updated_at')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false }),
      supabase
        .from('cc_evidence_references')
        .select(
          'id, program_id, scope_code, evidence_kind, reference_label, reference_note, source_type, created_at',
        )
        .order('created_at', { ascending: false })
        .limit(250),
    ]);

    let adminDirectory: CcAdminDirectoryData | null = null;
    if (isAdminManager) {
      const [
        { data: dirRegions, error: dirRegErr },
        { data: dirProfiles, error: dirProfErr },
        { data: dirPerms, error: dirPermErr },
      ] = await Promise.all([
        supabase
          .from('regions')
          .select('id, code, name')
          .in('code', ['JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN'])
          .eq('is_active', true)
          .order('name'),
        supabase
          .from('profiles')
          .select(
            'id, full_name, email, employee_code, regions(name), user_roles!user_roles_user_id_fkey(is_active, roles(code))',
          )
          .eq('status', 'active')
          .order('full_name')
          .limit(300),
        supabase
          .from('cc_user_permissions')
          .select(
            'id, user_id, access_level, region_id, allow_area_scope, allow_buddy_scope, is_active, regions(code)',
          ),
      ]);

      if (dirRegErr || dirProfErr || dirPermErr) {
        console.error('[CommandCenter] Admin directory query failed:', {
          regions: dirRegErr?.message,
          profiles: dirProfErr?.message,
          permissions: dirPermErr?.message,
        });
      }

      const permsByUser = new Map<string, CcAdminDirectoryUser['ccPermissions']>();
      for (const p of dirPerms ?? []) {
        const reg = extractOne(p.regions as { code: string } | Array<{ code: string }> | null);
        const list = permsByUser.get(p.user_id) ?? [];
        list.push({
          id: p.id,
          accessLevel: p.access_level as 'viewer' | 'pic' | 'manager',
          regionId: p.region_id,
          regionCode: reg?.code ?? null,
          allowAreaScope: Boolean(p.allow_area_scope),
          allowBuddyScope: Boolean(p.allow_buddy_scope),
          isActive: Boolean(p.is_active),
        });
        permsByUser.set(p.user_id, list);
      }

      adminDirectory = {
        regions: (dirRegions ?? []).map((r) => ({
          id: r.id,
          code: r.code as CcRegionCode,
          name: r.name,
        })),
        users: (dirProfiles ?? []).map((prof) => {
          const reg = extractOne(prof.regions as { name: string } | Array<{ name: string }> | null);
          const roleCodes: RoleCode[] = [];
          const urList = Array.isArray(prof.user_roles) ? prof.user_roles : [];
          for (const ur of urList) {
            if (!ur.is_active) continue;
            const roleRel = extractOne(
              ur.roles as { code: string } | Array<{ code: string }> | null,
            );
            if (roleRel?.code) {
              roleCodes.push(roleRel.code as RoleCode);
            }
          }
          return {
            id: prof.id,
            fullName: prof.full_name,
            email: prof.email,
            employeeCode: prof.employee_code,
            regionName: reg?.name ?? null,
            roleCodes,
            ccPermissions: permsByUser.get(prof.id) ?? [],
          };
        }),
      };
    }

    if (prefErr || evErr) {
      console.error('[CommandCenter] Secondary query failed:', {
        preferences: prefErr?.message,
        evidence: evErr?.message,
      });
    }

    const coreErrors = [
      ['cc_programs', progErr],
      ['cc_kpi_definitions', defErr],
      ['cc_kpi_observations', obsErr],
      ['cc_kpi_targets', tgtErr],
      ['cc_kpi_snapshots', snapErr],
      ['cc_radar_archives', radErr],
    ].filter((entry): entry is [string, NonNullable<typeof progErr>] => Boolean(entry[1]));

    if (coreErrors.length > 0) {
      console.error(
        '[CommandCenter] Core overview query failed:',
        coreErrors.map(([table, err]) => ({
          table,
          code: err.code,
          message: err.message,
        })),
      );
      const isMissingSchema = coreErrors.some(
        ([, err]) =>
          err.code === 'PGRST205' ||
          err.code === '42P01' ||
          err.message.includes('schema cache') ||
          err.message.includes('does not exist'),
      );
      return {
        data: null,
        error: isMissingSchema
          ? 'Skema database Command Center belum diterapkan pada Supabase yang aktif. Jalankan migrasi V3/V4 (202612170001_v3_command_center.sql dan 202612190001_v4_audit_hardening.sql) lalu muat ulang halaman.'
          : 'Gagal memuat data Command Center.',
      };
    }

    const mappedPrograms = (programRows ?? []).map(mapRawProgram);
    const activePrograms = mappedPrograms.filter((p) => !p.archivedAt);
    const archivedPrograms = mappedPrograms.filter((p) => Boolean(p.archivedAt));

    const targetMap = new Map<string, RawKpiTargetDbRow>();
    for (const t of kpiTargets ?? []) {
      targetMap.set(`${t.kpi_id}:${t.region_id}`, t);
    }

    const defs: CcKpiDefinitionRow[] = (kpiDefs ?? []).map((d) => ({
      id: d.id,
      code: d.code,
      name: d.name,
      programId: d.program_id,
      unit: d.unit,
      areaAggregation: d.area_aggregation,
      defaultTarget: d.default_target !== null ? Number(d.default_target) : null,
      displayOrder: d.display_order,
    }));

    const obsByKpi: Record<string, CcKpiRegionValue[]> = {};
    const regionIds = new Set<string>();

    for (const obs of kpiObs ?? []) {
      const def = defs.find((d) => d.id === obs.kpi_id);
      const reg = extractOne(obs.regions);
      if (!def || !reg) continue;
      regionIds.add(reg.id);
      const tgt = targetMap.get(`${obs.kpi_id}:${obs.region_id}`);
      const list = (obsByKpi[def.code] ??= []);
      list.push({
        regionId: reg.id,
        regionCode: reg.code,
        regionName: reg.name,
        actualValue: Number(obs.actual_value),
        targetValue: tgt ? Number(tgt.target_value) : null,
        sourceKind: obs.source_kind,
        sourceNote: obs.source_note,
        observationVersion: obs.version,
        targetVersion: tgt ? tgt.version : null,
        updatedAt: obs.updated_at,
      });
    }

    const kpis = computePerformanceMonitor(defs, obsByKpi);
    const scorecard = computeExecutiveScorecard(activePrograms, options.scopeFilter ?? 'all');
    const alerts = computePriorityAlerts(activePrograms, {
      scopeFilter: options.scopeFilter ?? 'all',
      portfolioFilter: options.portfolioFilter ?? 'all',
    });

    const archivedKeys = new Set((radarArchives ?? []).map((r) => String(r.archive_key)));
    const radar = buildRadarPeriodEntries(activePrograms, {
      anchorIso: options.anchorIso,
      mode: options.radarMode,
      archivedKeys,
    });

    const editableKpiRegionIds = [...regionIds].filter((rid) =>
      canEditCommandCenterKpiRegion(user, rid),
    );
    const editableScopesByProgram: Record<string, CcScopeCode[]> = {};
    for (const prog of activePrograms) {
      editableScopesByProgram[prog.id] = (Object.values(prog.scopes) as CcProgramScopeRow[])
        .filter((s) =>
          canEditCommandCenterScope(user, {
            scopeCode: s.scopeCode,
            regionId: s.regionId,
            assignedPicUserId: s.assignedPicUserId,
          }),
        )
        .map((s) => s.scopeCode);
    }

    return {
      data: {
        programs: activePrograms,
        archivedPrograms,
        scorecard,
        alerts,
        kpis,
        snapshots: (snapshots ?? []).map((s) => ({
          id: s.id,
          periodMonth: s.period_month,
          captureMode: s.capture_mode,
          note: s.note,
          snapshotPayload: s.snapshot_payload,
          capturedAt: s.captured_at,
        })),
        radar,
        radarArchives: (radarArchives ?? []).map((r) => ({
          id: r.id,
          archiveKey: r.archive_key,
          programId: r.program_id,
          itemTitle: r.item_title,
          agendaDate: r.agenda_date,
          archiveKind: r.archive_kind as 'event' | 'rule',
          reason: r.reason as 'manual' | 'historis_done',
          archivedAt: r.archived_at,
        })),
        workspacePreferences: (prefRows ?? []).map((p) => ({
          id: p.id,
          presetType: p.preset_type as CcWorkspacePreferenceRow['presetType'],
          name: p.name,
          config: (p.config as Record<string, unknown>) ?? {},
          isDefault: Boolean(p.is_default),
          updatedAt: p.updated_at,
        })),
        evidenceReferences: (evidenceRows ?? []).map((ev) => ({
          id: ev.id,
          programId: ev.program_id,
          scopeCode: ev.scope_code as CcScopeCode | null,
          evidenceKind: ev.evidence_kind as 'status_evidence' | 'ho_sync_ref',
          referenceLabel: ev.reference_label,
          referenceNote: ev.reference_note,
          sourceType: ev.source_type,
          createdAt: ev.created_at,
        })),
        adminDirectory,
        capabilities: {
          accessLevel: resolveCommandCenterAccessLevel(user),
          isManagementOnly: isManagementOnlyUser(user),
          viewerName: user.fullName,
          viewerCode: user.employeeCode,
          canManagePrograms: isAdminManager,
          canEditTargets: isAdminManager,
          editableKpiRegionIds,
          editableScopesByProgram,
        },
      },
      error: null,
    };
  } catch {
    return { data: null, error: 'Layanan Command Center sedang tidak tersedia.' };
  }
}

export async function getProgramStatusHistory(
  user: AuthorizedUser,
  programId: string,
): Promise<{
  data: Array<{
    id: string;
    scopeCode: CcScopeCode;
    previousStatus: CcStatusCode | null;
    newStatus: CcStatusCode;
    note: string;
    evidenceRef: string;
    changedByName: string;
    changedAt: string;
  }>;
  error: string | null;
}> {
  if (!canViewCommandCenter(user)) {
    return { data: [], error: 'Anda tidak memiliki izin melihat riwayat status.' };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('cc_program_status_history')
    .select(
      'id, scope_code, previous_status, new_status, note, evidence_ref, changed_at, profiles(full_name)',
    )
    .eq('program_id', programId)
    .order('changed_at', { ascending: false })
    .limit(100);

  if (error || !data) {
    return { data: [], error: 'Riwayat status tidak dapat dimuat.' };
  }

  return {
    data: data.map((row) => {
      const prof = extractOne(
        row.profiles as { full_name: string } | Array<{ full_name: string }> | null,
      );
      return {
        id: row.id,
        scopeCode: row.scope_code as CcScopeCode,
        previousStatus: row.previous_status as CcStatusCode | null,
        newStatus: row.new_status as CcStatusCode,
        note: row.note,
        evidenceRef: row.evidence_ref,
        changedByName: prof?.full_name ?? 'Pengguna Area 3',
        changedAt: row.changed_at,
      };
    }),
    error: null,
  };
}

export function getProgramRowProgress(
  program: CcProgramRecord,
  scopeFilter: 'all' | CcScopeCode = 'all',
) {
  return computeProgramProgress(program, scopeFilter);
}
