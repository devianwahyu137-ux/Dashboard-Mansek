import { ProfilePageView } from '@/features/auth/components/profile-page-view';
import { requireWorkspaceAccess } from '@/features/auth/server';

export const dynamic = 'force-dynamic';

export default async function EmployeeProfilePage() {
  const user = await requireWorkspaceAccess('/employee/profile');

  return <ProfilePageView user={user} breadcrumbRoot={{ label: 'Beranda', href: '/employee' }} />;
}
