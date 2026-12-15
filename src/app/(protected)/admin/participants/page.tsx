import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  AssignRoleForm,
  ParticipantScopeControls,
} from '@/features/governance/components/participant-controls';
import { getParticipantManagementRows } from '@/features/governance/server';

export const dynamic = 'force-dynamic';

export default async function AdminParticipantsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireWorkspaceAccess('/admin/participants');
  const params = await searchParams;
  const result = await getParticipantManagementRows(params.q);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Participant Management"
        breadcrumbs={[{ label: 'Ringkasan', href: '/admin' }, { label: 'Peserta & Role' }]}
        title="Peserta, Region &amp; Role"
        description="Kelola wilayah, tim, status akun (aktif/ditangguhkan/nonaktif), dan penugasan peran pengguna. Registrasi publik dan penghapusan riwayat dinonaktifkan."
      />

      {result.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Data peserta tidak dapat dimuat. {result.error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Tetapkan Peran / Scope Reviewer</CardTitle>
        </CardHeader>
        <CardContent>
          <AssignRoleForm profiles={result.data} roles={result.roles} regions={result.regions} />
        </CardContent>
      </Card>

      <form action="/admin/participants" className="flex flex-col gap-2 sm:flex-row">
        <input
          name="q"
          defaultValue={params.q ?? ''}
          placeholder="Cari nama lengkap atau kode employee..."
          className="h-11 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-sm"
        />
        <button
          type="submit"
          className="min-h-11 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground"
        >
          Cari Peserta
        </button>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Daftar Peserta ({result.data.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {result.data.length ? (
            <div className="divide-y divide-border">
              {result.data.map((profile) => {
                const region = Array.isArray(profile.regions)
                  ? profile.regions[0]
                  : profile.regions;
                const team = Array.isArray(profile.teams) ? profile.teams[0] : profile.teams;
                const activeRoles = (profile.user_roles ?? []).filter((ur) => ur.is_active);
                return (
                  <article key={profile.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold">{profile.full_name}</p>
                          <StatusBadge status={profile.status} />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <span className="font-mono">{profile.employee_code}</span> ·{' '}
                          {profile.email} · {region?.name ?? 'Global'}{' '}
                          {team?.name ? `· ${team.name}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {activeRoles.map((ur) => {
                          const roleRel = Array.isArray(ur.roles) ? ur.roles[0] : ur.roles;
                          return (
                            <Badge key={ur.id} variant="gold">
                              {roleRel?.code ?? 'ROLE'}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>

                    <ParticipantScopeControls
                      userId={profile.id}
                      initialRegionId={profile.region_id}
                      initialTeamId={profile.team_id}
                      initialStatus={profile.status}
                      regions={result.regions}
                      teams={result.teams}
                    />
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Tidak ada peserta yang cocok dengan pencarian.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
