# SECURITY_REVIEW.md — Audit Keamanan OWASP & Database (Sprint 05)

**Tanggal Audit:** 2026-12-15 (WIB)  
**Lingkungan:** Next.js `16.5.1` (`next start`) + PostgreSQL 17 / Supabase Auth Lokal (`202612140001`–`202612150004`). Tidak ada pengujian terhadap sistem produksi Mandiri Sekuritas.

---

## 1. Perbaikan Keamanan Kritikal & Menengah yang Diselesaikan di Sprint 05

1. **[P0] Celah `NULL` pada Pemeriksaan `app.rpc_context` di Sesi DB Baru (`202612150004`):**
   - Pada koneksi PostgreSQL baru, `current_setting('app.rpc_context', true)` bernilai `NULL`, sehingga `NOT v_trusted_rpc` ikut bernilai `NULL` pada ekspresi `IF NOT v_trusted_rpc` dan melewati guard edit langsung `awarded_points` via PostgREST.
   - **Perbaikan:** Seluruh fungsi terproteksi ditulis ulang secara atomik memakai `COALESCE(current_setting('app.rpc_context', true), '') = 'area3_trusted_rpc'` serta default DB `app.rpc_context = ''`, dan diverifikasi langsung di `verify_sprint05_live.sql`.
2. **[P1] Enumerasi Peserta via RPC `campaign_eligible_participants(uuid)` (`202612150003`):**
   - Fungsi `SECURITY DEFINER` ini sebelumnya memiliki `GRANT EXECUTE TO authenticated`. Hak eksekusi dicabut (`REVOKE ALL ... FROM PUBLIC, anon, authenticated`) sehingga hanya dapat dipanggil internal oleh `get_campaign_leaderboard` dan `finalize_campaign`.
3. **[P2] Isolasi `draft`, Kunci Aturan Revisi, Cakupan Tim & Leaderboard Global (`202612150003`):**
   - Memulihkan `status <> 'draft'` pada RLS `submissions` & `submission_attachments` untuk non-pemilik.
   - Mengunci `activity_id` & `point_rule_id` saat peserta mengirim ulang `revision_requested`.
   - Memperketat `profiles`, `campaign_participants`, `point_ledger`, dan `reward_awards` agar Reviewer bertim khusus tidak bisa membaca peserta bertim `NULL` di wilayah yang sama.
   - Membatasi `get_campaign_leaderboard(NULL, ...)` & `leaderboard_snapshots` sesuai kelayakan kompetisi pemanggil.
4. **[P2] Kebocoran Baca Multi-Peran & Header Keamanan HTTP (`src/`):**
   - `getEmployeeSubmissions(userId)` dan `getEmployeeSubmission(id, userId)` kini memfilter `.eq('user_id', userId)`.
   - `markNotificationReadAction` dibuka untuk semua peran aktif terotentikasi (`requireSessionUser()`).
   - `next.config.ts` menambahkan `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy`.
   - `escapeCsvValue` diperketat untuk awalan spasi/`\n` sebelum karakter formula (`=`, `+`, `-`, `@`).

---

## 2. Status Kontrol OWASP & Dependensi

- **Dependensi (`npm audit --omit=dev`):** `found 0 vulnerabilities`.
- **Autentikasi & Sesi:** Pendaftaran publik diblokir (`enable_signup = false`, `422` terverifikasi), tanpa kolom password di `public.profiles`, `service_role` tidak pernah masuk bundle klien.
- **Unggah Berkas:** Tetap dinonaktifkan sampai kebijakan penyimpanan & pemindaian malware (`OQ-04`) disetujui.
- **Data Seed:** `supabase/seed.sql` hanya berisi akun fiktif (`@area3-demo.invalid`) untuk pengembangan lokal dan dilarang dijalankan di produksi.
