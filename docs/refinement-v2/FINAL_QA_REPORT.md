# FINAL_QA_REPORT.md — Hasil Uji Fungsional & End-to-End (Sprint 05)

**Tanggal Uji:** 2026-12-15 (WIB)  
**Lingkungan Uji:** Next.js `16.5.1` Production Server (`next start -p 3100`) + Supabase/PostgreSQL 17 Lokal (OrbStack) + Data Sintetis `supabase/seed.sql` (8 migrasi diterapkan bersih).

---

## 1. Ringkasan Gerbang Mutu Statis & Unit/Integrasi

| Pemeriksaan                 | Perintah                                | Hasil Aktual                                        |
| :-------------------------- | :-------------------------------------- | :-------------------------------------------------- |
| Formatting                  | `npm run format:check`                  | **PASSED** (100% sesuai Prettier)                   |
| TypeScript Strict           | `npm run typecheck`                     | **PASSED** (`0` error)                              |
| ESLint                      | `npm run lint`                          | **PASSED** (`0` error, `0` warning)                 |
| Unit & Integrasi (Vitest)   | `npm run test`                          | **PASSED** (`10` file tes, `48` skenario tes lulus) |
| Production Build            | `npm run build`                         | **PASSED** (`30` rute App Router + `Proxy`)         |
| Smoke & Proteksi Playwright | `PLAYWRIGHT_PORT=3100 npm run test:e2e` | **PASSED** (`8/8` skenario lulus)                   |

---

## 2. Pengujian Skenario End-to-End (A–F) + Asersi PostgreSQL

Dijalankan melalui `sprint05_qa_and_matrix.mjs` dengan verifikasi langsung terhadap baris PostgreSQL:

| Skenario                     | Cakupan Uji & Asersi DB Aktual                                                                                                                                       | Hasil      |
| :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------- |
| **A — Employee (`Sinta`)**   | Login -> Lihat `YEC-2026` -> Pilih `General Event` -> Kirim klaim -> Konfirmasi tampil -> Poin resmi di `point_ledger` tetap `100` selama status pending.            | **PASSED** |
| **B — Reviewer (`Dimas`)**   | Login -> Cek isolasi multi-peran -> Buka `/reviewer/queue` -> Setujui klaim baru Sinta -> Saldo DB naik tepat sekali (`150`), `1` ledger, `1` audit, `1` notifikasi. | **PASSED** |
| **C — Alur Revisi**          | Reviewer minta revisi -> Sinta edit di `/revision` + isi referensi bukti -> Kirim ulang -> Reviewer menerima kembali entri terupdate.                                | **PASSED** |
| **D — Alur Penolakan**       | Reviewer menolak klaim dengan alasan wajib -> Status DB `rejected`, `point_ledger` terkait bernilai `0`.                                                             | **PASSED** |
| **E — Admin (`Raka`)**       | Buat draf kompetisi `Sprint 05 E2E Demo Cup` -> Aktifkan (`status='active'` terverifikasi di DB) + cek paginasi ganda `/admin/audit?auditPage=2`.                    | **PASSED** |
| **F — Management (`Nadia`)** | Buka `/management/reports` -> Ekspor CSV aman (`200 OK`, kolom terlabel rapi, bebas secret) -> Akses `/admin/campaigns` ditolak ke `/unauthorized`.                  | **PASSED** |

---

## 3. Pengujian Kasus Negatif, Batas & SQL/RLS

- **SQL/RLS Live (`verify_rls_live.sql`, `verify_sprint04_live.sql`, `verify_sprint05_live.sql`):** Seluruh asersi lulus bersih (`ALL_LIVE_DB_AND_RLS_ASSERTIONS_PASSED`, `SPRINT01_ALL_HARDENING_ASSERTIONS_PASSED`, `SPRINT04_ALL_SQL_OPTIMIZATION_CHECKS_PASSED`, `SPRINT05_ALL_SQL_ASSERTIONS_PASSED`), mencakup blokir `campaign_eligible_participants` untuk `authenticated`, kerahasiaan `draft`, penguncian `activity_id`/`point_rule_id` saat revisi, blokir edit langsung `awarded_points`, `team_id` reviewer ketat, saldo non-negatif, finalisasi atomik, dan pencegahan reward ganda.
- **Negatif UI/HTTP:** Login salah ditolak aman; `/auth/v1/signup` diblokir (`422`); rute UUID invalid (`/employee/campaigns/abc`, `/employee/submissions/abc`, `/reviewer/queue/abc`) menampilkan pesan ramah tanpa error PostgreSQL; karyawan ditolak `403` pada CSV & diarahkan ke `/unauthorized` pada `/admin`; pengguna multi-peran (`Dimas`) tidak mengalami kebocoran pengajuan peserta lain di `/employee/submissions`.

---

## 4. Metrik Kegunaan Otomatis (Headless Chromium)

- **Pengajuan Sederhana (`General Event`):** **3 klik**, selesai dalam **1.451 ms (`1,45 detik`)** setelah memilih CTA kategori dari Beranda.
- **Persetujuan Sederhana (Master-Detail):** **4 klik** (pilih klaim -> preset catatan -> `Setujui` -> konfirmasi), selesai dalam **1.794 ms (`1,79 detik`)** tanpa meninggalkan halaman antrean.
- _Catatan Kejujuran:_ Angka di atas adalah waktu eksekusi otomatis headless browser, bukan rata-rata UAT manusia.
