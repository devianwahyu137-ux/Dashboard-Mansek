-- ============================================================================
-- Migration 0001: Initial Normalized Schema for AREA 3 — Performance & Rewards Hub
-- PostgreSQL 17 / Supabase Compatible
-- All database timestamps are persisted in UTC (timestamptz).
-- Business display & campaign deadlines are evaluated against Asia/Jakarta.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Shared Trigger Functions (Timestamps & Immutability)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_append_only_immutability()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table %.% is append-only; % operations are prohibited.',
    TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Organizational Structure: Regions & Teams
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.regions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_]{2,40}$'),
  name text NOT NULL UNIQUE CHECK (length(trim(name)) >= 2),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_regions_updated_at ON public.regions;
CREATE TRIGGER trg_regions_updated_at
  BEFORE UPDATE ON public.regions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id uuid NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_]{2,50}$'),
  name text NOT NULL CHECK (length(trim(name)) >= 2),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (region_id, name),
  UNIQUE (id, region_id)
);

CREATE INDEX IF NOT EXISTS idx_teams_region_id ON public.teams(region_id);

DROP TRIGGER IF EXISTS trg_teams_updated_at ON public.teams;
CREATE TRIGGER trg_teams_updated_at
  BEFORE UPDATE ON public.teams
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Identity & RBAC: Profiles, Roles, User Roles (No Passwords Stored Here)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_code text NOT NULL UNIQUE CHECK (length(trim(employee_code)) >= 3),
  full_name text NOT NULL CHECK (length(trim(full_name)) >= 2),
  email text NOT NULL UNIQUE CHECK (position('@' IN email) > 1),
  region_id uuid REFERENCES public.regions(id) ON DELETE RESTRICT,
  team_id uuid,
  job_title text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('invited', 'active', 'suspended', 'deactivated')),
  preferred_locale text NOT NULL DEFAULT 'id-ID'
    CHECK (preferred_locale IN ('id-ID', 'en-US')),
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  activated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_profiles_team_region
    FOREIGN KEY (team_id, region_id) REFERENCES public.teams(id, region_id) ON DELETE RESTRICT,
  CONSTRAINT chk_profiles_team_requires_region
    CHECK (team_id IS NULL OR region_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_profiles_region_id ON public.profiles(region_id);
CREATE INDEX IF NOT EXISTS idx_profiles_team_id ON public.profiles(team_id);
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(status);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code IN ('EMPLOYEE', 'REVIEWER', 'ADMIN', 'MANAGEMENT')),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_roles_updated_at ON public.roles;
CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  region_id uuid REFERENCES public.regions(id) ON DELETE RESTRICT,
  team_id uuid,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_user_roles_team_region
    FOREIGN KEY (team_id, region_id) REFERENCES public.teams(id, region_id) ON DELETE RESTRICT,
  CONSTRAINT chk_user_roles_team_requires_region
    CHECK (team_id IS NULL OR region_id IS NOT NULL),
  CONSTRAINT uq_user_roles_scope UNIQUE NULLS NOT DISTINCT (user_id, role_id, region_id, team_id)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_active ON public.user_roles(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_user_roles_region_active ON public.user_roles(region_id, is_active);

DROP TRIGGER IF EXISTS trg_user_roles_updated_at ON public.user_roles;
CREATE TRIGGER trg_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Configurable Campaigns, Categories, Activities & Versioned Point Rules
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{3,40}$'),
  title text NOT NULL CHECK (length(trim(title)) >= 3),
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'paused', 'closed', 'archived')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  submission_deadline_at timestamptz NOT NULL,
  eligibility_mode text NOT NULL DEFAULT 'open_all'
    CHECK (eligibility_mode IN ('open_all', 'enrolled_only')),
  target_region_id uuid REFERENCES public.regions(id) ON DELETE RESTRICT,
  is_placeholder_demo boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CHECK (submission_deadline_at >= starts_at AND submission_deadline_at <= ends_at)
);

CREATE INDEX IF NOT EXISTS idx_campaigns_status_window ON public.campaigns(status, starts_at, ends_at);

