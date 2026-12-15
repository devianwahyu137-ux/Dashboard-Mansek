# SECURITY_POLICY.md

## 1. Security Posture & Core Principles

AREA 3 — Performance & Rewards Hub handles internal employee performance metrics and therefore enforces **fail-closed security**, **least-privilege access**, **regional isolation**, and **complete auditability**.

---

## 2. Authentication & Provisioning Policy

- **Invitation / Admin-Managed Accounts Only:** Public self-registration (`enable_signup = false`) and anonymous sign-ins (`enable_anonymous_sign_ins = false`) are disabled in `supabase/config.toml`.
- **Credential Ownership:** Passwords and session tokens live exclusively in Supabase Auth (`auth.users`). `public.profiles` NEVER contains passwords, hashes, or secret tokens.
- **Session Validation:**
  - `src/proxy.ts` refreshes SSR session cookies via `@supabase/ssr` and checks `supabase.auth.getUser()`.
  - Protected Server Components, Server Actions, and Route Handlers ALWAYS re-verify `supabase.auth.getUser()` before returning data or mutating state.
- **Password Baseline:** Local/development auth policy enforces minimum 12 characters with mixed case and digits (`supabase/config.toml`). Production corporate SSO + MFA requirements are tracked in `ASSUMPTIONS_AND_OPEN_QUESTIONS.md` (`OQ-08`).

---

## 3. Authorization (RBAC + Regional Isolation)

Authorization is enforced identically at **two independent layers**:

1. **Application Server Layer (`src/lib/auth/rbac.ts`, `src/features/auth/server.ts`)**:
   - Loads active `profiles` and active `user_roles` for the verified `auth.uid()`.
   - Rejects deactivated/suspended profiles even if an older JWT exists.
   - Enforces role access per route prefix (`/employee`, `/reviewer`, `/admin`, `/management`).
2. **PostgreSQL Row Level Security (`supabase/migrations/202612140002_rls_and_grants.sql`)**:
   - `anon` role receives zero privileges on all `public` tables.
   - `EMPLOYEE`: Reads/updates limited self profile fields (never `status` escalation); reads eligible active campaigns/categories/activities/rules; reads/creates/edits own `draft`/`revision_requested` submissions; reads own `point_ledger`, `reward_awards`, `notifications`, and permitted leaderboards.
   - `REVIEWER`: Reads submissions & attachments ONLY within assigned `region_id` (and `team_id` when team-scoped); inserts `submission_reviews` ONLY where `reviewer_id = auth.uid()` AND `submission.user_id <> auth.uid()`.
   - `ADMIN`: Full operational management of master data, campaigns, participants, rules, reviews, rewards, authorized ledger adjustments/reversals, and audit logs (ledger updates/deletes remain forbidden even for admins via DB triggers!).
   - `MANAGEMENT`: Strictly `SELECT`-only access across campaigns, profiles, leaderboards, submissions summary, point ledger, rewards, and reports; zero write permissions.

---

## 4. Secret Management & Data Protection

- `.env.example` holds placeholders only; `.env` and `.env*.local` are gitignored.
- `SUPABASE_SERVICE_ROLE_KEY` and `DATABASE_URL` are validated in `src/lib/env.ts` strictly on the server (`typeof window !== 'undefined'` guard throws immediately if accessed client-side).
- `src/lib/supabase/admin.ts` must never be imported into `'use client'` modules or browser bundles.
- No real employee records, client accounts, securities transactions, or confidential screenshots may be stored in seed data, tests, or external AI/cloud tools.

---

## 5. Audit & Ledger Tamper Prevention

- `point_ledger` and `audit_logs` have `BEFORE UPDATE OR DELETE` triggers that raise exceptions unconditionally.
- Reversing awarded points requires inserting a compensating `reversal` ledger row linked via `reverses_entry_id` and logged in `audit_logs`.
- Duplicate submission/review/ledger creation under network retries is prevented via database `UNIQUE` `idempotency_key` constraints.
