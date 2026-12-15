import { redirect } from 'next/navigation';

import { getSessionUser } from '@/features/auth/server';
import { getUniqueRoleCodes, resolveDefaultRouteForRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const destination = resolveDefaultRouteForRoles(getUniqueRoleCodes(user));
  redirect(destination);
}