DROP TRIGGER IF EXISTS trg_campaigns_updated_at ON public.campaigns;
CREATE TRIGGER trg_campaigns_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.campaign_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  region_id uuid NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  team_id uuid,
  eligibility_status text NOT NULL DEFAULT 'eligible'
    CHECK (eligibility_status IN ('eligible', 'ineligible', 'withdrawn')),
  enrolled_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, user_id),
  CONSTRAINT fk_campaign_participants_team_region
    FOREIGN KEY (team_id, region_id) REFERENCES public.teams(id, region_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_campaign_participants_user ON public.campaign_participants(user_id, eligibility_status);
CREATE INDEX IF NOT EXISTS idx_campaign_participants_campaign_region ON public.campaign_participants(campaign_id, region_id);

DROP TRIGGER IF EXISTS trg_campaign_participants_updated_at ON public.campaign_participants;
CREATE TRIGGER trg_campaign_participants_updated_at
  BEFORE UPDATE ON public.campaign_participants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_]{2,40}$'),
  name text NOT NULL UNIQUE CHECK (length(trim(name)) >= 2),
  description text NOT NULL DEFAULT '',
  -- Master Leaderboard is an aggregate view, NEVER a submittable category
  is_submittable boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (code ~ '^[A-Z0-9_-]{2,50}$'),
  name text NOT NULL CHECK (length(trim(name)) >= 2),
  description text NOT NULL DEFAULT '',
  requires_attachment boolean NOT NULL DEFAULT true,
  max_submissions_per_user integer CHECK (max_submissions_per_user IS NULL OR max_submissions_per_user > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, code),
  UNIQUE (id, campaign_id)
);

CREATE INDEX IF NOT EXISTS idx_activities_campaign_category ON public.activities(campaign_id, category_id, is_active);

DROP TRIGGER IF EXISTS trg_activities_updated_at ON public.activities;
CREATE TRIGGER trg_activities_updated_at
  BEFORE UPDATE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.point_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  rule_name text NOT NULL CHECK (length(trim(rule_name)) >= 2),
  scoring_mode text NOT NULL DEFAULT 'fixed'
    CHECK (scoring_mode IN ('fixed', 'tiered_placeholder', 'manual_bounded')),
  base_points integer NOT NULL CHECK (base_points >= 0),
  max_points integer NOT NULL CHECK (max_points >= base_points),
  rule_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_placeholder_demo boolean NOT NULL DEFAULT true,
  effective_from timestamptz NOT NULL DEFAULT now(),
  effective_to timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (activity_id, version),
  UNIQUE (id, activity_id),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE INDEX IF NOT EXISTS idx_point_rules_activity_active ON public.point_rules(activity_id, is_active, effective_from);

DROP TRIGGER IF EXISTS trg_point_rules_updated_at ON public.point_rules;
CREATE TRIGGER trg_point_rules_updated_at
  BEFORE UPDATE ON public.point_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Submissions, Evidence Attachments & Supervisor Reviews
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE RESTRICT,
  activity_id uuid NOT NULL,
  point_rule_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  region_id uuid NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  team_id uuid,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) >= 8),
  title text NOT NULL CHECK (length(trim(title)) >= 3),
  description text NOT NULL DEFAULT '',
  occurred_at timestamptz NOT NULL,
  declared_metric_value numeric(14, 2) CHECK (declared_metric_value IS NULL OR declared_metric_value >= 0),
  claimed_points integer NOT NULL DEFAULT 0 CHECK (claimed_points >= 0),
  awarded_points integer NOT NULL DEFAULT 0 CHECK (awarded_points >= 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN (
      'draft',
      'submitted',
      'under_review',
      'revision_requested',
      'approved',
      'rejected',
      'withdrawn'
    )),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_submissions_activity_campaign
    FOREIGN KEY (activity_id, campaign_id) REFERENCES public.activities(id, campaign_id) ON DELETE RESTRICT,
  CONSTRAINT fk_submissions_rule_activity
    FOREIGN KEY (point_rule_id, activity_id) REFERENCES public.point_rules(id, activity_id) ON DELETE RESTRICT,
  CONSTRAINT fk_submissions_team_region
    FOREIGN KEY (team_id, region_id) REFERENCES public.teams(id, region_id) ON DELETE RESTRICT,
  CONSTRAINT uq_submissions_idempotency UNIQUE (user_id, campaign_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_submissions_user_status ON public.submissions(user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_region_status ON public.submissions(region_id, status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_campaign_activity ON public.submissions(campaign_id, activity_id);

DROP TRIGGER IF EXISTS trg_submissions_updated_at ON public.submissions;
CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.submission_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  storage_bucket text NOT NULL DEFAULT 'submission-evidence',
  storage_path text NOT NULL UNIQUE CHECK (length(trim(storage_path)) >= 3),
  original_filename text NOT NULL CHECK (length(trim(original_filename)) >= 1),
  mime_type text NOT NULL,
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  checksum_sha256 text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_submission_attachments_submission ON public.submission_attachments(submission_id);

DROP TRIGGER IF EXISTS trg_submission_attachments_updated_at ON public.submission_attachments;
CREATE TRIGGER trg_submission_attachments_updated_at
  BEFORE UPDATE ON public.submission_attachments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.submission_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  decision text NOT NULL
    CHECK (decision IN ('claimed_for_review', 'approved', 'rejected', 'revision_requested')),
  points_decided integer CHECK (points_decided IS NULL OR points_decided >= 0),
  notes text NOT NULL DEFAULT '',
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) >= 8),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (submission_id, idempotency_key),
  CHECK (
    (decision = 'approved' AND points_decided IS NOT NULL)
    OR (decision <> 'approved')
  )
);

