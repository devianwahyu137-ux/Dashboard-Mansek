import { getSessionUser } from '@/features/auth/server';
import { canViewCommandCenter } from '@/lib/auth/rbac';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: 'Autentikasi diperlukan.' }, { status: 401 });
  }
  if (!canViewCommandCenter(user)) {
    return Response.json(
      { error: 'Akses ekspor KPI Command Center tidak diizinkan.' },
      { status: 403 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('cc_kpi_snapshots')
    .select('id, period_month, capture_mode, note, snapshot_payload, captured_at')
    .order('captured_at', { ascending: false })
    .limit(500);

  if (error) {
    return Response.json({ error: 'Gagal memuat riwayat KPI.' }, { status: 500 });
  }

  return new Response(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        timezone: 'Asia/Jakarta',
        snapshots: data ?? [],
      },
      null,
      2,
    ),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="Area3-KPI-History.json"',
        'Cache-Control': 'no-store',
      },
    },
  );
}
