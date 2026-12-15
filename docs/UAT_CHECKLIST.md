# UAT_CHECKLIST.md — Daftar Uji Penerimaan Pengguna (UAT)

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Skenario Data:** Data Sintetis (`Year-End Championship 2026` dari `supabase/seed.sql`)  
**Catatan Penting Kebijakan:** Seluruh formula poin (`Trading Saham`, `General Event`, `Rating Racing`), nilai reward, dan hierarki persetujuan pada demo ini adalah **placeholder sintetis** (`is_placeholder_demo = true`) sambil menunggu konfirmasi resmi manajemen (`OQ-01`–`OQ-08` pada `docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`).

---

## 1. Alur Demonstrasi End-to-End (Supervisor Walkthrough)

| Langkah    | Aktor                                          | Aksi di Aplikasi                                                                                                                                     | Hasil yang Diharapkan                                                                                                         | Status UAT                |
| :--------- | :--------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------- | :------------------------ |
| **UAT-01** | Admin (`admin.demo@area3-demo.invalid`)        | Buka `/admin/campaigns`, buat campaign contoh (`draft`), atur periode Asia/Jakarta (WIB), lalu aktifkan                                              | Campaign tersimpan sebagai `active`; perubahan tercatat di `/admin/audit`                                                     | [ ] Belum dijalankan live |
| **UAT-02** | Admin                                          | Tambahkan aktivitas & aturan poin (`fixed`/`per_quantity`/`threshold`/`milestone`) pada kategori valid (`General Event`), BUKAN `Master Leaderboard` | Aktivitas muncul untuk peserta eligible; `Master Leaderboard` ditolak sistem                                                  | [ ] Belum dijalankan live |
| **UAT-03** | Employee (`employee.jabar@area3-demo.invalid`) | Buka `/employee` dan `/employee/campaigns`, pilih campaign aktif, buka detail aturan                                                                 | Status kelayakan tampil jelas dengan tanggal batas dalam WIB                                                                  | [ ] Belum dijalankan live |
| **UAT-04** | Employee (Mobile `390x844` / Desktop)          | Buka `/employee/submissions/new`, kirim pencapaian baru; coba klik ganda tombol kirim                                                                | Satu pengajuan `submitted` tercipta (`idempotency_key`), estimasi poin tampil dengan disclaimer belum resmi sebelum disetujui | [ ] Belum dijalankan live |
| **UAT-05** | Reviewer (`reviewer.jabar@area3-demo.invalid`) | Buka `/reviewer/queue` (filter region `Jabar Juara`), verifikasi pengajuan region lain tidak dapat diakses                                           | Antrean hanya menampilkan region berwenang; tombol Approve tidak tersedia untuk pengajuan milik sendiri                       | [ ] Belum dijalankan live |
| **UAT-06** | Reviewer                                       | Lakukan **Minta Revisi** (alasan wajib), lalu Employee memperbaiki via `/employee/submissions/[id]/revision`                                         | Status berubah ke `revision_requested`, Employee melihat catatan reviewer & form revisi terisi awal                           | [ ] Belum dijalankan live |
| **UAT-07** | Reviewer                                       | Setujui pengajuan hasil revisi pada `/reviewer/queue/[id]` dengan konfirmasi                                                                         | Status menjadi `approved`, tepat **1 entri** masuk ke `point_ledger`, notifikasi terkirim ke Employee                         | [ ] Belum dijalankan live |
| **UAT-08** | Employee                                       | Buka `/employee`, `/employee/leaderboard` (tab Master & kategori), dan `/employee/rewards`                                                           | Poin terverifikasi & peringkat pribadi bertambah sesuai `point_ledger`                                                        | [ ] Belum dijalankan live |
| **UAT-09** | Management (`mgmt.demo@area3-demo.invalid`)    | Buka `/management` dan `/management/reports`, lalu unduh ekspor CSV                                                                                  | Grafik, metrik partisipasi, dan ekspor CSV bekerja **read-only** tanpa tombol tulis                                           | [ ] Belum dijalankan live |
| **UAT-10** | Admin                                          | Lakukan finalisasi campaign (`finalize_campaign`) & penetapan reward di `/admin/rewards`                                                             | Snapshot klasemen terkunci; duplikasi reward `(reward_id, campaign_id, user_id)` ditolak database                             | [ ] Belum dijalankan live |

---

## 2. Daftar Periksa Non-Fungsional & Keamanan

| ID              | Pengujian                                                               | Ekspektasi                                                                             | Status                                        |
| :-------------- | :---------------------------------------------------------------------- | :------------------------------------------------------------------------------------- | :-------------------------------------------- |
| **UAT-SEC-01**  | Akses `/employee`, `/admin`, `/reviewer`, `/management` tanpa login     | Otomatis diarahkan ke `/login` (`307`); `/api/reports/submissions` mengembalikan `401` | [x] Lulus di Playwright E2E                   |
| **UAT-SEC-02**  | Cek opsi daftar publik di `/login`                                      | Tidak ada registrasi mandiri; hanya login undangan/admin                               | [x] Lulus di Playwright E2E                   |
| **UAT-SEC-03**  | Uji CSV Formula Injection (`=SUM(...)`, `+`, `-`, `@`, tab)             | Sel diawali tanda kutip tunggal `'` di file CSV hasil ekspor                           | [x] Lulus di Vitest (`reporting.test.ts`)     |
| **UAT-RESP-01** | Uji layar `320px`, `390px`, `768px`, `1024px`, `1440px` di `/login`     | Tidak ada horizontal scroll halaman, mode Gelap & Terang terbaca jelas                 | [x] Lulus di Playwright E2E                   |
| **UAT-DB-01**   | Penolakan `UPDATE`/`DELETE` langsung pada `point_ledger` & `audit_logs` | Ditolak trigger PostgreSQL meski dilakukan admin                                       | [x] Lulus pada PostgreSQL 17 lokal (OrbStack) |
