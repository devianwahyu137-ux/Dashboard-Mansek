import { RegionalAccentMark } from '@/components/arena/illustrations';
import { MotionPreferenceToggle } from '@/components/layout/motion-preference-toggle';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { ProfilePreferencesForm } from '@/features/auth/components/profile-preferences-form';
import { type AuthorizedUser, getUniqueRoleCodes, ROLE_LABELS } from '@/lib/auth/rbac';

interface ProfilePageViewProps {
  user: AuthorizedUser;
  breadcrumbRoot: { label: string; href: string };
}

export function ProfilePageView({ user, breadcrumbRoot }: ProfilePageViewProps) {
  const roles = getUniqueRoleCodes(user);

  return (
    <ContentContainer variant="focused" className="space-y-6">
      <PageHeader
        eyebrow="Menu Akun"
        breadcrumbs={[breadcrumbRoot, { label: 'Profil & Preferensi' }]}
        title="Profil & Preferensi Akun"
        description="Informasi identitas, cakupan organisasi, peran aktif, serta pengaturan tampilan dan animasi."
      />

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle>Identitas Terdaftar</CardTitle>
            <StatusBadge status={user.status} />
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs text-muted-foreground">Nama lengkap</p>
              <p className="mt-1 font-semibold">{user.fullName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Kode peserta</p>
              <p className="mt-1 text-sm font-medium tabular-nums">{user.employeeCode}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Email akun</p>
              <p className="mt-1 text-sm break-all">{user.email}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cakupan Organisasi &amp; Peran</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs text-muted-foreground">Wilayah</p>
              <p className="mt-1 flex items-center gap-2 text-sm font-medium">
                <RegionalAccentMark regionName={user.regionName} />
                <span>{user.regionName ?? 'Lintas Wilayah / Pusat'}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Tim</p>
              <p className="mt-1 text-sm font-medium">{user.teamName ?? 'Belum ditetapkan'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Peran Terdaftar</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {roles.map((role) => (
                  <Badge key={role} variant="navy">
                    {ROLE_LABELS[role]}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Tampilan &amp; Kenyamanan Gerak</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-elevated/60 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-foreground">Tema Antarmuka</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  Beralih antara tampilan Mode Terang dan Mode Gelap pada perangkat ini.
                </p>
              </div>
              <ThemeToggle />
            </div>
            <MotionPreferenceToggle />
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Pengaturan Profil &amp; Format Waktu</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfilePreferencesForm
              initialFullName={user.fullName}
              initialLocale={user.preferredLocale}
            />
          </CardContent>
        </Card>
      </div>
    </ContentContainer>
  );
}
