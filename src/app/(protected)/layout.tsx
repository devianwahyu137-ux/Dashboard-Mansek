import type { ReactNode } from 'react';

import { AppShell, type ShellNotificationItem } from '@/components/layout/app-shell';
import { requireSessionUser } from '@/features/auth/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const user = await requireSessionUser();
  const supabase = await createSupabaseServerClient();

  const [{ count }, { data: recentNotifs }] = await Promise.all([
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false),
    supabase
      .from('notifications')
      .select('id, title, body, entity_type, entity_id, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  return (
    <AppShell
      user={user}
      unreadNotifications={count ?? 0}
      notifications={(recentNotifs ?? []) as ShellNotificationItem[]}
    >
      {children}
    </AppShell>
  );
}
