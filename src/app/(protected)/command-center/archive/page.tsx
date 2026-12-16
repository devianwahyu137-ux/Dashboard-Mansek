import { redirect } from 'next/navigation';

import { requireWorkspaceAccess } from '@/features/auth/server';

export const dynamic = 'force-dynamic';

export default async function CommandCenterArchiveRedirectPage() {
  await requireWorkspaceAccess('/command-center/archive');
  redirect('/command-center?tab=kegiatan&view=arsip');
}
