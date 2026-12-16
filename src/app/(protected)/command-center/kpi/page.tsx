import { redirect } from 'next/navigation';

import { requireWorkspaceAccess } from '@/features/auth/server';

export const dynamic = 'force-dynamic';

export default async function CommandCenterKpiRedirectPage() {
  await requireWorkspaceAccess('/command-center/kpi');
  redirect('/command-center?tab=performa');
}
