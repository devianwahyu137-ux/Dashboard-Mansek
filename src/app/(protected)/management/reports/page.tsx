import { requireWorkspaceAccess } from '@/features/auth/server';
import { ReportingDashboard } from '@/features/reporting/components/reporting-dashboard';
import { getReportingData } from '@/features/reporting/server';

export const dynamic = 'force-dynamic';

export default async function ManagementReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requireWorkspaceAccess('/management/reports');
  const params = await searchParams;
  const value = (key: string) =>
    typeof params[key] === 'string' ? (params[key] as string) : undefined;
  const pageParam = value('page');
  const result = await getReportingData({
    campaignId: value('campaign'),
    regionId: value('region'),
    categoryId: value('category'),
    status: value('status'),
    dateFrom: value('dateFrom'),
    dateTo: value('dateTo'),
    page: pageParam ? Number.parseInt(pageParam, 10) || 1 : undefined,
  });

  return <ReportingDashboard basePath="/management" result={result} />;
}
