'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireSessionUser } from '@/features/auth/server';
import {
  ccArchiveProgramSchema,
  ccAssignPermissionSchema,
  ccCaptureSnapshotSchema,
  ccRadarArchiveSchema,
  ccUpdateKpiObservationSchema,
  ccUpdateKpiTargetSchema,
  ccUpdateStatusSchema,
  ccUpsertProgramSchema,
  ccWorkspacePreferenceSchema,
  isConflictErrorMessage,
  mapCommandCenterRpcError,
} from '@/features/command-center/contracts';
import {
  type ExistingProgramSignature,
  type LegacyImportPreviewResult,
  previewLegacyCommandCenterImport,
} from '@/features/command-center/import';
import { getProgramStatusHistory } from '@/features/command-center/server';
import {
  canEditCommandCenterKpiRegion,
  canEditCommandCenterScope,
  canManageCommandCenter,
  canViewCommandCenter,
  isManagementOnlyUser,
  resolveCommandCenterAccessLevel,
} from '@/lib/auth/rbac';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface CommandCenterActionState {
  ok: boolean;
  conflict?: boolean;
  message?: string;
  error?: string;
  data?: Record<string, unknown>;
}

function revalidateCommandCenterPaths() {
  revalidatePath('/home');
  revalidatePath('/command-center');
  revalidatePath('/command-center/radar');
  revalidatePath('/command-center/kpi');
  revalidatePath('/command-center/archive');
  revalidatePath('/admin/audit');
}

export async function updateCcScopeStatusAction(
  input: z.input<typeof ccUpdateStatusSchema>,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canViewCommandCenter(user) || isManagementOnlyUser(user)) {
    return { ok: false, error: 'Anda tidak memiliki hak mengubah status Command Center.' };
  }

  const parsed = ccUpdateStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data status tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data: scopeRow } = await supabase
    .from('cc_program_scopes')
    .select('scope_code, region_id, assigned_pic_user_id')
    .eq('program_id', parsed.data.programId)
    .eq('scope_code', parsed.data.scopeCode)
    .maybeSingle();

  if (
    !scopeRow ||
    !canEditCommandCenterScope(user, {
      scopeCode: scopeRow.scope_code,
      regionId: scopeRow.region_id,
      assignedPicUserId: scopeRow.assigned_pic_user_id,
    })
  ) {
    return { ok: false, error: 'Anda tidak memiliki izin mengubah cakupan wilayah ini.' };
  }

  const { data, error } = await supabase.rpc('cc_update_program_status', {
    p_program_id: parsed.data.programId,
    p_scope_code: parsed.data.scopeCode,
    p_status: parsed.data.status,
    p_note: parsed.data.note,
    p_evidence_ref: parsed.data.evidenceRef,
    p_expected_version: parsed.data.expectedVersion,
  });

  if (error) {
    return {
      ok: false,
      conflict: isConflictErrorMessage(error.message),
      error: mapCommandCenterRpcError(error.message),
    };
  }

  revalidateCommandCenterPaths();
  return {
    ok: true,
    message: 'Status operasional berhasil diperbarui.',
    data: (data as Record<string, unknown>) ?? {},
  };
}

export async function upsertCcProgramAction(
  input: z.input<typeof ccUpsertProgramSchema>,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canManageCommandCenter(user)) {
    return { ok: false, error: 'Hanya Administrator yang dapat mengelola program Command Center.' };
  }

  const parsed = ccUpsertProgramSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data program tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('cc_upsert_program', {
    p_program_id: parsed.data.programId ?? null,
    p_portfolio_code: parsed.data.portfolioCode,
    p_title: parsed.data.title,
    p_deadline_label: parsed.data.deadlineLabel,
    p_deadline_date: parsed.data.deadlineDate ?? null,
    p_rhythm_label: parsed.data.rhythmLabel,
    p_schedule_repeat: parsed.data.scheduleRepeat,
    p_schedule_time_wib: parsed.data.scheduleTimeWib ?? null,
    p_schedule_reminder: parsed.data.scheduleReminder,
    p_schedule_until: parsed.data.scheduleUntil ?? null,
    p_notes: parsed.data.notes,
    p_next_action: parsed.data.nextAction,
    p_pic_name: parsed.data.picName,
    p_target_summary: parsed.data.targetSummary,
    p_scope_statuses: parsed.data.scopeStatuses ?? null,
    p_expected_version: parsed.data.expectedVersion ?? null,
  });

  if (error) {
    return {
      ok: false,
      conflict: isConflictErrorMessage(error.message),
      error: mapCommandCenterRpcError(error.message),
    };
  }

  revalidateCommandCenterPaths();
  return {
    ok: true,
    message: parsed.data.programId
      ? 'Detail kegiatan berhasil diperbarui.'
      : 'Kegiatan baru berhasil ditambahkan ke Command Center.',
    data: (data as Record<string, unknown>) ?? {},
  };
}

