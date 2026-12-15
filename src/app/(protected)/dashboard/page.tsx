import { redirect } from 'next/navigation';

import { requireSessionUser } from '@/features/auth/server';
import { getUniqueRoleCodes, resolveDefaultRouteForRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function DashboardRedirectPage() {
  const user = await requireSessionUser();
  redirect(resolveDefaultRouteForRoles(getUniqueRoleCodes(user)));
}
