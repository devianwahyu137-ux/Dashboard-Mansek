# KNOWN_ISSUES.md — Daftar Isu & Ketergantungan Terbuka (Sprint 05)

**Status Cacat Kode/Keamanan P0 & P1:** `0` terbuka (seluruh temuan P0, P1, dan prioritas P2 dari audit Sprint 05 telah diperbaiki dan diverifikasi ulang).

---

## 1. Item Membutuhkan Keputusan Mentor / Pemangku Kebijakan (`P1 Policy Blockers`)

1. **Aturan Resmi Kategori (`OQ-01`):** Formula poin resmi, satuan metrik, dan batas klaim untuk `Trading Saham`, `General Event`, dan `Rating Racing` masih memakai skema demonstrasi sintetis.
2. **Hierarki & Cakupan Persetujuan (`OQ-02`, `OQ-03`):** Perlu konfirmasi persetujuan satu tingkat vs bertingkat dan aturan cakupan `team_id` vs `region_id`.
3. **Kebijakan Bukti & Privasi (`OQ-04`):** Unggah berkas dinonaktifkan hingga jenis berkas, penyamaran data nasabah, dan kebijakan storage disahkan.
4. **Klasemen, Reward & Pembatalan (`OQ-05`–`OQ-07`, `Q-09`–`Q-12`):** Konfirmasi aturan seri, visibilitas peserta `0` poin, status klaim pasca-reversal, serta dampak reversal setelah finalisasi/pemberian reward.
5. **Keamanan Infrastruktur Produksi (`OQ-08`):** Integrasi SSO korporat (OIDC/SAML), MFA wajib untuk Admin/Reviewer, dan WAF/rate-limiting sebelum rilis produksi.

---

## 2. Keterbatasan Lingkungan Uji & Infrastruktur (`P2 / P3`)

1. **Perangkat Fisik & Lighthouse CLI (`P2`):** Pengujian responsif dilakukan di emulasi Chromium (`68` cek) & WebKit (`9` cek); uji sentuh langsung pada iPhone/iPad fisik serta audit Lighthouse penuh belum dijalankan di workstation ini.
2. **Pemisahan Proyek Supabase Remote (`P2`):** Proyek cloud tertaut (`sakikffbqnupswscpees`) berisi skema lain dan dibiarkan tidak tersentuh. Staging online membutuhkan proyek Supabase atau server PostgreSQL khusus yang disetujui.
3. **Optimasi Minor yang Ditunda (`P3`):** Dynamic import (`next/dynamic`) untuk library grafik Recharts dan paginasi kursor ribuan baris (saat ini memakai paginasi offset dengan batas aman 500–2000 baris).
