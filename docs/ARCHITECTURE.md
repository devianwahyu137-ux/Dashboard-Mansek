# ARCHITECTURE.md

## 1. Architectural Style

**AREA 3 — Performance & Rewards Hub** is designed as a **modular monolith** built on Next.js 16 (App Router) backed by PostgreSQL and Supabase Auth/RLS.

Why a modular monolith:

- Enforces crisp domain separation (`auth`, `dashboard`, `campaigns`, `submissions`, `reviews`, `ledger`, `leaderboards`, `rewards`, `audit`) inside a single deployable Next.js runtime.
- Avoids distributed-system overhead while guaranteeing transactional integrity in PostgreSQL (`submission_reviews` + `point_ledger` + `audit_logs`).
- Supports future extraction of reporting or batch snapshot jobs without rewriting core domain contracts.

---

## 2. Directory & Layer Boundaries

```text
src/
├── app/                      # Next.js App Router: layouts, pages, loading/error states, API routes
│   ├── (auth)/login/         # Public login entry (redirects authenticated users)
│   ├── (protected)/          # Role-gated dashboards (/employee, /reviewer, /admin, /management)
│   ├── api/health/           # Public health check endpoint (no secrets exposed)
│   └── unauthorized/         # Explicit access-denied route
├── components/
│   ├── layout/               # AppShell (sidebar, header, role switcher, theme toggle, logout)
│   └── ui/                   # Reusable shadcn/ui-compatible design primitives
├── features/                 # Feature modules (domain types, schemas, server services, UI)
│   ├── auth/                 # Login form, server actions (signIn, signOut), profile session loader
│   ├── dashboard/            # Role workspace shell summary cards (Phase 01 scaffold)
│   ├── campaigns/            # Campaign & category domain contracts
│   ├── submissions/          # Submission state machine & validation contracts
│   ├── reviews/              # Review decision & self-approval guard contracts
│   ├── ledger/               # Point ledger balance & reversal invariants
│   ├── leaderboards/         # Master/Regional/Category ranking contracts
│   ├── rewards/              # Reward catalog & award contracts
│   └── audit/                # Structured audit log contract
├── lib/
│   ├── auth/rbac.ts          # Role hierarchy, route mapping, authorization checks
│   ├── env.ts                # Zod-validated public & server-only env parsing
│   ├── supabase/
│   │   ├── client.ts         # Browser Supabase client (anon key only)
│   │   ├── server.ts         # Server Component / Server Action / Route Handler SSR client
│   │   └── admin.ts          # Server-only service-role client (strictly guarded)
│   ├── time/jakarta.ts       # UTC storage <-> Asia/Jakarta display & deadline utilities
│   └── utils.ts              # Shared className/formatting helpers
└── proxy.ts                  # Next.js 16 Request Proxy (session cookie refresh & coarse gate)
```

---

## 3. Request & Auth Boundary Flow

1. **Next.js 16 Proxy (`src/proxy.ts`):**
   - Refreshes Supabase SSR session cookies via `getAll` / `setAll`.
   - Calls `supabase.auth.getUser()` to validate the JWT/session server-side.
   - Redirects unauthenticated requests away from protected routes (`/employee`, `/reviewer`, `/admin`, `/management`, `/dashboard`) to `/login?next=<path>`.
   - _Important:_ Proxy is only the UX/edge gatekeeper — never the sole security control.
2. **Server Component & Server Action Guard (`src/features/auth/server.ts`):**
   - Re-verifies authenticated user via `supabase.auth.getUser()`.
   - Queries `profiles` + active `user_roles` using the user-scoped SSR client (subject to PostgreSQL RLS!).
   - Checks `requireRole(sessionUser, allowedRoles)` and redirects unauthorized users to `/unauthorized` (or role home when navigating `/dashboard`).
3. **PostgreSQL Row Level Security (RLS):**
   - Every domain table has RLS enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`).
   - `anon` has zero table access; `authenticated` access is explicitly scoped by user ownership, active role, and assigned `region_id` / `team_id`.

---

## 4. Timezone Architecture

- **Database:** All temporal columns are `timestamptz` stored in UTC (`DEFAULT now()`).
- **Application / Business Logic (`src/lib/time/jakarta.ts`):** Formats user-facing timestamps in `Asia/Jakarta` (`WIB`) and parses/evaluates admin-configured campaign deadlines anchored to `Asia/Jakarta` (`+07:00`) before storing or comparing as UTC instants.

---

## 5. Deployment Topology (Docker-Ready)

- `next.config.ts` uses `output: 'standalone'`.
- `Dockerfile` executes a 3-stage non-root build (`deps` -> `builder` -> `runner` on port `3000`).
- Supabase PostgreSQL + Auth + Storage run as managed external/self-hosted Supabase services configured purely through environment variables.
