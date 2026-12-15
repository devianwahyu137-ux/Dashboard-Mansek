# MENTOR_BRIEF.md — Ringkasan Eksekutif untuk Mentor

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Tagline:** _One Team. One Challenge. One Achievement._  
**Status Rilis Saat Ini:** **READY FOR MENTOR DEMONSTRATION** (Lingkungan Demo Data Sintetis)

---

## 1. Masalah yang Dijawab & Tujuan Aplikasi

Aplikasi ini menyatukan pengelolaan program gamifikasi dan apresiasi kinerja karyawan Area 3 (**Jabar Juara**, **Jateng DIY**, **Kalimantan**) yang sebelumnya tersebar pada pelaporan manual ke dalam satu hub mandiri yang transparan, terukur, dan teraudit.

## 2. Kapabilitas Utama

- **Participant Hub (Peserta):** Beranda progres pribadi, katalog kompetisi aktif, form pengajuan pencapaian adaptif sesuai kategori (`Trading Saham`, `General Event`, `Rating Racing`), riwayat status + alur revisi, **Master Leaderboard** & klasemen kategori/wilayah, serta pemantauan progres reward.
- **Control Center (Supervisor / Admin / Manajemen):** Pusat Persetujuan (_Master-Detail Split View_), konfigurasi kompetisi dengan template demo & versi aturan poin, pengelolaan peserta & peran terotorisasi, pengelolaan reward berbasis syarat poin/peringkat final, jejak audit & pembatalan kompensasi poin, serta laporan kinerja + ekspor CSV aman (khusus Manajemen bersifat baca-saja).

## 3. Alur Inti Pengguna

1. **Alur Peserta:** Login -> Lihat kompetisi aktif & progres di **Beranda** -> Pilih kategori / **Ajukan Pencapaian** -> Status _Menunggu Verifikasi_ (poin resmi belum bertambah) -> Perbaiki jika _Perlu Revisi_ -> Terima poin resmi setelah disetujui -> Pantau **Klasemen** & **Reward**.
2. **Alur Supervisor:** Login -> Buka **Review Pengajuan** -> Periksa klaim, bukti referensi, dan hitungan poin sistem berdampingan -> Pilih **Setujui**, **Minta Revisi**, atau **Tolak** -> Poin resmi, notifikasi peserta, dan audit tercatat atomik dalam satu transaksi.

## 4. Nilai Bisnis & Status Demonstrasi

- Menghilangkan perhitungan manual rawan selisih melalui pencatatan poin berbasis buku besar terkunci (_immutable_), pemisahan tegas status pasar/kompetisi dari status verifikasi klaim, serta isolasi data antar-wilayah.
- Seluruh data peserta, angka poin, aturan `Trading Saham`, `General Event`, `Rating Racing`, serta penghargaan pada aplikasi saat ini berstatus **Data Demonstrasi Sintetis (`Demo Sintetis`)** — bukan kebijakan resmi Mandiri Sekuritas.

## 5. Poin yang Membutuhkan Konfirmasi Mentor

1. Formula poin resmi, satuan metrik, dan batas klaim per kategori (`OQ-01`).
2. Hierarki persetujuan satu tingkat (`REVIEWER`) vs bertingkat (`OQ-02`) dan cakupan tim vs wilayah (`OQ-03`).
3. Kebijakan unggah bukti transaksi & penyamaran data nasabah sebelum penyimpanan berkas dibuka (`OQ-04`).
4. Aturan seri klasemen, perlakuan peserta 0 poin, serta basis skor wilayah (`OQ-05`, `Q-09`).
5. Bentuk penghargaan resmi, dampak pembatalan poin terhadap reward/riwayat, serta kebijakan SSO/MFA produksi (`OQ-06`–`OQ-08`, `Q-10`–`Q-12`).
