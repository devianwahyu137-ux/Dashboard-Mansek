import { redirect } from 'next/navigation';

import { requireWorkspaceAccess } from '@/features/auth/server';

export const dynamic = 'force-dynamic';

/** Legacy /admin dashboard merged into unified Beranda Pengelola (/home). */
export default async function AdminWorkspacePage() {
  await requireWorkspaceAccess('/admin');
  redirect('/home');
}
