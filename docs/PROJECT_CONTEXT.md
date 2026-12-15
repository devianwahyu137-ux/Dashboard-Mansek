# PROJECT_CONTEXT.md

## 1. Overview

**Working Name:** AREA 3 — Performance & Rewards Hub  
**Tagline:** _One Team. One Challenge. One Achievement._  
**Concept:** Standalone internal employee gamification and performance reward web application inspired by the Area 3 Command Center dashboard from Mandiri Sekuritas.

This application is an **independent web platform**, not a tab or module embedded inside any prior Command Center dashboard.

---

## 2. Purpose & Core Value

Employees participate in structured performance campaigns, submit achievement reports with supporting evidence, receive verified points reviewed by authorized supervisors, track rankings across regional and category leaderboards, and earn recognition or rewards.

Administrators configure campaigns, activities, scoring rules, participants, and reward catalogs without modifying source code, while management receives read-only analytical visibility.

---

## 3. Organizational & Regional Scope

Initial regional structure:

- **Jabar Juara** (`JABAR_JUARA`)
- **Jateng DIY** (`JATENG_DIY`)
- **Kalimantan** (`KALIMANTAN`)

Regions contain sub-teams (`teams`) and regional participant/reviewer assignments. Regional boundaries enforce strict data isolation for employees and regional reviewers.

---

## 4. Gamification Categories

Initial configurable activity categories:

1. **Trading Saham** (`TRADING_SAHAM`)
2. **General Event** (`GENERAL_EVENT`)
3. **Rating Racing** (`RATING_RACING`)

### Key Domain Distinction: Master Leaderboard

- **Master Leaderboard** is an **aggregate ranking view** computed from verified points in `point_ledger`.
- **Master Leaderboard is NOT an activity category** and participants MUST NOT be able to submit achievements directly to Master Leaderboard.
- Additional categories and campaigns must be configurable via database/admin configuration without requiring source code modifications.

---

## 5. Policy & Confidentiality Guardrails

- Official Mandiri Sekuritas business rules, reward monetary/tier values, approval hierarchy, and scoring formulas are **not yet confirmed** as of Phase 01.
- No official corporate policies are invented or assumed as final requirements.
- All Phase 01 seed data (`Year-End Championship 2026`, users, submissions, point rules, rewards) is strictly **synthetic demonstration data**.
- Real employee PII, client details, account numbers, securities transaction records, and confidential evidence must never be stored in development repositories or external tools.
