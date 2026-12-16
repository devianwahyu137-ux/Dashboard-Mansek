# CLOUD_PARITY_REPORT.md — Local vs. Cloud Environment Parity (V2.1 Sprint 01)

**Release Track:** V2.1 — Sprint 01  
**Date:** 2026-12-16 (Asia/Jakarta)

---

## 1. Environment Inventory

| Aspect                               | Local Development Stack                                                                                  | Cloud Demonstration Target (`dashboard-mansek.vercel.app`)                                                                                                                                     | Parity Status                                                                              |
| :----------------------------------- | :------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- |
| **Next.js App Runtime**              | Next.js `16.5.1`, Node.js `v26.3.0`, `.env.local`                                                        | Vercel (`sin1`/`iad1` edge), `output: 'standalone'` build                                                                                                                                      | **Updated locally; awaiting git push + Vercel redeploy**                                   |
| **PostgreSQL / Supabase**            | Local OrbStack Docker PostgreSQL 17 (`127.0.0.1:54322`), Supabase Auth (`127.0.0.1:54321`)               | Supabase Cloud Project `sojwqfzzxcazgsqokkss` (`eu-central-1`, free tier)                                                                                                                      | **DRIFT / UNVERIFIED**                                                                     |
| **CLI Linked Temp State**            | `supabase/.temp/project-ref` still points to older unrelated project `sakikffbqnupswscpees` (gitignored) | Target cloud demo project is `sojwqfzzxcazgsqokkss`                                                                                                                                            | Keep `sakikffbqnupswscpees` untouched; link only `sojwqfzzxcazgsqokkss` when authorized    |
| **SQL Migrations**                   | **9 migrations** (`202612140001`–`202612160001`) verified cleanly via `supabase db reset`                | Owner applied prior migrations (`0001`–`0008`), **not yet checked automatically**; `202612160001` not yet pushed                                                                               | **Requires owner `supabase link --project-ref sojwqfzzxcazgsqokkss` + `supabase db push`** |
| **Synthetic Seed Data (`seed.sql`)** | Applied & verified (`6` `@area3-demo.invalid` users, `Year-End Championship 2026`)                       | Owner screenshot on `dashboard-mansek.vercel.app/login` showed `"Email atau kata sandi tidak valid..."` — `seed.sql` did not execute or `auth.users` lacked demo accounts                      | **OUT OF SYNC (Needs owner seed verification on Cloud demo DB)**                           |
| **Auth Settings**                    | `[auth].enable_signup = false`, `minimum_password_length = 12` in `supabase/config.toml`                 | Screenshot of `sojwqfzzxcazgsqokkss/auth/providers` showed `Allow new users to sign up` **ENABLED (ON)**                                                                                       | **P0 SECURITY DRIFT — MUST DISABLE ON CLOUD**                                              |
| **Environment Variables**            | `.env.local` (local URL + keys)                                                                          | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`sb_publishable_*`), `SUPABASE_SERVICE_ROLE_KEY` (`sb_secret_*`) set in Vercel (`/api/health` returns `supabaseConfigured: true`) | **P0 CREDENTIAL DRIFT — Secret key exposed in chat must be rotated in Cloud + Vercel**     |

---

## 2. Cloud vs. Local SQL Compatibility Findings

1. **`pgcrypto` Schema Placement on Supabase Cloud:**
   - `202612140001_initial_schema.sql:8` uses `CREATE EXTENSION IF NOT EXISTS pgcrypto;` without schema specification. On hosted Supabase, `pgcrypto` lives inside `extensions` schema.
   - All **9** migration SQL files only rely on built-in `gen_random_uuid()` and work identically on Cloud.
   - `supabase/seed.sql:9` explicitly sets `SET LOCAL search_path = public, extensions;` inside `BEGIN; ... COMMIT;`, so `crypt('...', gen_salt('bf'))` resolves `extensions` on Cloud _provided the entire `seed.sql` transaction runs cleanly from line 1_. Copy-pasting partial blocks without line 9 fails with `function gen_salt(unknown) does not exist`.
2. **`supabase/config.toml` Does Not Sync Automatically via `db push`:**
   - `supabase db push` pushes database SQL migrations only; `[auth]` settings (`enable_signup = false`, password length, Site URL, Redirect URLs) must be applied explicitly in Supabase Cloud Dashboard or via `supabase config push` with owner PAT.
3. **`202612150004` `ALTER DATABASE` Privilege Handling:**
   - `202612150004:41–46` wraps `ALTER DATABASE ... SET app.rpc_context = ''` in `EXCEPTION WHEN insufficient_privilege` so non-superuser Supabase Cloud `postgres` completes cleanly because function bodies already use `COALESCE(...)`.
4. **Seed Campaign Expiry Window:**
   - `Year-End Championship 2026` in `supabase/seed.sql` runs `2026-09-30T17:00:00Z` to `2026-12-31T16:59:59Z` (`01 Okt 2026` – `31 Des 2026 WIB`). On `2026-12-16`, `15` days remain before submissions close; demonstrations in January 2027+ will require an updated demo campaign window or Admin campaign creation.
5. **Never Re-Run Historical Migrations Out-of-Order Manually:**
   - Running `202612140003` or `202612150001` manually in Cloud SQL Editor after `202612150002` would recreate an obsolete 4-arg overload of `get_campaign_leaderboard`. Always use forward-only `supabase db push` (or sequential single-pass execution).

---

## 3. Hosting & Plan Governance Checklist

- Vercel **Hobby** (`devianwahyu137-5892`'s team) and Supabase **Free** (`devianwhy137@gmail.com`'s Org, `eu-central-1`) are currently used strictly for **non-production synthetic-data demonstration**.
- **Governance Rule (`AGENTS.md` §6):** Do NOT load real Mandiri Sekuritas employee records, client accounts, or production workloads onto personal Hobby/Free accounts without formal corporate infrastructure/security approval (`OQ-08`).
- `NEXT_PUBLIC_APP_URL` should be set to `https://dashboard-mansek.vercel.app` in Vercel Production env, and `https://dashboard-mansek.vercel.app/**` must be configured in Supabase Cloud **Authentication → URL Configuration**.
