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
    const profilesBlock = schemaSql.slice(
      schemaSql.indexOf('CREATE TABLE public.profiles'),
      schemaSql.indexOf('CREATE TABLE public.roles'),
    );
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
});
