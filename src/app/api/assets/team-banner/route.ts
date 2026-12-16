import { NextResponse } from 'next/server';

import { readLocalTeamBannerBytes } from '@/lib/assets/team-banner';

export const dynamic = 'force-dynamic';

export async function GET() {
  const asset = readLocalTeamBannerBytes();
  if (!asset) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(asset.buffer), {
    status: 200,
    headers: {
      'Content-Type': asset.mimeType,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
