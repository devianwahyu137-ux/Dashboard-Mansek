import { ProfilePageView } from '@/features/auth/components/profile-page-view';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { resolveV3LandingRoute } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function SharedProfilePage() {
  const user = await requireWorkspaceAccess('/profile');
  const homeHref = resolveV3LandingRoute(user);

  return (
    <ProfilePageView
      user={user}
      breadcrumbRoot={{
        label:
          homeHref === '/home' || homeHref === '/employee'
            ? 'Beranda'
            : homeHref === '/command-center'
              ? 'Command Center'
              : 'Ringkasan',
        href: homeHref,
      }}
    />
  );
}
