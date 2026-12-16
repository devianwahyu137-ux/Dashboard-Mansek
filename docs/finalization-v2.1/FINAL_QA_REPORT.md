# FINAL_QA_REPORT.md — Laporan Verifikasi Independen & Uji Fungsional (V2.1 Sprint 03)

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Rilis Target:** V2.1 (`Release Gate`: **READY FOR LOCAL MENTOR DEMONSTRATION**)  
**Tanggal Verifikasi:** 2026-12-16 (Asia/Jakarta)  
**Lingkungan Uji:** Next.js `16.5.1` (`next start` build produksi), PostgreSQL 17 & Supabase Auth Lokal (`127.0.0.1:54321–54322`), Vitest `5.1.2`, Playwright `1.66.0` (Chromium + emulasi WebKit).

---

## 1. Ringkasan Matriks Kepatuhan (Acceptance Matrix)

| Area / Kebutuhan                                                | Status Implementasi | Status Verifikasi | Catatan Bukti                                                                                                                                    |
| :-------------------------------------------------------------- | :------------------ | :---------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| Login & Proteksi Rute (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MGMT`) | Implemented         | Passed            | Redirect `/login?next=...`, fail-closed API `401`, invalid login ditolak, `back`/`reload` aman.                                                  |
| **Skenario A — Employee Hub & Submit 3 Kategori**               | Implemented         | Passed            | Submit `Trading Saham`, `General Event`, `Rating Racing` (`1.980 ms`); poin resmi tetap `100` saat pending.                                      |
| **Skenario B — Reviewer Approval & Ledger Tunggal**             | Implemented         | Passed            | Toast konfirmasi muncul, status `approved`, `1` entri `point_ledger` (`+100`), `1` `audit_logs`, `1` notifikasi (`1.650 ms`).                    |
| **Skenario C — Alur Revisi & Persetujuan Ulang**                | Implemented         | Passed            | Reviewer minta revisi -> Sinta ubah & kirim (`submitted`) -> approval kedua memberi `+50` poin sesuai rule terikat.                              |
| **Skenario D — Penolakan Pengajuan**                            | Implemented         | Passed            | Reviewer tolak dengan alasan wajib -> status `rejected`, `0` entri `point_ledger`.                                                               |
| **Skenario E — Leaderboard & Reward Eligibility**               | Implemented         | Passed            | Akumulasi poin Sinta menjadi `250`, klasemen kategori & Master Leaderboard sinkron, halaman Reward menampilkan kelayakan akurat.                 |
| **Skenario F — Siklus Kompetisi Admin Terisolasi**              | Implemented         | Passed            | Kompetisi uji `Kompetisi Terisolasi S3 QA` (`draft` -> aktivitas/aturan -> preview dialog -> `active` -> `closed` -> `finalized` + `fulfilled`). |
| **Skenario G — Management Read-Only & Ekspor CSV**              | Implemented         | Passed            | Ringkasan eksekutif & filter berjalan, ekspor CSV `HTTP 200`, akses `/admin` diblokir ke `/unauthorized`.                                        |
| **Skenario H — Multi-Peran & Anti-Self-Approval**               | Implemented         | Passed            | Dimas Wijaya (`EMPLOYEE` + `REVIEWER`) diblokir meninjau klaim sendiri (`Konflik Kepentingan Diblokir`, tombol Setujui tidak tersedia).          |
| **Database Hardening (`202612160002` + `0001` + `0003`)**       | Implemented         | Passed            | Semua **10 migrasi** & 3 skrip uji SQL hidup (`verify_sprint05_live`, `verify_v21_sprint01_live`, `verify_v21_sprint03_live`) lulus di PG 17.    |
| **Verifikasi Cloud (`dashboard-mansek.vercel.app`)**            | Partial (Old Build) | **Blocked**       | Publik `/api/health` (`200`) & `/employee` (`307`), namun rotasi `sb_secret_*`, signup OFF Cloud, `db push`, & redeploy masih menunggu pemilik.  |
| **Lighthouse CLI / `axe-core` / VoiceOver / Perangkat Fisik**   | Not Applicable      | Not Tested        | Tooling (`lighthouse`, `@axe-core/playwright`, `vercel` CLI) & perangkat iOS/iPadOS fisik tidak tersedia di workstation.                         |

---

## 2. Pengujian End-to-End Terukur (Skenario A–H)

Seluruh skenario dieksekusi otomatis memakai akun sintetis `@area3-demo.invalid` pada server produksi lokal dan diverifikasi langsung terhadap PostgreSQL (`supabase_db_area3-performance-hub`), kemudian database di-reset bersih kembali ke seed awal (`reset-demo-db.sh --confirm-local-demo-reset`):

1. **Skenario A (`A_employeeSubmission`):** Sinta Maharani masuk (`100` poin awal), mengirim klaim pada `Trading Saham`, `General Event`, dan `Rating Racing`. Waktu alur sederhana tercatat **`1.980 ms`**; poin terverifikasi terkonfirmasi tetap `100` selama status menunggu verifikasi.
2. **Skenario H (`H_multiRole`):** Dimas Wijaya mengirim klaim pribadi, berpindah ke Control Center -> Pusat Persetujuan, dan sistem memblokir tombol persetujuan dengan pesan `Konflik Kepentingan Diblokir`.
3. **Skenario B (`B_reviewerApproval`):** Dimas menyetujui klaim `Trading Saham` milik Sinta (`1.650 ms`). Verifikasi tabel langsung: `point_ledger = 1` (`+100`), `audit_logs = 1`, `notifications = 1`.
4. **Skenario C & D (`C_revisionWorkflow`, `D_rejectionWorkflow`):** Revisi `General Event` kembali `submitted` lalu disetujui (`+50` poin); klaim `Rating Racing` ditolak dengan `0` entri ledger.
5. **Skenario E (`E_leaderboardAndRewards`):** Poin Sinta terverifikasi **`250`** pada Master Leaderboard & Reward Hub. Reset filter wilayah pada Klasemen mengosongkan parameter wilayah (`regionResetCleared: true`).
6. **Skenario F (`F_adminLifecycle`):** Admin Raka Pradipta membuat kompetisi uji terisolasi, menyusun aktivitas/aturan, meninjau modal preview (`dialogFocusTrapped: true`), mengaktifkan, menutup, memfinalisasi, menugaskan reward ke Sinta, dan menandai distribusi **`fulfilled`**.
7. **Skenario G (`G_managementReadOnly`):** Nadia Kusuma mengakses `/management`, `/management/reports`, mengunduh `/api/reports/submissions` (`HTTP 200`), dan ditolak ke `/admin` (`/unauthorized`).

---

## 3. Temuan Bug Audit Independen yang Diperbaiki di Sprint 03

- **Tutup Celah RLS Update Langsung Reviewer (`submissions_update_scoped`):** Non-admin non-pemilik kini tidak dapat mengubah baris `submissions` melalui API PostgREST langsung; seluruh keputusan wajib melewati RPC `process_submission_review()` (`202612160002`).
- **Toast Reviewer Hilang Saat Revalidasi (`ReviewControls`):** `pushToast` dipindahkan masuk ke action `useActionState` agar umpan balik keputusan tampil konsisten sebelum komponen re-render.
- **Kebocoran Antrean Peran Ganda (`MANAGEMENT + REVIEWER`) & Opsi Wilayah Reviewer:** Antrean dan filter wilayah Control Center kini tetap terbatasi oleh cakupan `user_roles` Reviewer.
- **Filter Reset Klasemen & Aksesibilitas Podium Pencarian:** Reset filter wilayah menghapus query wilayah; baris hasil pencarian tidak diberi highlight peringkat #1–#3 bila tidak menempati posisi podium nyata.
- **Tanggal WIB & Target Non-Placeholder:** Batas `occurred_at` disamakan ketat di client, server action, dan trigger SQL (`starts_at` s.d. `min(ends_at, todayWIB)`); progress bar hero tidak memakai target fiktif `100` saat `targetPoints <= 0`.
- **Optimasi & Kebersihan Kode:** Penghapusan kueri ganda katalog di detail kompetisi & ringkasan laporan Management, lookup `Map` `O(1)` pada form penugasan reward, batas atas integer Zod `PG_INT4_MAX`, serta `COPY public` di `Dockerfile`.
