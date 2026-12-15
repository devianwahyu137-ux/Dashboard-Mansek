'use client';

import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  assignUserRoleAction,
  updateParticipantScopeAction,
  type GovernanceActionState,
} from '@/features/governance/actions';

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

export function ParticipantScopeControls({
  userId,
  initialRegionId,
  initialTeamId,
  initialStatus,
  regions,
  teams,
}: {
  userId: string;
  initialRegionId: string | null;
  initialTeamId: string | null;
  initialStatus: string;
  regions: RegionOption[];
  teams: TeamOption[];
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    updateParticipantScopeAction,
    { ok: true },
  );
  const [regionId, setRegionId] = useState(initialRegionId ?? '');
  const [teamId, setTeamId] = useState(initialTeamId ?? '');
  const [status, setStatus] = useState(initialStatus);

  const filteredTeams = teams.filter((t) => !regionId || t.region_id === regionId);

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="userId" value={userId} />
      {state.error ? (
        <p className="text-xs text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p className="text-xs text-success" role="status">
          {state.message}
        </p>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-3">
        <select
          name="regionId"
          aria-label="Region peserta"
          value={regionId}
          onChange={(event) => {
            const nextRegion = event.target.value;
            setRegionId(nextRegion);
            if (!teams.some((t) => t.id === teamId && t.region_id === nextRegion)) {
              setTeamId('');
            }
          }}
          className="h-10 rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="">Lintas Region</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>

        <select
          name="teamId"
          aria-label="Tim peserta"
          value={teamId}
          onChange={(event) => setTeamId(event.target.value)}
          className="h-10 rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="">Tanpa Tim</option>
          {filteredTeams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            name="status"
            aria-label="Status akun"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="h-10 flex-1 rounded-md border border-input bg-background px-2.5 text-xs"
          >
            <option value="active">Aktif</option>
            <option value="suspended">Ditangguhkan</option>
            <option value="deactivated">Nonaktif</option>
            <option value="invited">Diundang</option>
          </select>
          <Button
            type="submit"
            size="sm"
            variant="outline"
            className="h-10 shrink-0"
            disabled={pending}
          >
            {pending ? '...' : 'Simpan'}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function AssignRoleForm({
  profiles,
  roles,
  regions,
}: {
  profiles: Array<{ id: string; full_name: string; employee_code: string }>;
  roles: RoleOption[];
  regions: RegionOption[];
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    assignUserRoleAction,
    { ok: true },
  );

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {state.error ? (
        <div
          className="sm:col-span-2 lg:col-span-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {state.error}
        </div>
      ) : null}
      {state.message ? (
        <div
          className="sm:col-span-2 lg:col-span-4 rounded-md border border-success/30 bg-success-surface px-3 py-2 text-sm text-success"
          role="status"
        >
          {state.message}
        </div>
      ) : null}

      <select
        name="userId"
        aria-label="Pilih pengguna"
        className="h-11 rounded-md border border-input bg-card px-3 text-sm"
        required
      >
        <option value="">Pilih pengguna</option>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.full_name} ({p.employee_code})
          </option>
        ))}
      </select>

      <select
        name="roleId"
        aria-label="Pilih peran"
        className="h-11 rounded-md border border-input bg-card px-3 text-sm"
        required
      >
        <option value="">Pilih peran</option>
        {roles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.code} — {r.name}
          </option>
        ))}
      </select>

      <select
        name="regionId"
        aria-label="Scope region reviewer"
        className="h-11 rounded-md border border-input bg-card px-3 text-sm"
      >
        <option value="">Scope default / Global</option>
        {regions.map((r) => (
          <option key={r.id} value={r.id}>
            Scope Region: {r.name}
          </option>
        ))}
      </select>

      <Button type="submit" className="min-h-11" disabled={pending}>
        {pending ? 'Menambahkan...' : 'Tetapkan Peran'}
      </Button>
    </form>
  );
}
