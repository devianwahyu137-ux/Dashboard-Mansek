# CLOUD_REGRESSION_REPORT.md — Remote Verification & Blocker Status (V2.1 Sprint 01)

**Release Track:** V2.1 — Sprint 01  
**Target Remote URL:** `https://dashboard-mansek.vercel.app`  
**Target Supabase Cloud Ref:** `sojwqfzzxcazgsqokkss`  
**Overall Cloud Verification Status:** **BLOCKED / PARTIALLY VERIFIED (Public Read-Only Endpoints Checked; Authenticated Cloud E2E Deferred Until Security Blockers & Seed Parity Are Resolved)**

---

## 1. Public Read-Only Checks Actually Executed Against `dashboard-mansek.vercel.app`

| Check Executed                                                      | Command / Method                                             | Observed Output                                                                                                                                                                                                   | Status     |
| :------------------------------------------------------------------ | :----------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------- |
| **Health Endpoint (`GET /api/health`)**                             | `curl -sS -I https://dashboard-mansek.vercel.app/api/health` | `HTTP/2 200`, `supabaseConfigured: true`, `timezone: "Asia/Jakarta"`, security headers (`HSTS`, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`, `strict-origin-when-cross-origin`), zero secrets leaked | **PASSED** |
| **Protected Page Fail-Closed (`GET /employee`, `/admin`)**          | `curl -sS -o /dev/null -w "%{http_code} -> %{redirect_url}"` | `HTTP 307 -> /login?next=%2Femployee` and `HTTP 307 -> /login?next=%2Fadmin`                                                                                                                                      | **PASSED** |
| **CSV Report API Unauthenticated (`GET /api/reports/submissions`)** | `curl -sS -o /dev/null -w "%{http_code}"`                    | `HTTP 401`                                                                                                                                                                                                        | **PASSED** |
| **Login Page (`GET /login`)**                                       | `curl` + owner screenshot                                    | `HTTP 200` rendering Corporate Performance Arena login UI                                                                                                                                                         | **PASSED** |

---

## 2. Confirmed Cloud Blockers Preventing Full Cloud Regression Sign-Off

1. **[P0 BLOCKER] Exposed Secret Key Pending Rotation:**
   - Server-only `sb_secret_*` key was shared in chat during cloud onboarding and has not yet been confirmed rotated/revoked in Supabase Cloud (`sojwqfzzxcazgsqokkss`) and updated in Vercel.
2. **[P0 BLOCKER] Public Signup Enabled in Supabase Cloud Screenshot:**
   - Screenshot of `sojwqfzzxcazgsqokkss/auth/providers` showed `Allow new users to sign up` turned **ON**, violating the mandatory invitation/admin-only policy (`AGENTS.md` §3).
3. **[P1 BLOCKER] Cloud Demo Auth / Seed Parity Out-of-Sync:**
   - Authenticated login attempts on `dashboard-mansek.vercel.app/login` returned `"Email atau kata sandi tidak valid, atau akun belum aktif."`, indicating `supabase/seed.sql` accounts are missing or mis-hashed on `sojwqfzzxcazgsqokkss`, and V2.1 migration `202612160001_v21_sprint01_hardening.sql` plus latest `main` code have not yet been deployed/pushed to Vercel.
4. **[INFO] CLI Access Constraint:**
   - Local workstation does not have `vercel` CLI installed or authenticated Management API tokens for `sojwqfzzxcazgsqokkss`; automated cloud mutations/login tests were intentionally skipped to respect authorization boundaries.

---

## 3. Cloud Release Gate Checklist (Must Pass After Owner Resolves Blockers)

Once the owner completes the rotation + auth lock + `db push` + optional staging seed + Vercel redeploy checklist:

1. Run isolated synthetic Cloud E2E regression (`Employee` login -> submit -> `Reviewer` approve -> `1` ledger credit -> `Leaderboard` refresh -> `Management` read-only + CSV export -> rejection & revision flows).
2. Verify `/auth/v1/signup` fails closed on Cloud (`enable_signup = false`).
3. Verify `202612160001` CSP header (`Content-Security-Policy`) is live on `dashboard-mansek.vercel.app`.
4. Clean up test synthetic submission rows or reset the **demo** database cleanly before mentor walkthrough.
