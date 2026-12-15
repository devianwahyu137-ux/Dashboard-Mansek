import { NextResponse } from 'next/server';

import { getSessionUser } from '@/features/auth/server';
import { getUniqueRoleCodes } from '@/lib/auth/rbac';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
    }
  }

  try {
    const supabase = await createSupabaseServerClient();
    const sessionUser = await getSessionUser();
    if (sessionUser) {
      await supabase.from('audit_logs').insert({
        actor_id: sessionUser.id,
        actor_role: getUniqueRoleCodes(sessionUser)[0] ?? null,
        action: 'auth.logout',
        entity_type: 'profile',
        entity_id: sessionUser.id,
        region_id: sessionUser.regionId,
        metadata: { source: 'post_route' },
      });
    }
    await supabase.auth.signOut();
  } catch {
    // Redirect cleanly to /login even if Supabase session is already invalid or unreachable.
  }

  return NextResponse.redirect(new URL('/login', request.url), { status: 303 });
}
