import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

import { isProtectedPath, sanitizeInternalNextPath } from '@/lib/auth/rbac';
import { isSupabasePublicConfigured } from '@/lib/env';

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { pathname, search } = request.nextUrl;
  const protectedRoute = isProtectedPath(pathname);

  if (!isSupabasePublicConfigured()) {
    if (protectedRoute) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      const safeNext = sanitizeInternalNextPath(`${pathname}${search}`);
      if (safeNext) loginUrl.searchParams.set('next', safeNext);
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  let hasAuthenticatedUser = false;

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => {
              request.cookies.set(name, value);
            });
            supabaseResponse = NextResponse.next({
              request,
            });
            cookiesToSet.forEach(({ name, value, options }) => {
              supabaseResponse.cookies.set(name, value, options);
            });
          },
        },
      },
    );

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    hasAuthenticatedUser = Boolean(user && !error);
  } catch {
    hasAuthenticatedUser = false;
  }

  if (protectedRoute && !hasAuthenticatedUser) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    const safeNext = sanitizeInternalNextPath(`${pathname}${search}`);
    if (safeNext) {
      loginUrl.searchParams.set('next', safeNext);
    }
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
