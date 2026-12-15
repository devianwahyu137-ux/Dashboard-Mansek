import { createClient } from '@supabase/supabase-js';

import { getServerEnv } from '@/lib/env';

/**
 * Privileged server-only Supabase admin client.
 * NEVER import this file into Client Components or browser-exposed code.
 */
export function createSupabaseAdminClient() {
  const env = getServerEnv();
  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for server-side admin operations.');
  }

  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
