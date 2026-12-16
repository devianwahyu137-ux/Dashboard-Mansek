import { redirect } from 'next/navigation';

import { requireWorkspaceAccess } from '@/features/auth/server';

export const dynamic = 'force-dynamic';

export default async function CommandCenterRadarRedirectPage() {
  await requireWorkspaceAccess('/command-center/radar');
  redirect('/command-center?tab=agenda');
}
