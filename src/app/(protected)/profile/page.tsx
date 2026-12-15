import { ProfilePageView } from '@/features/auth/components/profile-page-view';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getUniqueRoleCodes, resolveDefaultRouteForRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function SharedProfilePage() {
  const user = await requireWorkspaceAccess('/profile');
  const homeHref = resolveDefaultRouteForRoles(getUniqueRoleCodes(user));

  return (
    <ProfilePageView
      user={user}
      breadcrumbRoot={{
        label: homeHref === '/employee' ? 'Beranda' : 'Ringkasan',
        href: homeHref,
      }}
    />
  );
}
