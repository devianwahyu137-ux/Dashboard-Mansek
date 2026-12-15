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
