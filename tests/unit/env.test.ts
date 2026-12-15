import { describe, expect, it } from 'vitest';

import { getPublicEnv, getServerEnv, isSupabasePublicConfigured } from '@/lib/env';

describe('environment validation', () => {
  it('parses valid public environment variables', () => {
    const env = getPublicEnv({
      NEXT_PUBLIC_APP_NAME: 'AREA 3 — Performance & Rewards Hub',
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-placeholder-key',
    });

    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321');
    expect(env.NEXT_PUBLIC_APP_NAME).toContain('AREA 3');
  });

  it('rejects malformed Supabase URL', () => {
    expect(() =>
      getPublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-placeholder-key',
      }),
    ).toThrow(/Invalid public environment configuration/);
  });

  it('reports non-throwing configuration status accurately', () => {
    expect(
      isSupabasePublicConfigured({
        NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-placeholder-key',
      }),
    ).toBe(true);

    expect(
      isSupabasePublicConfigured({
        NEXT_PUBLIC_SUPABASE_URL: '',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
      }),
    ).toBe(false);
  });

  it('blocks getServerEnv execution when window is defined (browser guard)', () => {
    expect(() =>
      getServerEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-placeholder-key',
        SUPABASE_SERVICE_ROLE_KEY: 'secret-role-key',
      }),
    ).toThrow(/cannot be executed in browser context/);
  });
});
