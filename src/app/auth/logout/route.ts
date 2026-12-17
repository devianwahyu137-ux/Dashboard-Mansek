import { NextResponse } from 'next/server';

import { getSessionUser } from '@/features/auth/server';
import { getUniqueRoleCodes } from '@/lib/auth/rbac';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  const forwardedHostHeader = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || null;
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  if (origin && (host || forwardedHostHeader)) {
    try {
      const originHost = new URL(origin).host;
      const validOriginHosts = new Set([host, forwardedHostHeader].filter(Boolean));
      if (!validOriginHosts.has(originHost)) {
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

  const reqHost = request.headers.get('host');
  const forwardedHost = request.headers.get('x-forwarded-host');
  const defaultProto = request.url.startsWith('http://') ? 'http' : 'https';
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const configuredHost = (() => {
    try {
      return configuredAppUrl ? new URL(configuredAppUrl).host : null;
    } catch {
      return null;
    }
  })();
  const allowedHosts = new Set([reqHost, configuredHost].filter((h): h is string => Boolean(h)));
  const safeHost =
    forwardedHost && allowedHosts.has(forwardedHost)
      ? forwardedHost
      : reqHost && !reqHost.startsWith('0.0.0.0')
        ? reqHost
        : null;

  let redirectBase = request.url;
  if (safeHost) {
    const safeProto =
      forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : defaultProto;
    redirectBase = `${safeProto}://${safeHost}`;
  } else if (configuredAppUrl) {
    redirectBase = configuredAppUrl;
  }

  return NextResponse.redirect(new URL('/login', redirectBase), { status: 303 });
}
