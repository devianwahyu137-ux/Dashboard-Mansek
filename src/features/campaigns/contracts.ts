import { z } from 'zod';

export const campaignStatusSchema = z.enum([
  'draft',
  'active',
  'paused',
  'closed',
  'finalized',
  'archived',
]);
export type CampaignStatus = z.infer<typeof campaignStatusSchema>;

/** Mirrors PostgreSQL is_campaign_eligible() for UI presentation without replacing server/RLS enforcement. */
export function isUserEligibleForCampaign(options: {
  campaign: {
    id: string;
    eligibility_mode: 'open_all' | 'enrolled_only' | string;
    target_region_id?: string | null;
  };
  userRegionId: string | null;
  enrolledCampaignIds: readonly string[];
  excludedCampaignIds?: readonly string[];
}): boolean {
  const { campaign, userRegionId, enrolledCampaignIds, excludedCampaignIds = [] } = options;
  if (campaign.target_region_id && campaign.target_region_id !== userRegionId) {
    return false;
  }
  if (campaign.eligibility_mode === 'enrolled_only') {
    return enrolledCampaignIds.includes(campaign.id);
  }
  if (excludedCampaignIds.includes(campaign.id)) {
    return false;
  }
  return Boolean(userRegionId);
}

export const categoryContractSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(2),
  name: z.string().min(2),
  isSubmittable: z.boolean(),
  isActive: z.boolean(),
});

export type CategoryContract = z.infer<typeof categoryContractSchema>;

/** Master Leaderboard is an aggregate ranking view and MUST NEVER accept direct submissions. */
export function isCategorySubmittable(
  category: Pick<CategoryContract, 'code' | 'isSubmittable' | 'isActive'>,
): boolean {
  if (!category.isActive || !category.isSubmittable) return false;
  return category.code.toUpperCase() !== 'MASTER_LEADERBOARD';
}

export function resolveCampaignRewardSummary<
  TReward extends {
    id: string;
    title: string;
    campaign_id: string | null;
    min_points_required: number | null;
  },
>(rewards: readonly TReward[], campaignId: string | undefined, verifiedPoints: number) {
  const scopedRewards = campaignId
    ? rewards.filter((r) => !r.campaign_id || r.campaign_id === campaignId)
    : rewards;
  const sortedPointTargets = [...scopedRewards]
    .filter((r) => (r.min_points_required ?? 0) > 0)
    .sort((a, b) => (a.min_points_required ?? 0) - (b.min_points_required ?? 0));

  const nextReward = sortedPointTargets.find((r) => (r.min_points_required ?? 0) > verifiedPoints);
  const highestMilestone = sortedPointTargets[sortedPointTargets.length - 1];
  const targetReward = nextReward ?? highestMilestone;
  const targetPoints = targetReward?.min_points_required ?? 0;
  const pointsNeeded = nextReward
    ? Math.max(0, (nextReward.min_points_required ?? 0) - verifiedPoints)
    : 0;
  const targetMet = Boolean(targetPoints > 0 && verifiedPoints >= targetPoints);

  return {
    scopedRewards,
    nextReward,
    targetReward,
    targetPoints,
    pointsNeeded,
    targetMet,
  };
}

export function buildCategoryShowcase(options: {
  categories: readonly { id: string; code: string; name: string; description: string }[];
  activities: readonly {
    campaign_id: string;
    category_id: string;
    point_rules: readonly {
      base_points: number;
      max_points: number;
      is_placeholder_demo: boolean;
    }[];
  }[];
  campaignId?: string;
}) {
  return options.categories.map((cat) => {
    const matchingActivities = options.activities.filter(
      (act) =>
        act.category_id === cat.id &&
        (!options.campaignId || act.campaign_id === options.campaignId),
    );
    const rules = matchingActivities
      .map((act) => act.point_rules[0])
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    const minP = rules.length ? Math.min(...rules.map((r) => r.base_points)) : 0;
    const maxP = rules.length ? Math.max(...rules.map((r) => r.max_points)) : 0;
    const pointsRangeLabel =
      rules.length === 0 ? 'Belum diatur' : minP === maxP ? `${minP} poin` : `${minP}–${maxP} poin`;

    return {
      id: cat.id,
      code: cat.code,
      name: cat.name,
      description: cat.description,
      activitiesCount: matchingActivities.length,
      pointsRangeLabel,
      contextNote: cat.description,
      isDemo: rules.some((r) => r.is_placeholder_demo),
    };
  });
}
