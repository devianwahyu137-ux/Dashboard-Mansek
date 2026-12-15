# BACKUP_AND_RECOVERY.md

**Project:** AREA 3 — Performance & Rewards Hub  
**Last Updated:** 2026-12-15 (Asia/Jakarta)  
**Verification Notice:** Procedures below follow PostgreSQL / Supabase operational standards. A live local restore drill has **NOT** been executed on this workstation due to absent Docker/PostgreSQL runtime. Execute and record a full restore drill on Staging before go-live.

---

## 1. Scope & Responsibility Split

A complete backup covers **three separate layers** (a PostgreSQL `pg_dump` alone does **not** include Supabase Storage files or runtime environment secrets):

1. **PostgreSQL Database (`auth`, `public`, `supabase_migrations` schemas):** Contains user accounts, profiles, campaigns, submissions, immutable `point_ledger`, `audit_logs`, and `leaderboard_snapshots`.
2. **Evidence Object Storage (Future — Pending `OQ-04`):** When private evidence attachments are enabled, object buckets require independent snapshot/replication in Supabase Storage or company S3-compatible backup.
3. **Configuration & Secrets:** `.env` / platform secret manager values (`SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, JWT/OAuth secrets) + Git repository state (`supabase/migrations/*`, `Dockerfile`, `docker-compose.yml`).

---

## 2. Logical Database Backup Procedure (Non-Destructive)

```bash
# Export schema + data using PG 17-compatible pg_dump (staging / self-hosted / authorized DB URL)
pg_dump --format=custom --no-owner --no-acl --file="area3_backup_$(date -u +%Y%m%dT%H%M%SZ).dump" "$DATABASE_URL"
```

- For managed Supabase Cloud projects, verify daily automated Point-in-Time Recovery (PITR) / snapshot retention in Supabase Dashboard **before** running schema migrations.

---

## 3. Recovery After Failed Migration or Linked History Mismatch

### Case A: Linked Remote Supabase Project Shows Unrelated History Timestamps

If `supabase migration list` shows legacy versions (e.g., `20260612000000`, `20260612000001`) while `202612140001`–`202612140004` are local-only:

1. Inspect remote tables first in Supabase SQL Editor or `pg_dump --schema-only` to ensure no production data will be impacted.
2. Mark superseded remote placeholder entries cleanly (never drop active user data without backup):
   ```bash
   supabase migration repair --status reverted 20260612000000 20260612000001
   supabase db push
   ```
3. Only in **Development / Authorized Staging** (synthetic data only), optionally run `supabase/seed.sql` after `db push`. **Never** seed demo passwords into production.

### Case B: Migration Fails Mid-Execution

- Each file in `supabase/migrations/202612140001`–`0004` is written idempotently (`IF NOT EXISTS`, `DROP TRIGGER IF EXISTS`, `DROP POLICY IF EXISTS`, `CREATE OR REPLACE FUNCTION`).
- Fix the offending environmental issue, restore from pre-migration backup on Staging/Production if partial state exists, and re-apply.

---

## 4. Database Restore & Post-Restore Verification

```bash
# Restore into an empty target recovery database first — never overwrite live Prod in place blindly
pg_restore --clean --if-exists --no-owner --no-acl --dbname="$RECOVERY_DATABASE_URL" area3_backup_YYYYMMDDTHHMMSSZ.dump
```

Run verification queries immediately after restore:

1. Confirm row counts across `profiles`, `campaigns`, `submissions`, `point_ledger`, `audit_logs`, `reward_awards`.
2. Verify balance parity: `SUM(points_delta)` per user matches `v_user_point_balances` and approved submission totals (plus adjustments/reversals).
3. Verify immutability triggers (`trg_point_ledger_immutable`, `trg_audit_logs_integrity`) are enabled (`tgenabled = 'O'`).
4. Verify `/api/health` returns `200 OK` and authenticated `/login` succeeds cleanly.

---

## 5. Application Rollback Procedure

1. Re-deploy previous known-good container digest (`Dockerfile` standalone image) or Git release tag (`git revert` / platform rollback).
2. If a rollback touches DB schema, never run destructive `DROP TABLE` on live data; apply forward-only backward-compatible corrective SQL migrations.
