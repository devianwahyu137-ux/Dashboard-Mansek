'use client';

import { ChevronDown, ChevronUp, Settings2, ShieldAlert, Trash2 } from 'lucide-react';
import { useActionState, useRef, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Label, Select } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { StateBanner } from '@/components/ui/state-banner';
import {
  assignUserRoleAction,
  revokeUserRoleAction,
  updateParticipantScopeAction,
  type GovernanceActionState,
} from '@/features/governance/actions';
import { ROLE_LABELS, type RoleCode } from '@/lib/auth/rbac';
import { formatEligibilityStatusLabel } from '@/lib/presentation/labels';

interface RegionOption {
  id: string;
  name: string;
}
interface TeamOption {
  id: string;
  region_id: string;
  name: string;
}
interface RoleOption {
  id: string;
  code: string;
  name: string;
}

export interface ParticipantRoleBadge {
  id: string;
  roleCode: string;
  regionName: string | null;
  teamName: string | null;
}

export function ParticipantManageDialog({
  userId,
  fullName,
  employeeCode,
  initialRegionId,
  initialTeamId,
  initialStatus,
  activeRoles,
  enrollments,
  regions,
  teams,
  currentAdminId,
}: {
  userId: string;
  fullName: string;
  employeeCode: string;
  initialRegionId: string | null;
  initialTeamId: string | null;
  initialStatus: string;
  activeRoles: ParticipantRoleBadge[];
  enrollments: Array<{ campaignTitle: string; eligibilityStatus: string }>;
  regions: RegionOption[];
  teams: TeamOption[];
  currentAdminId: string;
}) {
  const [scopeState, scopeAction, scopePending] = useActionState<GovernanceActionState, FormData>(
    async (prev, formData) => {
      try {
        return await updateParticipantScopeAction(prev, formData);
      } finally {
        setConfirmDeactivate(false);
      }
    },
    { ok: true },
  );
  const [revokeState, revokeAction, revokePending] = useActionState<
    GovernanceActionState,
    FormData
  >(
    async (prev, formData) => {
      try {
        return await revokeUserRoleAction(prev, formData);
      } finally {
        setPendingRevokeRole(null);
      }
    },
    { ok: true },
  );

  const [regionId, setRegionId] = useState(initialRegionId ?? '');
  const [teamId, setTeamId] = useState(initialTeamId ?? '');
  const [status, setStatus] = useState(initialStatus);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [pendingRevokeRole, setPendingRevokeRole] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const scopeFormRef = useRef<HTMLFormElement>(null);
  const revokeFormRef = useRef<HTMLFormElement>(null);
  const revokeRoleInputRef = useRef<HTMLInputElement>(null);

  const filteredTeams = teams.filter((t) => !regionId || t.region_id === regionId);

  function handleSaveScope() {
    if ((status === 'suspended' || status === 'deactivated') && initialStatus === 'active') {
      setConfirmDeactivate(true);
      return;
    }
    scopeFormRef.current?.requestSubmit();
  }

  return (
    <>
      <Sheet
        onOpenChange={(open) => {
          if (open) {
            setRegionId(initialRegionId ?? '');
            setTeamId(initialTeamId ?? '');
            setStatus(initialStatus);
          }
        }}
      >
        <SheetTrigger asChild>
          <Button type="button" size="sm" variant="outline">
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kelola</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="right" showCloseButton className="w-full max-w-lg overflow-y-auto p-6">
          <SheetHeader className="p-0 pb-4">
            <SheetTitle>{fullName}</SheetTitle>
            <SheetDescription>
              {employeeCode} · Kelola wilayah, tim, status akun, serta peran akses aktif.
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-5">
            {/* Section 1: Region, Team & Status */}
            <form ref={scopeFormRef} action={scopeAction} className="space-y-3">
              <input type="hidden" name="userId" value={userId} />
              {scopeState.error ? (
                <StateBanner tone="error" description={scopeState.error} />
              ) : null}
              {scopeState.ok && scopeState.message ? (
                <StateBanner tone="success" description={scopeState.message} />
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor={`dlg-reg-${userId}`}>Wilayah Kerja</Label>
                  <Select
                    id={`dlg-reg-${userId}`}
                    name="regionId"
                    value={regionId}
                    onChange={(event) => {
                      const nextRegion = event.target.value;
                      setRegionId(nextRegion);
                      if (!teams.some((t) => t.id === teamId && t.region_id === nextRegion)) {
                        setTeamId('');
                      }
                    }}
                  >
                    <option value="">Lintas Wilayah (Admin / Manajemen)</option>
                    {regions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`dlg-team-${userId}`}>Tim</Label>
                  <Select
                    id={`dlg-team-${userId}`}
                    name="teamId"
                    value={teamId}
                    onChange={(event) => setTeamId(event.target.value)}
                  >
                    <option value="">Tanpa Tim Khusus</option>
                    {filteredTeams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <div className="space-y-1">
                  <Label htmlFor={`dlg-status-${userId}`}>Status Akun</Label>
                  <Select
                    id={`dlg-status-${userId}`}
                    name="status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                  >
                    <option value="active">Aktif</option>
                    <option value="suspended">Ditangguhkan</option>
                    <option value="deactivated">Dinonaktifkan</option>
                    <option value="invited">Menunggu Aktivasi (Diundang)</option>
                  </Select>
                </div>
                <Button type="button" onClick={handleSaveScope} disabled={scopePending}>
                  {scopePending ? 'Menyimpan...' : 'Simpan Profil'}
                </Button>
              </div>
            </form>

            {/* Section 2: Active Role Assignments (Confirmed Revocation) */}
            <div className="space-y-2.5 border-t border-border/80 pt-4">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Peran Akses Aktif ({activeRoles.length})
              </p>
              {revokeState.error ? (
                <StateBanner tone="error" description={revokeState.error} />
              ) : null}
              {revokeState.ok && revokeState.message ? (
                <StateBanner tone="success" description={revokeState.message} />
              ) : null}

              <form ref={revokeFormRef} action={revokeAction} className="hidden">
                <input ref={revokeRoleInputRef} type="hidden" name="userRoleId" value="" />
              </form>

              <div className="space-y-2">
                {activeRoles.map((roleItem) => {
                  const isSelfAdmin = userId === currentAdminId && roleItem.roleCode === 'ADMIN';
                  const label = ROLE_LABELS[roleItem.roleCode as RoleCode] ?? roleItem.roleCode;
                  return (
                    <div
                      key={roleItem.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy">{label}</Badge>
                        {roleItem.regionName ? (
                          <span className="text-muted-foreground">
                            Cakupan: {roleItem.regionName}
                            {roleItem.teamName ? ` (${roleItem.teamName})` : ''}
                          </span>
                        ) : null}
                      </div>
                      {!isSelfAdmin && activeRoles.length > 1 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={revokePending}
                          onClick={() => setPendingRevokeRole({ id: roleItem.id, label })}
                          className="min-h-9 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Cabut</span>
                        </Button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 3: Campaign Eligibility History */}
            <div className="space-y-2 border-t border-border/80 pt-4">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Kepesertaan Khusus Kompetisi ({enrollments.length})
              </p>
              {enrollments.length > 0 ? (
                <div className="space-y-1.5">
                  {enrollments.map((enr, idx) => (
                    <div
                      key={`${enr.campaignTitle}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-foreground">{enr.campaignTitle}</span>
                      <Badge variant={enr.eligibilityStatus === 'eligible' ? 'success' : 'default'}>
                        {formatEligibilityStatusLabel(enr.eligibilityStatus)}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Mengikuti aturan kepesertaan standar kompetisi terbuka Area 3.
                </p>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-border bg-elevated/60 p-3 text-xs text-muted-foreground">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Akun dengan riwayat poin atau pengajuan tidak dihapus permanen; gunakan status{' '}
                <strong>Dinonaktifkan</strong> untuk mencabut akses masuk secara aman.
              </span>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={confirmDeactivate}
        title="Nonaktifkan atau tangguhkan akun ini?"
        description={`Pengguna ${fullName} tidak lagi dapat masuk ke Participant Hub maupun Control Center sampai diaktifkan kembali. Data poin dan pengajuan tetap tersimpan.`}
        confirmLabel="Ya, Ubah Status Akun"
        destructive
        pending={scopePending}
        onCancel={() => {
          if (!scopePending) setConfirmDeactivate(false);
        }}
        onConfirm={() => {
          scopeFormRef.current?.requestSubmit();
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingRevokeRole)}
        title={`Cabut peran ${pendingRevokeRole?.label ?? ''}?`}
        description={`Pengguna ${fullName} akan kehilangan kewenangan ${pendingRevokeRole?.label ?? ''} pada workspace terkait.`}
        confirmLabel="Ya, Cabut Peran"
        destructive
        pending={revokePending}
        onCancel={() => {
          if (!revokePending) setPendingRevokeRole(null);
        }}
        onConfirm={() => {
          if (pendingRevokeRole && revokeRoleInputRef.current) {
            revokeRoleInputRef.current.value = pendingRevokeRole.id;
            revokeFormRef.current?.requestSubmit();
          }
        }}
      />
    </>
  );
}

export function AssignRoleForm({
  profiles,
  roles,
  regions,
  teams,
}: {
  profiles: Array<{ id: string; full_name: string; employee_code: string }>;
  roles: RoleOption[];
  regions: RegionOption[];
  teams: TeamOption[];
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    assignUserRoleAction,
    { ok: true },
  );
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedRegionId, setSelectedRegionId] = useState('');
  const selectedRole = roles.find((r) => r.id === selectedRoleId);
  const needsScope = selectedRole?.code === 'REVIEWER' || selectedRole?.code === 'EMPLOYEE';
  const filteredTeams = teams.filter((t) => !selectedRegionId || t.region_id === selectedRegionId);

  return (
    <div className="rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-5 py-4 text-left cursor-pointer"
      >
        <div>
          <p className="text-sm font-semibold text-foreground">
            Pengaturan Peran &amp; Cakupan Peninjau Lanjutan
          </p>
          <p className="text-xs text-muted-foreground">
            Tambahkan peran peninjau wilayah/tim atau akses kontrol baru untuk akun aktif.
          </p>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
      </button>

      {open ? (
        <form
          action={action}
          className="grid gap-3 border-t border-border/80 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {state.error ? (
            <div className="sm:col-span-2 lg:col-span-4">
              <StateBanner tone="error" description={state.error} />
            </div>
          ) : null}
          {state.ok && state.message ? (
            <div className="sm:col-span-2 lg:col-span-4">
              <StateBanner tone="success" description={state.message} />
            </div>
          ) : null}

          <div className="space-y-1">
            <Label htmlFor="role-userId" className="text-xs text-muted-foreground">
              Pengguna Aktif
            </Label>
            <Select id="role-userId" name="userId" required>
              <option value="">Pilih pengguna</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.employee_code})
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="role-roleId" className="text-xs text-muted-foreground">
              Peran Diberikan
            </Label>
            <Select
              id="role-roleId"
              name="roleId"
              value={selectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
              required
            >
              <option value="">Pilih peran</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {ROLE_LABELS[r.code as RoleCode] ?? r.name}
                </option>
              ))}
            </Select>
          </div>

          {needsScope ? (
            <div className="space-y-1">
              <Label htmlFor="role-regionId" className="text-xs text-muted-foreground">
                Wilayah Cakupan
              </Label>
              <Select
                id="role-regionId"
                name="regionId"
                value={selectedRegionId}
                onChange={(e) => setSelectedRegionId(e.target.value)}
              >
                <option value="">Ikuti wilayah profil</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div className="flex items-end">
              <p className="rounded-lg border border-border bg-elevated px-3 py-2.5 text-xs text-muted-foreground">
                Peran Admin / Management berlaku global lintas wilayah.
              </p>
            </div>
          )}

          {selectedRole?.code === 'REVIEWER' && filteredTeams.length > 0 ? (
            <div className="space-y-1">
              <Label htmlFor="role-teamId" className="text-xs text-muted-foreground">
                Tim Cakupan (Opsional)
              </Label>
              <Select id="role-teamId" name="teamId">
                <option value="">Seluruh Tim di Wilayah Ini</option>
                {filteredTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          <div className="flex items-end sm:col-span-2 lg:col-span-1">
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? 'Menambahkan...' : 'Tetapkan Peran'}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