export async function archiveCcProgramAction(
  input: z.input<typeof ccArchiveProgramSchema>,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canManageCommandCenter(user)) {
    return {
      ok: false,
      error: 'Hanya Administrator yang dapat mengarsipkan atau memulihkan program.',
    };
  }

  const parsed = ccArchiveProgramSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Permintaan arsip tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('cc_archive_or_restore_program', {
    p_program_id: parsed.data.programId,
    p_archive: parsed.data.archive,
    p_expected_version: parsed.data.expectedVersion,
  });

  if (error) {
    return {
      ok: false,
      conflict: isConflictErrorMessage(error.message),
      error: mapCommandCenterRpcError(error.message),
    };
  }

  revalidateCommandCenterPaths();
  return {
    ok: true,
    message: parsed.data.archive
      ? 'Program diarsipkan dari Matrix (nilai KPI tetap terjaga).'
      : 'Program berhasil dipulihkan ke Matrix.',
    data: (data as Record<string, unknown>) ?? {},
  };
}

export async function updateCcKpiObservationAction(
  input: z.input<typeof ccUpdateKpiObservationSchema>,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canViewCommandCenter(user) || isManagementOnlyUser(user)) {
    return { ok: false, error: 'Anda tidak memiliki izin mengubah nilai KPI.' };
  }

  const parsed = ccUpdateKpiObservationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Nilai KPI tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data: regionRow } = await supabase
    .from('regions')
    .select('id')
    .eq('code', parsed.data.regionCode)
    .maybeSingle();

  if (!regionRow || !canEditCommandCenterKpiRegion(user, regionRow.id)) {
    return { ok: false, error: 'Anda tidak memiliki wewenang mengubah KPI untuk wilayah ini.' };
  }

  const { data, error } = await supabase.rpc('cc_update_kpi_observation', {
    p_kpi_code: parsed.data.kpiCode,
    p_region_code: parsed.data.regionCode,
    p_actual_value: parsed.data.actualValue,
    p_source_kind: parsed.data.sourceKind,
    p_source_note: parsed.data.sourceNote,
    p_expected_version: parsed.data.expectedVersion,
  });

  if (error) {
    return {
      ok: false,
      conflict: isConflictErrorMessage(error.message),
      error: mapCommandCenterRpcError(error.message),
    };
  }

  revalidateCommandCenterPaths();
  return {
    ok: true,
    message: 'Nilai KPI regional berhasil diperbarui.',
    data: (data as Record<string, unknown>) ?? {},
  };
}

export async function updateCcKpiTargetAction(
  input: z.input<typeof ccUpdateKpiTargetSchema>,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canManageCommandCenter(user)) {
    return { ok: false, error: 'Hanya Administrator yang dapat mengubah target bulanan KPI.' };
  }

  const parsed = ccUpdateKpiTargetSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Target KPI tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('cc_update_kpi_target', {
    p_kpi_code: parsed.data.kpiCode,
    p_region_code: parsed.data.regionCode,
    p_target_value: parsed.data.targetValue,
    p_expected_version: parsed.data.expectedVersion,
  });

  if (error) {
    return {
      ok: false,
      conflict: isConflictErrorMessage(error.message),
      error: mapCommandCenterRpcError(error.message),
    };
  }

  revalidateCommandCenterPaths();
  return {
    ok: true,
    message: 'Target bulanan KPI berhasil disimpan.',
    data: (data as Record<string, unknown>) ?? {},
  };
}

