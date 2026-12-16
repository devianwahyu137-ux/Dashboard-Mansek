# KNOWN_ISSUES.md — Daftar Isu Terbuka, Batasan & Risiko Terdokumentasi (V2.1 Sprint 03)

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Pembaruan Terakhir:** 2026-12-16 (Asia/Jakarta)

---

## 1. Blocker Rilis Cloud (Status: **Terbuka — Wajib Aksi Pemilik**)

| ID        | Prioritas | Deskripsi Masalah                                                                                                                                                      | Dampak Saat Ini                                                                         | Dokumen Rujukan                                                                                                                  |
| :-------- | :-------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| **KI-01** | **P0**    | Kunci rahasia server Supabase (`sb_secret_*`) untuk proyek Cloud `sojwqfzzxcazgsqokkss` sempat tertampil di riwayat chat & belum terkonfirmasi dicabut/dirotasi.       | URL cloud **tidak aman** dibagikan ke pihak luar sebelum rotasi + pembaruan env Vercel. | [FINAL_SECURITY_REPORT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/FINAL_SECURITY_REPORT.md) §1      |
| **KI-02** | **P0**    | Pengaturan Cloud Supabase Auth (`sojwqfzzxcazgsqokkss`) teramati mengaktifkan pendaftaran publik (`Allow new users to sign up = ON`).                                  | Berpotensi melanggar kebijakan akses undangan/admin-only jika dibiarkan di cloud.       | [CLOUD_VERIFICATION_REPORT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/CLOUD_VERIFICATION_REPORT.md) |
| **KI-03** | **P1**    | Cloud `dashboard-mansek.vercel.app` masih menjalankan build pra-V2.1 (tanpa header `CSP`), tertinggal 2 migrasi (`202612160001`–`0002`), dan seed Cloud belum sinkron. | Login demo di cloud gagal & patch keamanan/UI V2.1 belum live di URL Vercel.            | [CLOUD_VERIFICATION_REPORT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/CLOUD_VERIFICATION_REPORT.md) |

---

## 2. Batasan Uji & Tooling di Workstation Saat Ini

- **KI-04 (Tooling Tidak Tersedia):** `lighthouse`, `@axe-core/playwright`, dan `vercel` CLI tidak terpasang; tidak ada skor Lighthouse, hasil scan `axe-core` otomatis, maupun log runtime Vercel CLI.
- **KI-05 (Uji Perangkat Fisik & Screen Reader):** Uji responsif Safari/WebKit dijalankan via emulasi Playwright macOS (bukan perangkat fisik iPhone/iPad), dan belum dilakukan penelusuran suara VoiceOver/NVDA manual.
- **KI-06 (Skala Data & Masa Berlaku Seed):** Benchmark hanya memakai data sintetis (`6` akun, `1` kompetisi demo aktif `01 Okt`–`31 Des 2026 WIB`). Demonstrasi di tahun `2027` memerlukan perpanjangan periode atau pembuatan kompetisi baru via akun Admin.

---

## 3. Keputusan Kebijakan Bisnis Resmi yang Masih Terbuka

Seluruh formula perhitungan poin, batas klaim, hierarki persetujuan lintas cabang, kelayakan unggah lampiran bukti (`OQ-04`), dan nilai reward korporat di aplikasi saat ini bersifat **aturan demonstrasi sintetis yang dapat dikonfigurasi**. Daftar lengkap `12` pertanyaan kebijakan (`OQ-01` s.d. `Q-12`) tetap dicatat untuk konfirmasi mentor di [BUSINESS_RULE_GAPS.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/BUSINESS_RULE_GAPS.md) dan [ASSUMPTIONS_AND_OPEN_QUESTIONS.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md).
