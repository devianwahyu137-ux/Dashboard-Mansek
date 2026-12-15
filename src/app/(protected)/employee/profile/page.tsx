import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ProfilePreferencesForm } from '@/features/auth/components/profile-preferences-form';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getUniqueRoleCodes, ROLE_LABELS } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function EmployeeProfilePage() {
  const user = await requireWorkspaceAccess('/employee/profile');
  const roles = getUniqueRoleCodes(user);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Pengaturan Akun"
        breadcrumbs={[{ label: 'Ringkasan', href: '/employee' }, { label: 'Profil' }]}
        title="Profil Employee"
        description="Informasi identitas, region, tim, peran aktif, serta pengaturan tampilan yang diizinkan oleh kebijakan."
      />

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Identitas Karyawan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs text-muted-foreground">Nama lengkap</p>
              <p className="mt-1 font-semibold">{user.fullName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Kode employee</p>
              <p className="mt-1 font-mono text-sm tabular-nums">{user.employeeCode}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Email akun</p>
              <p className="mt-1 text-sm">{user.email}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cakupan Organisasi &amp; Peran</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs text-muted-foreground">Region</p>
              <p className="mt-1 text-sm font-medium">{user.regionName ?? 'Belum ditetapkan'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Tim</p>
              <p className="mt-1 text-sm font-medium">{user.teamName ?? 'Belum ditetapkan'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Peran Terdaftar</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {roles.map((role) => (
                  <Badge key={role} variant="gold">
                    {ROLE_LABELS[role]}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Pengaturan Profil yang Diizinkan</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfilePreferencesForm
              initialFullName={user.fullName}
              initialLocale={user.preferredLocale}
            />
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Preferensi Tema</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Mode Terang / Gelap</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Preferensi tema tampilan disimpan secara lokal pada browser Anda.
              </p>
            </div>
            <ThemeToggle />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
