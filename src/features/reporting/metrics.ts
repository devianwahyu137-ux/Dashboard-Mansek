export interface EligibilityPair {
  campaign_id: string;
  user_id: string;
  region_id?: string | null;
}

export function resolveEligibleCampaignPairs(options: {
  campaigns: ReadonlyArray<{
    id: string;
    status: string;
    eligibility_mode: 'open_all' | 'enrolled_only' | string;
    target_region_id: string | null;
  }>;
  participants: ReadonlyArray<{
    campaign_id: string;
    user_id: string;
    region_id: string | null;
    eligibility_status: string;
  }>;
  employeeProfiles: ReadonlyArray<{
    id: string;
    region_id: string | null;
    status: string;
    hasEmployeeRole: boolean;
  }>;
  campaignFilterId?: string;
  regionFilterId?: string;
}): EligibilityPair[] {
  const pairMap = new Map<string, EligibilityPair>();
  const targetCampaigns = options.campaigns.filter((campaign) => {
    if (options.campaignFilterId) return campaign.id === options.campaignFilterId;
    return ['active', 'closed', 'finalized'].includes(campaign.status);
  });

  const participantLookup = new Map<string, { region_id: string | null; status: string }>();
  for (const row of options.participants) {
    participantLookup.set(`${row.campaign_id}:${row.user_id}`, {
      region_id: row.region_id,
      status: row.eligibility_status,
    });
  }

  const activeProfileIds = new Set(
    options.employeeProfiles
      .filter((profile) => profile.status === 'active')
      .map((profile) => profile.id),
  );

  for (const campaign of targetCampaigns) {
    if (campaign.eligibility_mode === 'enrolled_only') {
      for (const row of options.participants) {
        if (row.campaign_id !== campaign.id || row.eligibility_status !== 'eligible') continue;
        if (!activeProfileIds.has(row.user_id)) continue;
        if (options.regionFilterId && row.region_id !== options.regionFilterId) continue;
        if (campaign.target_region_id && row.region_id !== campaign.target_region_id) continue;
        pairMap.set(`${campaign.id}:${row.user_id}`, {
          campaign_id: campaign.id,
          user_id: row.user_id,
          region_id: row.region_id,
        });
      }
      continue;
    }

    for (const profile of options.employeeProfiles) {
      if (profile.status !== 'active' || !profile.region_id) continue;
      if (campaign.target_region_id && profile.region_id !== campaign.target_region_id) continue;
      if (options.regionFilterId && profile.region_id !== options.regionFilterId) continue;

      const override = participantLookup.get(`${campaign.id}:${profile.id}`);
      if (override && override.status !== 'eligible') continue;
      if (!profile.hasEmployeeRole && override?.status !== 'eligible') continue;

      pairMap.set(`${campaign.id}:${profile.id}`, {
        campaign_id: campaign.id,
        user_id: profile.id,
        region_id: profile.region_id,
      });
    }

    for (const row of options.participants) {
      if (row.campaign_id !== campaign.id || row.eligibility_status !== 'eligible') continue;
      if (!activeProfileIds.has(row.user_id)) continue;
      if (campaign.target_region_id && row.region_id !== campaign.target_region_id) continue;
      if (options.regionFilterId && row.region_id !== options.regionFilterId) continue;
      const key = `${campaign.id}:${row.user_id}`;
      if (!pairMap.has(key)) {
        pairMap.set(key, {
          campaign_id: campaign.id,
          user_id: row.user_id,
          region_id: row.region_id,
        });
      }
    }
  }

  return Array.from(pairMap.values());
}

export function computeParticipationRate(
  eligibleMemberships: ReadonlyArray<{ campaign_id: string; user_id: string }>,
  submissions: ReadonlyArray<{ campaign_id: string; user_id: string; status: string }>,
): number {
  const eligibleKeys = new Set(
    eligibleMemberships.map((member) => `${member.campaign_id}:${member.user_id}`),
  );
  if (eligibleKeys.size === 0) return 0;

  const participatingKeys = new Set(
    submissions
      .filter((item) => !['draft', 'withdrawn'].includes(item.status))
      .map((item) => `${item.campaign_id}:${item.user_id}`)
      .filter((key) => eligibleKeys.has(key)),
  );

  return Math.min(100, Math.round((participatingKeys.size / eligibleKeys.size) * 100));
}
