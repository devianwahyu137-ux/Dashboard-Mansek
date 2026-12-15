import { NextResponse } from 'next/server';

import { isSupabasePublicConfigured } from '@/lib/env';
import { BUSINESS_TIMEZONE, formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export async function GET() {
  const now = new Date();
  return NextResponse.json(
    {
      status: 'ok',
      service: 'area3-performance-hub',
      timezone: BUSINESS_TIMEZONE,
      timestampUtc: now.toISOString(),
      timestampJakarta: formatJakartaDateTime(now),
      supabaseConfigured: isSupabasePublicConfigured(),
    },
    { status: 200 },
  );
}
