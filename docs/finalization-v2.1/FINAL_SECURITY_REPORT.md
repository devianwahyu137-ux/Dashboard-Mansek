# FINAL_SECURITY_REPORT.md — Audit Keamanan Final & Insiden Kredensial (V2.1 Sprint 03)

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Tanggal Audit:** 2026-12-16 (Asia/Jakarta)  
**Cakupan:** Kontrol Akses (RBAC/RLS), Integritas Ledger & RPC, Keamanan Web (`CSP`/Headers/Ekspor), dan Status Insiden Secret Key Cloud.

---

## 1. Status Insiden Keamanan Kredensial (Wajib Selesai Pemilik Sebelum Rilis Cloud)

| Aspek Insiden                  | Status Terkini                                                                                                                                           |
| :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Kredensial Terpapar**        | Kunci rahasia server Supabase (`sb_secret_*`, dipetakan sebagai `SUPABASE_SERVICE_ROLE_KEY` pada proyek Cloud `sojwqfzzxcazgsqokkss`) dibagikan di chat. |
| **Paparan di Repo / Bundle**   | **0 temuan.** Scan riwayat Git (`git log`), file terlacak, `.env.example`, dokumentasi, dan `.next/static/chunks/` setelah build terakhir bersih total.  |
| **Status Kunci di Cloud**      | **BELUM TERKONFIRMASI DICABUT — BLOCKER P0 CLOUD.** Pencabutan & rotasi membutuhkan akses dashboard Supabase/Vercel pemilik.                             |
| **Pendaftaran Publik (Cloud)** | **BELUM TERKONFIRMASI NONAKTIF — BLOCKER P0 CLOUD.** Pada tangkapan layar sebelumnya `Allow new users to sign up` di Cloud tampak aktif (**ON**).        |

> [!CAUTION]
> Jangan membagikan URL cloud (`dashboard-mansek.vercel.app`) ke mentor atau pihak eksternal sebelum seluruh item pada [CLOUD_VERIFICATION_REPORT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/CLOUD_VERIFICATION_REPORT.md) §3 dan [DEPLOYMENT_HANDOVER.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/DEPLOYMENT_HANDOVER.md) dijalankan dan terverifikasi.

---

## 2. Hardening Keamanan Aplikasi & PostgreSQL yang Diterapkan (Sprint 01–03)

### A. Lapisan Aplikasi Next.js 16

- **Pemisahan Rahasia Server:** `src/lib/supabase/admin.ts` hanya diimpor di skrip/lapisan server; grep `.next/static/` mengonfirmasi nol kebocoran kunci rahasia ke bundel peramban.
- **Proteksi Rute & Sesi (`src/proxy.ts` + Server Layer):** Setiap route terlindungi memeriksa ulang autentikasi dan peran di Server Components, Server Actions, dan Route Handlers (fail-closed; `MANAGEMENT` ditolak mutasi dan dialihkan ke `/unauthorized` pada rute `/admin`).
- **Keamanan HTTP & Redirect (`next.config.ts`, `/auth/logout`, `/employee/leaderboard`):**
  - Header `Content-Security-Policy` (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, dan `Permissions-Policy`. _(Catatan: header `CSP` baru aktif setelah build V2.1 dideploy ke Vercel.)_
  - Validasi host `/auth/logout` menggunakan allowlist `host` / `NEXT_PUBLIC_APP_URL` untuk mencegah host-header injection.
  - Sanitisasi redirect internal (`sanitizeInternalNextPath`) dan netralisasi formula injection CSV (`tests/unit/reporting.test.ts`).
- **Dependensi:** `npm audit --omit=dev` dijalankan kembali pasca-perbaikan akhir dengan hasil `0 vulnerabilities` (berlaku untuk dependensi produksi).

### B. Lapisan Database PostgreSQL 17 & RLS (`202612140002`–`202612160002`)

- **Isolasi & Integritas Pengajuan (`202612160002`):**
  - `submissions_update_scoped` menutup jalur `UPDATE` langsung PostgREST oleh Reviewer non-admin; keputusan review wajib melewati fungsi `SECURITY DEFINER` `process_submission_review()`.
  - Trigger `enforce_submission_integrity()` menolak pembatalan (`withdrawn`) pada kompetisi `closed`/`finalized`/`archived` serta memaksa `occurred_at` berada pada rentang `[starts_at, min(ends_at, todayWIB)]`.
- **Anti-Konflik & Tata Kelola Peran (`202612160001`–`0002`):**
  - Reviewer dilarang memverifikasi klaim sendiri (trigger + RPC + kontrol UI).
  - `enforce_user_role_safety()` mencegah admin mencabut/menukar peran admin miliknya sendiri atau menghapus admin aktif terakhir.
  - Klaim milik pengguna berstatus tidak aktif atau tidak eligible otomatis ditolak pada saat persetujuan.
- **Imutabilitas Ledger & Integritas Reward (`202612160002`):**
  - `point_ledger` append-only (koreksi hanya melalui baris `reversal`).
  - `enforce_reward_award_integrity()` mewajibkan `campaign.status = 'finalized'` untuk hadiah berbasis peringkat (`rank_based`), terlepas dari flag konfigurasi.
  - Pengetatan trigger imutabilitas pada `campaigns` (`finalized -> archived`), `activities`, `point_rules`, dan `leaderboard_snapshots`, serta penamaan kolom eksplisit pada kebijakan RLS `point_ledger` dan `reward_awards`.
- **Bukti Pengajuan & Data Sensitif:** Unggah berkas dinonaktifkan (`OQ-04`); referensi bukti bersifat teks deskriptif non-eksekusi; nol kata sandi tersimpan di `public.profiles`.
