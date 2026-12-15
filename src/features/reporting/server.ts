import { z } from 'zod';

import { computeParticipationRate } from '@/features/reporting/metrics';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface ReportingFilters {
  campaignId?: string;
  regionId?: string;
  categoryId?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}

const filterSchema = z.object({
  campaignId: z.string().uuid().optional(),
  regionId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  status: z.string().max(40).optional(),
  dateFrom: z.string().date().optional(),
  dateTo: z.string().date().optional(),
});

export async function getReportingData(rawFilters: ReportingFilters) {
  const parsed = filterSchema.safeParse(rawFilters);
  if (!parsed.success) {
    return { error: 'Filter laporan tidak valid.', data: null };
  }

  const filters = parsed.data;
  const supabase = await createSupabaseServerClient();

  const [campaigns, regions, categories, submissions, ledger, participants, rewards] =
    await Promise.all([
      supabase.from('campaigns').select('id,title,status').order('title'),
      supabase.from('regions').select('id,name').order('name'),
      supabase.from('categories').select('id,name').order('display_order'),
      supabase
        .from('submissions')
        .select(
          'id,campaign_id,activity_id,user_id,region_id,claimed_points,awarded_points,status,submitted_at,reviewed_at,activities(category_id,categories(name)),campaigns(title),regions(name)',
        )
        .order('submitted_at', { ascending: false })
        .limit(500),
      supabase
        .from('point_ledger')
        .select('campaign_id,region_id,category_id,entry_type,points_delta,created_at')
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('campaign_participants')
        .select('campaign_id,user_id,region_id,eligibility_status'),
      supabase
        .from('reward_awards')
        .select('reward_id,campaign_id,region_id,status,awarded_at')
        .limit(500),
    ]);

  const queryError =
    campaigns.error?.message ??
    regions.error?.message ??
    categories.error?.message ??
    submissions.error?.message ??
    ledger.error?.message ??
    participants.error?.message ??
    rewards.error?.message;

  if (queryError) {
    return { error: queryError, data: null };
  }

  let submissionRows = submissions.data ?? [];
  let ledgerRows = ledger.data ?? [];
  let participantRows = participants.data ?? [];
  let rewardRows = rewards.data ?? [];

  if (filters.campaignId) {
    submissionRows = submissionRows.filter((row) => row.campaign_id === filters.campaignId);
    ledgerRows = ledgerRows.filter((row) => row.campaign_id === filters.campaignId);
    participantRows = participantRows.filter((row) => row.campaign_id === filters.campaignId);
    rewardRows = rewardRows.filter((row) => row.campaign_id === filters.campaignId);
  }
  if (filters.regionId) {
    submissionRows = submissionRows.filter((row) => row.region_id === filters.regionId);
    ledgerRows = ledgerRows.filter((row) => row.region_id === filters.regionId);
    participantRows = participantRows.filter((row) => row.region_id === filters.regionId);
    rewardRows = rewardRows.filter((row) => row.region_id === filters.regionId);
  }
  if (filters.status) {
    submissionRows = submissionRows.filter((row) => row.status === filters.status);
  }
  if (filters.categoryId) {
    submissionRows = submissionRows.filter((row) => {
      const activity = Array.isArray(row.activities) ? row.activities[0] : row.activities;
      return activity?.category_id === filters.categoryId;
    });
    ledgerRows = ledgerRows.filter((row) => row.category_id === filters.categoryId);
  }
  if (filters.dateFrom) {
    submissionRows = submissionRows.filter(
      (row) => !row.submitted_at || row.submitted_at >= `${filters.dateFrom}T00:00:00.000Z`,
    );
  }
  if (filters.dateTo) {
    submissionRows = submissionRows.filter(
      (row) => !row.submitted_at || row.submitted_at <= `${filters.dateTo}T23:59:59.999Z`,
    );
  }

  const statusCounts = submissionRows.reduce<Record<string, number>>((counts, row) => {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    return counts;
  }, {});

  const totalSubmissions = submissionRows.length;
  const eligibleParticipantRows = participantRows.filter(
    (row) => row.eligibility_status === 'eligible',
  );
  const eligibleParticipants = eligibleParticipantRows.length;
  const approvedSubmissions = statusCounts.approved ?? 0;
  const pendingSubmissions = (statusCounts.submitted ?? 0) + (statusCounts.under_review ?? 0);

  const approvedTurnaroundHours = submissionRows
    .filter((row) => row.submitted_at && row.reviewed_at)
    .map((row) => {
      const start = new Date(row.submitted_at as string).getTime();
      const end = new Date(row.reviewed_at as string).getTime();
      return Math.max(0, (end - start) / 3_600_000);
    });

  const averageTurnaroundHours = approvedTurnaroundHours.length
    ? approvedTurnaroundHours.reduce((sum, value) => sum + value, 0) /
      approvedTurnaroundHours.length
    : 0;

  const categoryPoints = (categories.data ?? []).map((category) => ({
    id: category.id,
    name: category.name,
    points: ledgerRows
      .filter((row) => row.category_id === category.id)
      .reduce((sum, row) => sum + row.points_delta, 0),
  }));

  const regionalPoints = (regions.data ?? []).map((region) => ({
    id: region.id,
    name: region.name,
    points: ledgerRows
      .filter((row) => row.region_id === region.id)
      .reduce((sum, row) => sum + row.points_delta, 0),
  }));

  return {
    error: null,
    data: {
      filters,
      campaignOptions: campaigns.data ?? [],
      regionOptions: regions.data ?? [],
      categoryOptions: categories.data ?? [],
      metrics: {
        eligibleParticipants,
        totalSubmissions,
        approvedSubmissions,
        rejectedSubmissions: statusCounts.rejected ?? 0,
        pendingSubmissions,
        approvalRate:
          totalSubmissions === 0 ? 0 : Math.round((approvedSubmissions / totalSubmissions) * 100),
        participationRate: computeParticipationRate(eligibleParticipantRows, submissionRows),
        averageTurnaroundHours: Math.round(averageTurnaroundHours * 10) / 10,
        rewardAssignments: rewardRows.length,
        rewardedDelivered: rewardRows.filter((row) => row.status === 'fulfilled').length,
        totalAwardedPoints: ledgerRows.reduce((sum, row) => sum + row.points_delta, 0),
      },
      statusCounts,
      categoryPoints,
      regionalPoints,
      submissions: submissionRows.slice(0, 100),
    },
  };
}
