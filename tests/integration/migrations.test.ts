import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const schemaSql = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/202612140001_initial_schema.sql'),
  'utf8',
);
const rlsSql = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/202612140002_rls_and_grants.sql'),
  'utf8',
);
const seedSql = fs.readFileSync(path.join(ROOT, 'supabase/seed.sql'), 'utf8');
const configToml = fs.readFileSync(path.join(ROOT, 'supabase/config.toml'), 'utf8');

const REQUIRED_TABLES = [
  'regions',
  'teams',
  'profiles',
  'roles',
  'user_roles',
  'campaigns',
  'campaign_participants',
  'categories',
  'activities',
  'point_rules',
  'submissions',
  'submission_attachments',
  'submission_reviews',
  'point_ledger',
  'rewards',
  'reward_awards',
  'notifications',
  'leaderboard_snapshots',
  'audit_logs',
] as const;

describe('database schema, RLS, and seed static invariants', () => {
  it('defines all 19 normalized tables and derived balance view', () => {
    for (const table of REQUIRED_TABLES) {
      expect(schemaSql).toMatch(new RegExp(`CREATE TABLE (?:IF NOT EXISTS )?public\\.${table}\\b`));
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }
    expect(schemaSql).toContain('CREATE OR REPLACE VIEW public.v_user_point_balances');
    expect(schemaSql).toContain('WITH (security_invoker = true)');
  });

  it('prevents password columns in public.profiles and locks public signup', () => {
    const startIdx = schemaSql.indexOf('CREATE TABLE IF NOT EXISTS public.profiles');
    const endIdx = schemaSql.indexOf('CREATE TABLE IF NOT EXISTS public.roles');
    expect(startIdx).toBeGreaterThan(-1);
    expect(endIdx).toBeGreaterThan(startIdx);
    const profilesBlock = schemaSql.slice(startIdx, endIdx);
    expect(profilesBlock.toLowerCase()).not.toContain('password');
    expect(configToml).toMatch(/enable_signup\s*=\s*false/);
    expect(configToml).toMatch(/enable_anonymous_sign_ins\s*=\s*false/);
  });

  it('enforces immutable point_ledger & audit_logs and revokes anon privileges', () => {
    expect(schemaSql).toContain('trg_point_ledger_immutable');
    expect(schemaSql).toContain('trg_audit_logs_immutable');
    expect(rlsSql).toContain('REVOKE ALL ON TABLE');
    expect(rlsSql).toContain('FROM PUBLIC, anon, authenticated');
    expect(rlsSql).not.toMatch(/GRANT .* ON .* TO anon/);
    expect(rlsSql).not.toMatch(/GRANT .*UPDATE.* ON public\.point_ledger/);
    expect(rlsSql).not.toMatch(/GRANT .*DELETE.* ON public\.point_ledger/);
  });

  it('enforces self-review prevention and non-submittable category checks', () => {
    expect(rlsSql).toContain('Self-review and self-approval are strictly prohibited');
    expect(rlsSql).toContain('Master Leaderboard cannot accept direct submissions');
  });

  it('seeds required synthetic regions, categories, and Year-End Championship 2026', () => {
    expect(seedSql).toContain('Jabar Juara');
    expect(seedSql).toContain('Jateng DIY');
    expect(seedSql).toContain('Kalimantan');
    expect(seedSql).toContain('Trading Saham');
    expect(seedSql).toContain('General Event');
    expect(seedSql).toContain('Rating Racing');
    expect(seedSql).toContain('Year-End Championship 2026');
    expect(seedSql).toContain('FICTIONAL_DEMO_RULE_NOT_OFFICIAL_POLICY');
  });

  it('defines Phase 03 review, ledger, finalization, and duplicate reward safeguards', () => {
    const phase03 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612140003_phase03_workflows.sql'),
      'utf8',
    );
    expect(phase03).toContain('CREATE OR REPLACE FUNCTION public.process_submission_review');
    expect(phase03).toContain('CREATE OR REPLACE FUNCTION public.admin_adjust_point_ledger');
    expect(phase03).toContain('CREATE OR REPLACE FUNCTION public.finalize_campaign');
    expect(phase03).toContain('CREATE OR REPLACE FUNCTION public.get_campaign_leaderboard');
    expect(phase03).toContain('Self-review and self-approval are prohibited');
    expect(phase03).toContain('uq_reward_awards_user_reward_campaign');
    expect(phase03).not.toContain('SELECT s.*, pr.*');
    expect(rlsSql).not.toContain('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public');
    expect(rlsSql).not.toContain('REVOKE USAGE ON SCHEMA public');
  });

  it('defines Phase 04 reporting indexes', () => {
    const phase04 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612140004_phase04_indexes.sql'),
      'utf8',
    );
    expect(phase04).toContain('idx_submissions_status_submitted');
    expect(phase04).toContain('idx_point_ledger_region_category_created');
    expect(phase04).toContain('idx_campaign_participants_campaign_region_status');
  });

  it('defines Sprint 01 security, concurrency, and integrity hardening migration', () => {
    const sprint01 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612150001_sprint01_hardening.sql'),
      'utf8',
    );
    expect(sprint01).toContain('CREATE OR REPLACE FUNCTION public.enforce_point_rule_immutability');
    expect(sprint01).toContain('CREATE OR REPLACE FUNCTION public.enforce_reward_award_integrity');
    expect(sprint01).toContain('pg_advisory_xact_lock');
    expect(sprint01).toContain("'award:' || p_submission_id::text");
    expect(sprint01).toContain('Administrators cannot grant self-adjustments');
  });

  it('defines Sprint 04 optimization, finalization snapshot, rank, and strict team scope migration', () => {
    const sprint04 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612150002_sprint04_optimization.sql'),
      'utf8',
    );
    expect(sprint04).toContain(
      'CREATE OR REPLACE FUNCTION public.current_user_can_review_submission',
    );
    expect(sprint04).toContain('CREATE OR REPLACE FUNCTION public.campaign_eligible_participants');
    expect(sprint04).toContain('CREATE OR REPLACE FUNCTION public.enforce_campaign_integrity');
    expect(sprint04).toContain('CREATE OR REPLACE FUNCTION public.enforce_user_role_safety');
    expect(sprint04).toContain('REVOKE DELETE ON TABLE public.campaign_participants');
    expect(sprint04).toContain('max_rank_required');
    expect(sprint04).toContain('requires_finalized_campaign');
    expect(sprint04).toContain('idx_point_ledger_created_desc');
  });

  it('defines Sprint 05 security, draft RLS, revision provenance, and global leaderboard guards', () => {
    const sprint05 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612150003_sprint05_security_fixes.sql'),
      'utf8',
    );
    expect(sprint05).toContain(
      'REVOKE ALL ON FUNCTION public.campaign_eligible_participants(uuid) FROM PUBLIC, anon, authenticated',
    );
    expect(sprint05).toContain("status <> 'draft'");
    expect(sprint05).toContain(
      'Activity and point rule cannot be altered during submission revision',
    );
    expect(sprint05).toContain('public.current_user_can_review_submission(region_id, team_id)');
    expect(sprint05).toContain('public.is_campaign_eligible(c.id, auth.uid())');
    expect(seedSql).toContain('revision_requested');
    expect(seedSql).toContain('rejected');
    expect(seedSql).toContain('reversal');
  });

  it('defines Sprint 05 NULL-safe trusted RPC flag fix and no unsafe comparisons in new code', () => {
    const fix = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612150004_sprint05_rpc_context_null_fix.sql'),
      'utf8',
    );
    expect(fix).toContain("COALESCE(current_setting(''app.rpc_context'', true), '''')");
    expect(fix).toContain('rpc_context NULL-safety patch incomplete');
    const sprint05 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612150003_sprint05_security_fixes.sql'),
      'utf8',
    );
    expect(sprint05).toContain(
      'Activity and point rule cannot be altered during submission revision',
    );
  });

  it('defines V2.1 Sprint 01 role-swap, snapshot immutability, atomic RPC, and reward rank hardening', () => {
    const v21 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612160001_v21_sprint01_hardening.sql'),
      'utf8',
    );
    expect(v21).toContain('Administrators cannot revoke or reassign their own ADMIN role.');
    expect(v21).toContain('CREATE OR REPLACE FUNCTION public.create_activity_with_rule');
    expect(v21).toContain('CREATE OR REPLACE FUNCTION public.create_point_rule_version');
    expect(v21).toContain('Finalized or archived campaign leaderboard snapshots are immutable.');
    expect(v21).toContain(
      'Administrators cannot update fulfillment status of their own reward awards.',
    );
    expect(v21).not.toContain("current_setting('app.rpc_context', true) = 'area3_trusted_rpc'\n");
  });

  it('defines V2.1 Sprint 03 reviewer direct-UPDATE lock, WIB window, and finalized immutability guards', () => {
    const v21s3 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612160002_v21_sprint03_finalization.sql'),
      'utf8',
    );
    expect(v21s3).toContain(
      'Only submission owners may directly modify their pending submissions.',
    );
    expect(v21s3).toContain('Activity occurrence date (%) cannot be in the future (WIB).');
    expect(v21s3).toContain('v_reward.max_rank_required IS NOT NULL');
    expect(v21s3).toContain('Cannot move activities out of a % campaign.');
    expect(v21s3).toContain('point_ledger.region_id');
    expect(v21s3).toContain('reward_awards.region_id');
  });

  it('defines V3 Sprint 02 Command Center tables, RLS, immutability, concurrency, and zero point-ledger coupling', () => {
    const v3s2 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/202612170001_v3_command_center.sql'),
      'utf8',
    );
    const ccTables = [
      'cc_user_permissions',
      'cc_portfolios',
      'cc_programs',
      'cc_program_scopes',
      'cc_program_status_history',
      'cc_kpi_definitions',
      'cc_kpi_targets',
      'cc_kpi_observations',
      'cc_kpi_snapshots',
      'cc_radar_archives',
      'cc_evidence_references',
      'user_workspace_preferences',
    ];
    for (const table of ccTables) {
      expect(v3s2).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
      expect(v3s2).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }
    expect(v3s2).not.toMatch(/GRANT .* ON .* TO anon/);
    expect(v3s2).toContain('trg_cc_program_status_history_immutable');
    expect(v3s2).toContain('Management-only accounts must remain read-only');
    expect(v3s2).toContain('CONFLICT_VERSION');
    expect(v3s2).not.toContain('INSERT INTO public.point_ledger');
    expect(v3s2).not.toContain('INSERT INTO public.submissions');
    expect(v3s2).not.toContain('INSERT INTO public.reward_awards');
    expect(seedSql).toContain('Mass to Pareto (Demo)');
    expect(seedSql).toContain('Pre Eligible Margin (Demo)');
  });
});
