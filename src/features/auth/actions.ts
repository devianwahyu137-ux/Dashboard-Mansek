'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { type LoginInput, loginSchema } from '@/features/auth/schemas';
import { getSessionUser, requireSessionUser } from '@/features/auth/server';
import {
  canAccessUserRoute,
  getUniqueRoleCodes,
  resolveV3LandingRoute,
  sanitizeInternalNextPath,
} from '@/lib/auth/rbac';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface AuthActionResult {
  error: string;
}

export interface ProfileActionState {
  ok: boolean;
  message?: string;
  error?: string;
}

export async function signInWithPasswordAction(input: LoginInput): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Data login tidak valid.',
    };
  }

  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return {
      error: 'Konfigurasi layanan autentikasi belum siap. Hubungi administrator sistem.',
    };
  }

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (signInError) {
    if (signInError.status === 429 || signInError.code === 'over_request_rate_limit') {
      return {
        error: 'Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.',
      };
    }
    if (!signInError.status || signInError.status >= 500) {
      return {
        error: 'Layanan autentikasi sedang sibuk atau belum terjangkau. Coba beberapa saat lagi.',
      };
    }
    return {
      error: 'Email atau kata sandi tidak valid, atau akun belum aktif.',
    };
  }

  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    await supabase.auth.signOut().catch(() => undefined);
    return {
      error: 'Profil atau peran akun Anda belum aktif. Silakan hubungi administrator Area 3.',
    };
  }

  const roleCodes = getUniqueRoleCodes(sessionUser);
  const safeNext = sanitizeInternalNextPath(parsed.data.next);
  const destination =
    safeNext && canAccessUserRoute(sessionUser, safeNext)
      ? safeNext
      : resolveV3LandingRoute(sessionUser);

  try {
    await supabase.from('audit_logs').insert({
      actor_id: sessionUser.id,
      actor_role: roleCodes[0] ?? null,
      action: 'auth.login',
      entity_type: 'profile',
      entity_id: sessionUser.id,
      region_id: sessionUser.regionId,
      metadata: { destination },
    });
  } catch {
    // Audit write is best-effort during sign-in; do not block valid authentication.
  }

  redirect(destination);
}

export async function signOutAction(): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient();
    const sessionUser = await getSessionUser();
    if (sessionUser) {
      const roles = getUniqueRoleCodes(sessionUser);
      await supabase.from('audit_logs').insert({
        actor_id: sessionUser.id,
        actor_role: roles[0] ?? null,
        action: 'auth.logout',
        entity_type: 'profile',
        entity_id: sessionUser.id,
        region_id: sessionUser.regionId,
        metadata: { source: 'server_action' },
      });
    }
    await supabase.auth.signOut();
  } catch {
    // Ignore transient sign-out failure and clear redirect to /login.
  }
  redirect('/login');
}

export async function updateOwnProfileAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requireSessionUser();
  const parsed = z
    .object({
      fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
      preferredLocale: z.enum(['id-ID', 'en-US']),
    })
    .safeParse({
      fullName: formData.get('fullName'),
      preferredLocale: formData.get('preferredLocale') ?? 'id-ID',
    });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Data profil tidak valid.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.fullName,
      preferred_locale: parsed.data.preferredLocale,
    })
    .eq('id', user.id);

  if (error) {
    return {
      ok: false,
      error: 'Profil tidak dapat diperbarui saat ini.',
    };
  }

  revalidatePath('/profile');
  revalidatePath('/home');
  revalidatePath('/employee/profile');
  revalidatePath('/employee');
  revalidatePath('/reviewer');
  revalidatePath('/admin');
  revalidatePath('/management');
  return { ok: true, message: 'Preferensi profil berhasil disimpan.' };
}
