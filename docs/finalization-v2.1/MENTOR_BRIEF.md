# MENTOR_BRIEF.md — Ringkasan Eksekutif untuk Mentor & Stakeholder Area 3

**Aplikasi:** AREA 3 — Performance & Rewards Hub  
**Slogan:** _One Team. One Challenge. One Achievement._  
**Status Saat Ini:** Prototipe Demonstrasi Stabil (`V2.1`) dengan **Data & Aturan Sintetis** — siap didemonstrasikan secara **lokal**.

---

## 1. Masalah yang Diselesaikan & Nilai Bisnis

**AREA 3 — Performance & Rewards Hub** menyediakan portal kinerja dan penghargaan terpadu untuk wilayah Area 3 (**Jabar Juara**, **Jateng DIY**, **Kalimantan**) yang terpisah dari dashboard operasional utama:

- **Peserta (`EMPLOYEE`):** Melihat kompetisi aktif, mengajukan pencapaian dengan estimasi poin transparan (zona waktu **WIB**), memantau status verifikasi/revisi, dan memeriksa klasemen serta syarat reward.
- **Peninjau (`REVIEWER`):** Meninjau klaim sesuai cakupan wilayah/tim, memeriksa bukti referensi, serta menyetujui, meminta revisi, atau menolak — dengan blokir otomatis agar peninjau tidak dapat menyetujui klaim miliknya sendiri.
- **Administrator (`ADMIN`):** Mengelola siklus kompetisi (`draft` -> `active` -> `closed` -> `finalized`), kategori dan aturan poin berbasis konfigurasi tanpa perlu mengubah kode sumber, kepesertaan, dan distribusi reward.
- **Manajemen (`MANAGEMENT`):** Mengakses ringkasan kinerja lintas wilayah (`Executive Intelligence Hub`), membandingkan kategori, dan mengekspor laporan CSV secara baca-saja (_read-only_).

---

## 2. Prinsip Desain & Tata Kelola yang Dijaga

1. **Integritas Poin Bersumber Ledger:** Poin resmi tidak pernah diubah langsung; setiap persetujuan menulis baris transaksi tunggal yang tercatat di jejak audit dan hanya dapat dibalik melalui kompensasi pembatalan (`reversal`).
2. **Keamanan Bertingkat:** Akses undangan/admin-only (tanpa pendaftaran publik), validasi server Next.js + isolasi data wilayah **PostgreSQL RLS**, dan pemisahan ketat untuk kunci rahasia server.
3. **Konfigurabilitas Kategori:** Tiga kategori awal (**Trading Saham**, **General Event**, **Rating Racing**) dan **Master Leaderboard** (peringkat agregat lintas kategori) disiapkan fleksibel menghadapi kebijakan resmi Area 3 yang akan datang.

---

## 3. Catatan Cakupan Demonstrasi

Seluruh akun `@area3-demo.invalid`, kompetisi `Year-End Championship 2026`, angka poin, dan program reward pada rilis V2.1 ini bersifat **demonstrasi sintetis** dan tidak mewakili kebijakan resmi maupun data riil Mandiri Sekuritas. Konfirmasi aturan resmi perusahaan diharapkan melalui [MENTOR_FEEDBACK_TEMPLATE.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/MENTOR_FEEDBACK_TEMPLATE.md).
