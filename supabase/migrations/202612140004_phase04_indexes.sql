-- Phase 04 reporting and cross-workspace query indexes

CREATE INDEX IF NOT EXISTS idx_submissions_status_submitted
  ON public.submissions(status, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_submissions_reviewed_at
  ON public.submissions(reviewed_at DESC)
  WHERE reviewed_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_submissions_campaign_region_status
  ON public.submissions(campaign_id, region_id, status, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_point_ledger_region_category_created
  ON public.point_ledger(region_id, category_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_campaign_participants_campaign_region_status
  ON public.campaign_participants(campaign_id, region_id, eligibility_status);

CREATE INDEX IF NOT EXISTS idx_reward_awards_campaign_region_status
  ON public.reward_awards(campaign_id, region_id, status, awarded_at DESC);