export async function captureCcKpiSnapshotAction(
  input: z.input<typeof ccCaptureSnapshotSchema>,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  const level = resolveCommandCenterAccessLevel(user);
  if (isManagementOnlyUser(user) || (level !== 'pic' && level !== 'manager')) {
    return { ok: false, error: 'Anda tidak memiliki hak membuat capture rekap KPI.' };
  }

  const parsed = ccCaptureSnapshotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Data snapshot KPI tidak valid.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('cc_capture_kpi_snapshot', {
    p_period_month: parsed.data.periodMonth ?? null,
    p_capture_mode: parsed.data.captureMode,
    p_note: parsed.data.note,
  });

  if (error) {
    return { ok: false, error: mapCommandCenterRpcError(error.message) };
  }

  revalidateCommandCenterPaths();
  return {
    ok: true,
    message: 'Rekap bulanan KPI berhasil direkam.',
    data: (data as Record<string, unknown>) ?? {},
  };
}

export async function archiveCcRadarAgendaAction(
  input: z.input<typeof ccRadarArchiveSchema>,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  const level = resolveCommandCenterAccessLevel(user);
  if (isManagementOnlyUser(user) || (level !== 'pic' && level !== 'manager')) {
    return { ok: false, error: 'Anda tidak memiliki izin mengarsipkan agenda Radar.' };
  }

  const parsed = ccRadarArchiveSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Data arsip agenda tidak valid.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('cc_radar_archives').upsert(
    {
      archive_key: parsed.data.archiveKey,
      program_id: parsed.data.programId ?? null,
      item_title: parsed.data.itemTitle,
      agenda_date: parsed.data.agendaDate ?? null,
      archive_kind: parsed.data.archiveKind,
      reason: parsed.data.reason,
      archived_by: user.id,
      archived_at: new Date().toISOString(),
      restored_at: null,
      restored_by: null,
    },
    { onConflict: 'archive_key' },
  );

  if (error) {
    return { ok: false, error: 'Gagal mengarsipkan agenda Radar.' };
  }

  revalidateCommandCenterPaths();
  return { ok: true, message: 'Agenda Radar diarsipkan.' };
}