CREATE INDEX IF NOT EXISTS idx_submission_reviews_submission ON public.submission_reviews(submission_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submission_reviews_reviewer ON public.submission_reviews(reviewer_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_submission_reviews_updated_at ON public.submission_reviews;
CREATE TRIGGER trg_submission_reviews_updated_at
  BEFORE UPDATE ON public.submission_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Immutable Authoritative Point Ledger & Derived Balance View
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.point_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE RESTRICT,
  region_id uuid NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  category_id uuid REFERENCES public.categories(id) ON DELETE RESTRICT,
  submission_id uuid REFERENCES public.submissions(id) ON DELETE RESTRICT,
  submission_review_id uuid REFERENCES public.submission_reviews(id) ON DELETE RESTRICT,
  entry_type text NOT NULL
    CHECK (entry_type IN ('submission_award', 'admin_adjustment', 'reversal')),
  points_delta integer NOT NULL CHECK (points_delta <> 0),
  reason text NOT NULL CHECK (length(trim(reason)) >= 3),
  reverses_entry_id uuid REFERENCES public.point_ledger(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL UNIQUE CHECK (length(trim(idempotency_key)) >= 8),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((entry_type = 'reversal') = (reverses_entry_id IS NOT NULL)),
  CHECK (
    (entry_type = 'submission_award' AND submission_id IS NOT NULL AND points_delta > 0)
    OR (entry_type <> 'submission_award')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_point_ledger_single_submission_award
  ON public.point_ledger(submission_id)
  WHERE entry_type = 'submission_award' AND submission_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_point_ledger_single_reversal
  ON public.point_ledger(reverses_entry_id)
  WHERE reverses_entry_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_point_ledger_user_campaign ON public.point_ledger(user_id, campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_point_ledger_campaign_region ON public.point_ledger(campaign_id, region_id);

DROP TRIGGER IF EXISTS trg_point_ledger_immutable ON public.point_ledger;
CREATE TRIGGER trg_point_ledger_immutable
  BEFORE UPDATE OR DELETE ON public.point_ledger
  FOR EACH ROW EXECUTE FUNCTION public.enforce_append_only_immutability();

CREATE OR REPLACE VIEW public.v_user_point_balances
WITH (security_invoker = true) AS
SELECT
  pl.user_id,
  pl.campaign_id,
  pl.region_id,
  COALESCE(SUM(pl.points_delta), 0)::bigint AS total_points,
  COUNT(*) FILTER (WHERE pl.entry_type = 'submission_award')::bigint AS award_count,
  MAX(pl.created_at) AS last_transaction_at
FROM public.point_ledger pl
GROUP BY pl.user_id, pl.campaign_id, pl.region_id;

-- ----------------------------------------------------------------------------
-- 7. Rewards & Reward Awards
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES public.campaigns(id) ON DELETE SET NULL,
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{3,40}$'),
  title text NOT NULL CHECK (length(trim(title)) >= 2),
  description text NOT NULL DEFAULT '',
  reward_type text NOT NULL
    CHECK (reward_type IN ('tier_badge', 'recognition', 'merchandise_placeholder', 'incentive_placeholder')),
  min_points_required integer CHECK (min_points_required IS NULL OR min_points_required >= 0),
  quota integer CHECK (quota IS NULL OR quota > 0),
  is_placeholder_demo boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rewards_campaign_active ON public.rewards(campaign_id, is_active);

DROP TRIGGER IF EXISTS trg_rewards_updated_at ON public.rewards;
CREATE TRIGGER trg_rewards_updated_at
  BEFORE UPDATE ON public.rewards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.reward_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reward_id uuid NOT NULL REFERENCES public.rewards(id) ON DELETE RESTRICT,
  campaign_id uuid REFERENCES public.campaigns(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  region_id uuid NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'awarded'
    CHECK (status IN ('pending_fulfillment', 'awarded', 'fulfilled', 'revoked')),
  awarded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  awarded_at timestamptz NOT NULL DEFAULT now(),
  notes text NOT NULL DEFAULT '',
  idempotency_key text NOT NULL UNIQUE CHECK (length(trim(idempotency_key)) >= 8),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reward_awards_user ON public.reward_awards(user_id, awarded_at DESC);
CREATE INDEX IF NOT EXISTS idx_reward_awards_region ON public.reward_awards(region_id, status);

DROP TRIGGER IF EXISTS trg_reward_awards_updated_at ON public.reward_awards;
CREATE TRIGGER trg_reward_awards_updated_at
  BEFORE UPDATE ON public.reward_awards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Notifications, Leaderboard Snapshots & Immutable Audit Logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (length(trim(type)) >= 2),
  title text NOT NULL CHECK (length(trim(title)) >= 2),
  body text NOT NULL DEFAULT '',
  entity_type text,
  entity_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((is_read = false AND read_at IS NULL) OR (is_read = true))
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

DROP TRIGGER IF EXISTS trg_notifications_updated_at ON public.notifications;
CREATE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.leaderboard_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  scope_type text NOT NULL CHECK (scope_type IN ('master_overall', 'regional', 'category')),
  region_id uuid REFERENCES public.regions(id) ON DELETE RESTRICT,
  category_id uuid REFERENCES public.categories(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rank_position integer NOT NULL CHECK (rank_position > 0),
  total_points integer NOT NULL DEFAULT 0 CHECK (total_points >= 0),
  approved_submission_count integer NOT NULL DEFAULT 0 CHECK (approved_submission_count >= 0),
  snapshot_at timestamptz NOT NULL DEFAULT now(),
  snapshot_key text NOT NULL CHECK (length(trim(snapshot_key)) >= 3),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (scope_type = 'master_overall' AND region_id IS NULL AND category_id IS NULL)
    OR (scope_type = 'regional' AND region_id IS NOT NULL AND category_id IS NULL)
    OR (scope_type = 'category' AND category_id IS NOT NULL)
  ),
  CONSTRAINT uq_leaderboard_snapshots_entry
    UNIQUE NULLS NOT DISTINCT (campaign_id, snapshot_key, scope_type, region_id, category_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_snapshots_lookup
  ON public.leaderboard_snapshots(campaign_id, scope_type, snapshot_at DESC, rank_position ASC);

DROP TRIGGER IF EXISTS trg_leaderboard_snapshots_updated_at ON public.leaderboard_snapshots;
CREATE TRIGGER trg_leaderboard_snapshots_updated_at
  BEFORE UPDATE ON public.leaderboard_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text,
  action text NOT NULL CHECK (length(trim(action)) >= 2),
  entity_type text NOT NULL CHECK (length(trim(entity_type)) >= 2),
  entity_id uuid,
  region_id uuid REFERENCES public.regions(id) ON DELETE SET NULL,
  request_id text,
  ip_address inet,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_append_only_immutability();
