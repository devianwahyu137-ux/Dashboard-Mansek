# API_CONTRACT.md

## 1. Phase 01 Endpoints & Server Actions (Implemented)

### `GET /api/health`

- **Auth:** Public (non-sensitive liveness check for Docker / Playwright / uptime probes)
- **Response (`200 OK`):**
  ```json
  {
    "status": "ok",
    "service": "area3-performance-hub",
    "timezone": "Asia/Jakarta",
    "timestampUtc": "2026-12-14T12:47:30.000Z",
    "timestampJakarta": "14 Des 2026, 19.47 WIB",
    "supabaseConfigured": true
  }
  ```
- **Security Note:** Never leaks URLs, keys, DB strings, or internal environment secrets.

### Server Action: `signInWithPasswordAction` (`src/features/auth/actions.ts`)

- **Input (Zod):** `{ email: string (email), password: string (min 6), next?: string }`
- **Behavior:**
  - Validates credentials via Supabase SSR (`supabase.auth.signInWithPassword`).
  - Rejects users without an `active` profile or active role assignment.
  - Prevents open redirects (`next` must be a safe internal path starting with `/` and not `//`).
  - Redirects to safe `next` path (if authorized for user's roles) or role default home (`/admin`, `/management`, `/reviewer`, `/employee`).

### Server Action / Route: `signOutAction` (`src/features/auth/actions.ts`) & `POST /auth/logout`

- **Behavior:** `POST /auth/logout` enforces same-origin `Origin` header validation (where present), records an `auth.logout` audit event when an active session is present, calls `supabase.auth.signOut()`, clears SSR auth cookies, and redirects to `/login`.

---

## 2. Employee & Shared Server Contracts (Phase 02–05 Implemented)

All Route Handlers and Server Actions validate inputs with Zod, verify `supabase.auth.getUser()`, enforce active profile/RBAC + regional scope, enforce `idempotency_key` on creation/review mutations, and emit `audit_logs` on consequential events:

- **Employee Submissions (`src/features/submissions/actions.ts`):**
  - `createSubmissionAction(input)` — Creates a `submitted` achievement claim after checking active/eligible campaign membership, submission deadline, submittable category (`Master Leaderboard` blocked), frequency limit (`max_claims_per_user`), and estimated preview calculation (`src/features/submissions/scoring.ts`). Official awarded points remain server/DB controlled.
  - `resubmitRevisionAction(input)` — Updates and resubmits a `revision_requested` claim owned by the active employee.
  - `withdrawSubmissionAction(input)` — Transitions `submitted` or `revision_requested` owned claims into `withdrawn` with audit trail.
  - `markNotificationReadAction(formData)` — Marks an individual or all unread user notifications as read (protected by DB field-immutability trigger).
- **Employee Queries (`src/features/employee/server.ts`):**
  - `getEmployeeCampaigns`, `getEmployeeCampaign`, `getSubmissionOptions`, `getEmployeeSubmissions`, `getEmployeeSubmission`, `getEmployeeLedger`, `getEmployeeNotifications`, `getLeaderboardData` (calling `public.get_campaign_leaderboard(...)` for Master, Category, and Regional standings with Top-3 podium & pagination), `getRewards`.
- **Profile Preferences (`src/features/auth/actions.ts`):**
  - `updateOwnProfileAction` — Updates permitted self-service fields (`displayName`, `preferredLocale`) for the authenticated active user without privilege escalation.

## 3. Phase 03 Reviewer & Admin Server Contracts (Implemented)

### Server Action: `processReviewAction` (`src/features/reviews/actions.ts`)

- **Role:** `REVIEWER` in regional/team scope or `ADMIN`.
- **Input:** submission UUID, decision (`approved`, `rejected`, `revision_requested`), mandatory 3–3000 character reason, idempotency key.
- **Database:** calls `public.process_submission_review(...)`.
- **Security:** RPC rechecks authentication, role, scope, ownership conflict (`user_id <> reviewer_id`), and pending status. Approval atomically creates review, notification, audit, and one ledger award where applicable.

### Admin Governance Actions (`src/features/governance/actions.ts`)

- `createCampaignAction`, `editDraftCampaignAction`, `updateCampaignStatusAction` (`draft -> active -> paused -> closed -> finalized -> archived`; finalization invokes `public.finalize_campaign(...)` and writes deterministic snapshots).
- `createCategoryAction` & `createActivityWithRuleAction` — Creates configurable categories and campaign activities + initial versioned `point_rules` (`fixed`, `per_quantity`, `threshold`, `milestone`, `bonus`, `penalty`, `correction`).
- `enrollCampaignParticipantAction`, `updateParticipantScopeAction`, `assignUserRoleAction` — Manages campaign participant eligibility, regional/team membership, account `status` (`active` / `inactive` / `suspended`), and scoped multi-role assignments.
- `adjustLedgerAction` — Invokes `public.admin_adjust_point_ledger(...)` for controlled adjustments or exact compensating `reversal` entries.
- `createRewardAction`, `assignRewardAction`, `updateRewardAwardStatusAction` — Configures rank/milestone/quota recognition rewards, assigns unique `(reward_id, campaign_id, user_id)` awards, and updates fulfillment status (`awarded` / `delivered` / `revoked`) with notifications and audit logging.

## 4. Phase 04 Reporting Contract (Implemented)

### `GET /api/reports/submissions`

- **Roles:** `ADMIN` or `MANAGEMENT` only.
- **Filters:** `campaign`, `region`, `category`, `status`, `dateFrom`, `dateTo`.
- **Response:** UTF-8 BOM CSV attachment containing submission IDs, campaign/region/category metadata, status, claimed points, awarded points, and submitted/reviewed Asia/Jakarta timestamps (`Cache-Control: no-store`).
- **Security:** Re-verifies the authenticated session and role server-side. Neutralizes formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) via `src/features/reporting/csv.ts`. Evidence paths, private employee details, secrets, passwords, and audit metadata are excluded.
