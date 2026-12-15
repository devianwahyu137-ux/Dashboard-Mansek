import type { NextRequest } from 'next/server';

import { getSessionUser } from '@/features/auth/server';
import { submissionsToCsv, type ExportSubmissionRow } from '@/features/reporting/csv';
import { getReportingData } from '@/features/reporting/server';
import { getUniqueRoleCodes } from '@/lib/auth/rbac';
import { formatSubmissionStatusLabel } from '@/lib/presentation/labels';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: 'Autentikasi diperlukan.' }, { status: 401 });
  }
  const roles = getUniqueRoleCodes(user);
  if (!roles.includes('ADMIN') && !roles.includes('MANAGEMENT')) {
    return Response.json({ error: 'Akses laporan tidak diizinkan.' }, { status: 403 });
  }

  const search = request.nextUrl.searchParams;
  const result = await getReportingData({
    campaignId: search.get('campaign') ?? undefined,
    regionId: search.get('region') ?? undefined,
    categoryId: search.get('category') ?? undefined,
    status: search.get('status') ?? undefined,
    dateFrom: search.get('dateFrom') ?? undefined,
    dateTo: search.get('dateTo') ?? undefined,
  });

  if (result.error || !result.data) {
    return Response.json({ error: result.error ?? 'Laporan tidak dapat dibuat.' }, { status: 400 });
  }

  const rows: ExportSubmissionRow[] = result.data.exportSubmissions.map((row) => {
    const camp = Array.isArray(row.campaigns) ? row.campaigns[0] : row.campaigns;
    const reg = Array.isArray(row.regions) ? row.regions[0] : row.regions;
    const act = Array.isArray(row.activities) ? row.activities[0] : row.activities;
    const cat = act ? (Array.isArray(act.categories) ? act.categories[0] : act.categories) : null;

    return {
      id: row.id,
      campaign_id: row.campaign_id,
      region_id: row.region_id,
      status: row.status,
      claimed_points: row.claimed_points,
      awarded_points: row.awarded_points,
      submitted_at: row.submitted_at ? formatJakartaDateTime(row.submitted_at) : null,
      reviewed_at: row.reviewed_at ? formatJakartaDateTime(row.reviewed_at) : null,
      campaign_title: camp?.title ?? '',
      region_name: reg?.name ?? '',
      category_name: cat?.name ?? '',
      activity_name: act?.name ?? '',
      status_label: formatSubmissionStatusLabel(row.status),
    };
  });

  const csv = submissionsToCsv(rows);
  return new Response(`\ufeff${csv}`, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="area3-submissions-report.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
