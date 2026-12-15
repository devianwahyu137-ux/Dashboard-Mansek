# RELEASE_NOTES_V2.md — Catatan Rilis Refinement V2

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Versi:** `0.2.0-demo` (Refinement V2 — Sprints 01–05)  
**Status Rilis:** **READY FOR MENTOR DEMONSTRATION**  
**Tanggal:** 2026-12-15 (WIB)

---

## Ringkasan Perubahan Utama V2

1. **Arsitektur Dua Hub & Navigasi Ringkas:** Memisahkan pengalaman **Participant Hub** (Peserta) dan **Control Center** (Reviewer, Admin, Management) dengan pengalihan peran aman bagi pengguna multi-peran.
2. **Desain _Corporate Performance Arena_:** Mode Terang default yang bersih dengan dukungan penuh Mode Gelap, Hero kompetisi aktif, podium adaptif, badge status semantik, dan dukungan mobile/tablet responsif (`320px` hingga `2560px`).
3. **Penyederhanaan Alur Peserta:** Form pengajuan adaptif per kategori, kalkulator estimasi real-time, 4 grup status riwayat, serta transparansi status progres reward.
4. **Control Center Efisien:** Pusat Persetujuan _Master-Detail Split View_, pembuatan kompetisi berbasis template demo + versi aturan `v2+`, dialog pengelolaan peserta ringkas, validasi kelayakan reward pra-penetapan, serta laporan & ekspor CSV aman.
5. **Penguatan Keamanan & Integritas PostgreSQL (`202612150001`–`202612150004`):** Penutupan celah `NULL` pada `app.rpc_context`, pencabutan eksposur RPC internal, kerahasiaan `draft`, penguncian aturan saat revisi, isolasi baca multi-peran, dan header keamanan HTTP.
6. **Lingkungan Demo Sintetis Terstandar:** Penambahan skenario lengkap di `supabase/seed.sql` (disetujui, menunggu, revisi, ditolak, dan reversal `-50 poin`) serta skrip reset lokal terproteksi `scripts/reset-demo-db.sh`.
