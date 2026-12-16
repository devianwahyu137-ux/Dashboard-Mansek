import { redirect } from 'next/navigation';

import { requireWorkspaceAccess } from '@/features/auth/server';

export const dynamic = 'force-dynamic';

/** Legacy /reviewer summary merged into actionable Beranda Pengelola (/home). */
export default async function ReviewerWorkspacePage() {
  await requireWorkspaceAccess('/reviewer');
  redirect('/home');
}
