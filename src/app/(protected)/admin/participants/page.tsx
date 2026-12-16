import { Search, Users } from 'lucide-react';
import Link from 'next/link';

import { ControlSubnav } from '@/components/layout/control-subnav';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { DataTable, type DataTableColumn, TablePagination } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input, Label, Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  AssignRoleForm,
  ParticipantManageDialog,
  type ParticipantRoleBadge,
} from '@/features/governance/components/participant-controls';
import { getParticipantManagementRows } from '@/features/governance/server';
import { ROLE_LABELS, type RoleCode } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminParticipantsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    region?: string;
    role?: string;
    status?: string;
    page?: string;
  }>;
}) {
  const admin = await requireWorkspaceAccess('/admin/participants');
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);

  const result = await getParticipantManagementRows({
    q: params.q || undefined,
    regionId: params.region || undefined,
    roleCode: params.role || undefined,
    status: params.status || undefined,
    page,
  });

  const hasFilters = Boolean(params.q || params.region || params.role || params.status);

  function buildPageUrl(nextPage: number) {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.region) query.set('region', params.region);
    if (params.role) query.set('role', params.role);
    if (params.status) query.set('status', params.status);
    if (nextPage > 1) query.set('page', String(nextPage));
    const qs = query.toString();
    return qs ? `/admin/participants?${qs}` : '/admin/participants';
  }

  type ProfileRow = (typeof result.data)[number];

  function mapRoleBadges(profile: ProfileRow): ParticipantRoleBadge[] {
    return (profile.user_roles ?? [])
      .filter((ur) => ur.is_active)
      .map((ur) => {
        const roleRel = Array.isArray(ur.roles) ? ur.roles[0] : ur.roles;
        const regName = result.regions.find((r) => r.id === ur.region_id)?.name ?? null;
        const teamName = result.teams.find((t) => t.id === ur.team_id)?.name ?? null;
        return {
          id: ur.id,
          roleCode: roleRel?.code ?? 'EMPLOYEE',
          regionName: regName,
          teamName,
        };
      });
  }

  function mapEnrollments(userId: string) {
    return result.enrollments
      .filter((enr) => enr.user_id === userId)
      .map((enr) => {
        const campRel = Array.isArray(enr.campaigns) ? enr.campaigns[0] : enr.campaigns;
        return {
          campaignTitle: campRel?.title ?? 'Kompetisi Area 3',
          eligibilityStatus: enr.eligibility_status,
        };
      });
  }

  const columns: DataTableColumn<ProfileRow>[] = [
    {
      key: 'name',
      header: 'Peserta / Pengguna',
      render: (profile) => (
        <div>
          <p className="font-semibold text-foreground">{profile.full_name}</p>
          <p className="text-xs text-muted-foreground">
            {profile.employee_code} · {profile.email}
          </p>
        </div>
      ),
    },
    {
      key: 'region',
      header: 'Wilayah & Tim',
      render: (profile) => {
        const reg = Array.isArray(profile.regions) ? profile.regions[0] : profile.regions;
        const team = Array.isArray(profile.teams) ? profile.teams[0] : profile.teams;
        return (
          <div className="text-xs">
            <p className="font-medium text-foreground">{reg?.name ?? 'Lintas Wilayah'}</p>
            {team?.name ? <p className="text-muted-foreground">{team.name}</p> : null}
          </div>
        );
      },
    },
    {
      key: 'roles',
      header: 'Peran Aktif',
      render: (profile) => {
        const badges = mapRoleBadges(profile);
        return (
          <div className="flex flex-wrap gap-1">
            {badges.map((b) => (
              <Badge key={b.id} variant="navy">
                {ROLE_LABELS[b.roleCode as RoleCode] ?? b.roleCode}
                {b.regionName ? ` · ${b.regionName}` : ''}
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (profile) => <StatusBadge status={profile.status} />,
    },
    {
      key: 'actions',
      header: 'Kelola',
      align: 'right',
      render: (profile) => (
        <ParticipantManageDialog
          userId={profile.id}
          fullName={profile.full_name}
          employeeCode={profile.employee_code}
          initialRegionId={profile.region_id}
          initialTeamId={profile.team_id}
          initialStatus={profile.status}
          activeRoles={mapRoleBadges(profile)}
          enrollments={mapEnrollments(profile.id)}
          regions={result.regions}
          teams={result.teams}
          currentAdminId={admin.id}
        />
      ),
    },
  ];

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Administrasi Program"
        breadcrumbs={[{ label: 'Ringkasan', href: '/admin' }, { label: 'Peserta & Reward' }]}
        title="Peserta, Wilayah & Peran Akses"
        description="Kelola penugasan wilayah, tim, status akun aktif, dan peran otorisasi. Pendaftaran akun baru bersifat undangan atau kelola admin."
        status={`${result.totalCount} Pengguna`}
        actions={
          <Link
            href="/command-center?tab=tools"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Kelola PIC Command Center
          </Link>
        }
      />

      <ControlSubnav
        items={[
          { label: 'Peserta & Peran', href: '/admin/participants', active: true },
          { label: 'Reward & Distribusi', href: '/admin/rewards', active: false },
        ]}
      />

      {result.error ? (
        <StateBanner
          tone="error"
          description={`Data peserta tidak dapat dimuat. ${result.error}`}
        />
      ) : null}

      <details className="group rounded-xl border border-border bg-card shadow-[var(--surface-shadow)]">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-foreground hover:bg-muted/40">
          <span>Tambah atau Ubah Peran Pengguna (Pengaturan Lanjutan)</span>
          <span className="text-xs font-medium text-primary dark:text-brand-gold group-open:hidden">
            Buka Form
          </span>
          <span className="hidden text-xs font-medium text-muted-foreground group-open:inline">
            Tutup Form
          </span>
        </summary>
        <div className="border-t border-border/80 p-4">
          <AssignRoleForm
            profiles={result.allProfiles}
            roles={result.roles}
            regions={result.regions}
            teams={result.teams}
          />
        </div>
      </details>

      <FilterBar
        key={`${params.q ?? ''}:${params.region ?? ''}:${params.role ?? ''}:${params.status ?? ''}`}
        action="/admin/participants"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
      >
        <div className="space-y-1.5">
          <Label htmlFor="part-q" className="text-xs text-muted-foreground">
            Cari Nama / Kode / Email
          </Label>
          <Input
            id="part-q"
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="Ketik nama atau kode peserta..."
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="part-region" className="text-xs text-muted-foreground">
            Wilayah
          </Label>
          <Select id="part-region" name="region" defaultValue={params.region ?? ''}>
            <option value="">Semua Wilayah</option>
            {result.regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="part-role" className="text-xs text-muted-foreground">
            Peran
          </Label>
          <Select id="part-role" name="role" defaultValue={params.role ?? ''}>
            <option value="">Semua Peran</option>
            {result.roles.map((r) => (
              <option key={r.id} value={r.code}>
                {ROLE_LABELS[r.code as RoleCode] ?? r.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="part-status" className="text-xs text-muted-foreground">
            Status Akun
          </Label>
          <Select id="part-status" name="status" defaultValue={params.status ?? ''}>
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="suspended">Ditangguhkan</option>
            <option value="deactivated">Dinonaktifkan</option>
            <option value="invited">Diundang</option>
          </Select>
        </div>

        <div className="flex items-end gap-2">
          <Button type="submit" size="lg" className="flex-1 lg:flex-none">
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Cari</span>
          </Button>
          {hasFilters ? (
            <Link
              href="/admin/participants"
              className={buttonVariants({ variant: 'outline', size: 'lg' })}
            >
              Reset
            </Link>
          ) : null}
        </div>
      </FilterBar>

      {result.data.length > 0 ? (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <DataTable
              rows={result.data}
              rowKey={(row) => row.id}
              columns={columns}
              caption="Daftar peserta, wilayah kerja, peran aktif, dan status akun Area 3"
              renderMobileCard={(profile) => {
                const reg = Array.isArray(profile.regions) ? profile.regions[0] : profile.regions;
                const team = Array.isArray(profile.teams) ? profile.teams[0] : profile.teams;
                const badges = mapRoleBadges(profile);
                return (
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{profile.full_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {profile.employee_code} · {profile.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {reg?.name ?? 'Lintas Wilayah'}
                          {team?.name ? ` · ${team.name}` : ''}
                        </p>
                      </div>
                      <StatusBadge status={profile.status} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        {badges.map((b) => (
                          <Badge key={b.id} variant="navy">
                            {ROLE_LABELS[b.roleCode as RoleCode] ?? b.roleCode}
                            {b.regionName ? ` · ${b.regionName}` : ''}
                          </Badge>
                        ))}
                      </div>
                      <ParticipantManageDialog
                        userId={profile.id}
                        fullName={profile.full_name}
                        employeeCode={profile.employee_code}
                        initialRegionId={profile.region_id}
                        initialTeamId={profile.team_id}
                        initialStatus={profile.status}
                        activeRoles={badges}
                        enrollments={mapEnrollments(profile.id)}
                        regions={result.regions}
                        teams={result.teams}
                        currentAdminId={admin.id}
                      />
                    </div>
                  </div>
                );
              }}
            />
            <TablePagination
              page={result.page}
              totalPages={result.totalPages}
              prevHref={buildPageUrl(result.page - 1)}
              nextHref={buildPageUrl(result.page + 1)}
              summaryText={`Halaman ${result.page} dari ${result.totalPages}`}
            />
          </Card>
        </div>
      ) : (
        <EmptyState
          icon={Users}
          illustration="empty-filter"
          title="Tidak ada peserta ditemukan"
          description="Coba ubah kata kunci pencarian atau reset filter wilayah dan peran."
          action={
            hasFilters ? (
              <Link href="/admin/participants" className={buttonVariants({ variant: 'outline' })}>
                Reset Filter
              </Link>
            ) : undefined
          }
        />
      )}
    </ContentContainer>
  );
}