export async function restoreCcRadarAgendaAction(
  archiveKey: string,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  const level = resolveCommandCenterAccessLevel(user);
  if (isManagementOnlyUser(user) || (level !== 'pic' && level !== 'manager')) {
    return { ok: false, error: 'Anda tidak memiliki izin memulihkan agenda Radar.' };
  }
  if (!archiveKey.trim()) {
    return { ok: false, error: 'Kunci arsip agenda wajib diisi.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('cc_radar_archives')
    .update({
      restored_at: new Date().toISOString(),
      restored_by: user.id,
    })
    .eq('archive_key', archiveKey.trim());

  if (error) {
    return { ok: false, error: 'Gagal memulihkan agenda Radar.' };
  }

  revalidateCommandCenterPaths();
  return { ok: true, message: 'Agenda Radar dipulihkan.' };
}

export async function saveWorkspacePreferenceAction(
  input: z.input<typeof ccWorkspacePreferenceSchema>,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  const parsed = ccWorkspacePreferenceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Preferensi workspace tidak valid.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('user_workspace_preferences').upsert(
    {
      user_id: user.id,
      preset_type: parsed.data.presetType,
      name: parsed.data.name,
      config: parsed.data.config,
      is_default: parsed.data.isDefault,
    },
    { onConflict: 'user_id,preset_type,name' },
  );

  if (error) {
    return { ok: false, error: 'Gagal menyimpan preferensi workspace.' };
  }

  revalidateCommandCenterPaths();
  return { ok: true, message: `Preset "${parsed.data.name}" disimpan.` };
}

export async function deleteWorkspacePreferenceAction(
  presetId: string,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  const parsed = z.string().uuid('ID preset tidak valid.').safeParse(presetId);
  if (!parsed.success) {
    return { ok: false, error: 'ID preset tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('user_workspace_preferences')
    .delete()
    .eq('id', parsed.data)
    .eq('user_id', user.id);

  if (error) {
    return { ok: false, error: 'Gagal menghapus preset workspace.' };
  }

  revalidateCommandCenterPaths();
  return { ok: true, message: 'Preset workspace dihapus.' };
}

export async function assignCcPermissionAction(
  input: z.input<typeof ccAssignPermissionSchema>,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canManageCommandCenter(user)) {
    return { ok: false, error: 'Hanya Administrator yang dapat mengatur izin Command Center.' };
  }

  const parsed = ccAssignPermissionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data izin tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('cc_user_permissions').upsert(
    {
      user_id: parsed.data.userId,
      access_level: parsed.data.accessLevel,
      region_id: parsed.data.regionId ?? null,
      allow_area_scope: parsed.data.allowAreaScope,
      allow_buddy_scope: parsed.data.allowBuddyScope,
      is_active: parsed.data.isActive,
      assigned_by: user.id,
    },
    { onConflict: 'user_id,region_id' },
  );

  if (error) {
    return { ok: false, error: mapCommandCenterRpcError(error.message) };
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'ADMIN',
    action: 'cc.permission_assigned',
    entity_type: 'cc_user_permission',
    entity_id: parsed.data.userId,
    region_id: parsed.data.regionId ?? null,
    metadata: {
      accessLevel: parsed.data.accessLevel,
      allowAreaScope: parsed.data.allowAreaScope,
      allowBuddyScope: parsed.data.allowBuddyScope,
      isActive: parsed.data.isActive,
    },
  });

  revalidatePath('/admin/participants');
  revalidatePath('/admin/audit');
  revalidateCommandCenterPaths();
  return { ok: true, message: 'Hak akses Command Center berhasil diperbarui.' };
}

export async function previewLegacyImportAction(rawJsonText: string): Promise<{
  ok: boolean;
  preview?: LegacyImportPreviewResult;
  error?: string;
}> {
  const user = await requireSessionUser();
  if (!canManageCommandCenter(user)) {
    return { ok: false, error: 'Hanya Administrator yang dapat mengimpor data legacy.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existingRows, error } = await supabase
    .from('cc_programs')
    .select('id, external_collab_id, import_key, title, cc_portfolios(code)');

  if (error) {
    return { ok: false, error: 'Gagal memeriksa duplikasi program terhadap database.' };
  }

  const signatures: ExistingProgramSignature[] = (existingRows ?? []).map((row) => {
    const port = Array.isArray(row.cc_portfolios) ? row.cc_portfolios[0] : row.cc_portfolios;
    return {
      id: row.id,
      externalCollabId: row.external_collab_id,
      importKey: row.import_key,
      portfolioCode: (port?.code ?? 'hnw') as ExistingProgramSignature['portfolioCode'],
      title: row.title,
    };
  });

  const preview = previewLegacyCommandCenterImport(rawJsonText, signatures);
  return { ok: preview.ok, preview };
}

export async function commitLegacyImportAction(
  rawJsonText: string,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canManageCommandCenter(user)) {
    return { ok: false, error: 'Hanya Administrator yang dapat menjalankan impor data legacy.' };
  }

  const previewOutcome = await previewLegacyImportAction(rawJsonText);
  if (!previewOutcome.preview) {
    return { ok: false, error: previewOutcome.error ?? 'Pratinjau impor gagal dijalankan.' };
  }

  const preview = previewOutcome.preview;
  if (!preview.ok || preview.errorCount > 0) {
    return {
      ok: false,
      error: `Impor dibatalkan karena terdapat ${preview.errorCount} kesalahan validasi.`,
      data: { preview },
    };
  }

  if (preview.readyToCommitItems.length === 0) {
    return {
      ok: true,
      message: `Semua ${preview.duplicateCount} item merupakan duplikat yang sudah terdaftar; tidak ada baris baru ditambahkan.`,
      data: { createdCount: 0, skippedDuplicates: preview.duplicateCount },
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('cc_import_legacy_batch', {
    p_items: preview.readyToCommitItems,
  });

  if (error) {
    return { ok: false, error: mapCommandCenterRpcError(error.message) };
  }

  revalidateCommandCenterPaths();
  return {
    ok: true,
    message: 'Impor data Command Center berhasil disimpan ke PostgreSQL.',
    data: (data as Record<string, unknown>) ?? {},
  };
}

export async function reorderCcProgramsAction(
  programIds: readonly string[],
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canManageCommandCenter(user)) {
    return {
      ok: false,
      error: 'Hanya Administrator yang dapat menyimpan urutan prioritas global.',
    };
  }

  const parsed = z.array(z.string().uuid()).min(1).max(500).safeParse(programIds);
  if (!parsed.success) {
    return { ok: false, error: 'Daftar urutan program tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('cc_reorder_programs', {
    p_program_ids: parsed.data,
  });

  if (error) {
    return { ok: false, error: mapCommandCenterRpcError(error.message) };
  }

  revalidateCommandCenterPaths();
  return {
    ok: true,
    message: 'Urutan prioritas program berhasil disimpan.',
    data: (data as Record<string, unknown>) ?? {},
  };
}

export async function deleteCcKpiSnapshotAction(
  snapshotId: string,
): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canManageCommandCenter(user)) {
    return { ok: false, error: 'Hanya Administrator yang dapat menghapus rekap KPI.' };
  }

  const parsed = z.string().uuid().safeParse(snapshotId);
  if (!parsed.success) {
    return { ok: false, error: 'ID snapshot tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('cc_kpi_snapshots').delete().eq('id', parsed.data);
  if (error) {
    return { ok: false, error: 'Gagal menghapus snapshot KPI.' };
  }

  revalidateCommandCenterPaths();
  return { ok: true, message: 'Snapshot KPI dihapus.' };
}

export async function addCcEvidenceReferenceAction(input: {
  programId: string;
  scopeCode?: string | null;
  evidenceKind: 'status_evidence' | 'ho_sync_ref';
  referenceLabel: string;
  referenceNote?: string;
}): Promise<CommandCenterActionState> {
  const user = await requireSessionUser();
  if (!canViewCommandCenter(user) || isManagementOnlyUser(user)) {
    return { ok: false, error: 'Anda tidak memiliki izin menambahkan referensi bukti.' };
  }

  const schema = z.object({
    programId: z.string().uuid(),
    scopeCode: z
      .enum(['JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN', 'BUDDY', 'AREA_3'])
      .nullable()
      .optional(),
    evidenceKind: z.enum(['status_evidence', 'ho_sync_ref']),
    referenceLabel: z.string().trim().min(1).max(160),
    referenceNote: z.string().trim().max(1000).default(''),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Referensi bukti tidak valid.' };
  }

  const supabase = await createSupabaseServerClient();
  if (parsed.data.scopeCode) {
    const { data: scopeRow } = await supabase
      .from('cc_program_scopes')
      .select('scope_code, region_id, assigned_pic_user_id')
      .eq('program_id', parsed.data.programId)
      .eq('scope_code', parsed.data.scopeCode)
      .maybeSingle();

    if (
      !scopeRow ||
      !canEditCommandCenterScope(user, {
        scopeCode: scopeRow.scope_code,
        regionId: scopeRow.region_id,
        assignedPicUserId: scopeRow.assigned_pic_user_id,
      })
    ) {
      return { ok: false, error: 'Anda tidak berwenang menambah bukti pada wilayah ini.' };
    }
  } else if (!canManageCommandCenter(user)) {
    return { ok: false, error: 'Referensi bukti tingkat program memerlukan akses Administrator.' };
  }

  const { error } = await supabase.from('cc_evidence_references').insert({
    program_id: parsed.data.programId,
    scope_code: parsed.data.scopeCode ?? null,
    evidence_kind: parsed.data.evidenceKind,
    reference_label: parsed.data.referenceLabel,
    reference_note: parsed.data.referenceNote,
    source_type: 'manual_text',
    created_by: user.id,
  });

  if (error) {
    return { ok: false, error: mapCommandCenterRpcError(error.message) };
  }

  revalidateCommandCenterPaths();
  return { ok: true, message: 'Referensi bukti operasional dicatat.' };
}

export async function loadProgramStatusHistoryAction(programId: string) {
  const user = await requireSessionUser();
  const parsed = z.string().uuid('ID program tidak valid.').safeParse(programId);
  if (!parsed.success) {
    return { data: [], error: 'ID program tidak valid.' };
  }
  return getProgramStatusHistory(user, parsed.data);
}
