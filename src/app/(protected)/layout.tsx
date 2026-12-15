import type { ReactNode } from 'react';

import { AppShell } from '@/components/layout/app-shell';
import { requireSessionUser } from '@/features/auth/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const user = await requireSessionUser();
  const jakartaTimestamp = formatJakartaDateTime(new Date());

  return (
    <AppShell user={user} jakartaTimestamp={jakartaTimestamp}>
      {children}
    </AppShell>
  );
}
