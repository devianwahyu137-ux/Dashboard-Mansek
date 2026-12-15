# USER_GUIDE_ADMIN.md — Panduan Administrator (Admin)

**Aplikasi:** AREA 3 — Performance & Rewards Hub  
**Peran:** `ADMIN`

---

## 1. Dasbor Operasional (`/admin`)

- Menampilkan campaign aktif, total peserta eligible, tingkat partisipasi, pengajuan tertunda/disetujui/ditolak, total poin terverifikasi dari `point_ledger`, serta grafik perbandingan performa regional & kategori.
- Setiap metrik mencantumkan definisi sumber data dan denominator secara eksplisit.

---

## 2. Manajemen Campaign, Kategori & Aturan Poin (`/admin/campaigns`)

- **Buat & Edit Draft Campaign:** Atur judul, slug, cakupan region, status eligibilitas (`open_all`, `region`, `enrolled`), tanggal mulai/berakhir, batas pengajuan, dan batas review dalam waktu **WIB**. Pengeditan penuh hanya diperbolehkan saat berstatus `draft`.
- **Siklus Hidup Campaign:** Jalankan transisi berurutan `draft` -> `active` -> `paused`/`closed` -> `finalized` -> `archived`. Proses finalisasi memanggil `finalize_campaign` untuk membekukan snapshot klasemen Master, Regional, dan Kategori.
- **Kategori & Aktivitas + Aturan:** Tambah kategori baru atau konfigurasi aktivitas di bawah campaign lengkap dengan aturan bertipe aman (`fixed`, `per_quantity`, `threshold`, `milestone`, `bonus`, `penalty`, `correction`), batas maksimum klaim, dan flag penanda aturan demo (`is_placeholder_demo`). Tidak ada eksekusi formula bebas demi keamanan.

---

## 3. Manajemen Peserta & Peran (`/admin/participants`)

- Cari peserta dan perbarui region, tim, serta status akun (`active`, `inactive`, `suspended`) — penonaktifan akun langsung memblokir akses di aplikasi maupun RLS tanpa menghapus riwayat poin.
- Kelola penugasan multi-peran (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT`) lengkap dengan cakupan region/tim untuk Reviewer.
- Daftarkan peserta ke campaign tertentu dengan mode eligibilitas `enrolled`.

---

## 4. Manajemen Reward (`/admin/rewards`)

- Buat definisi reward pengakuan (`rank_based`, `milestone`, `quota`) untuk campaign tertentu.
- Tetapkan penerima reward (database mencegah pemberian ganda `(reward_id, campaign_id, user_id)` untuk penghargaan yang sama) dan perbarui status distribusi (`awarded`, `delivered`, `revoked`) dengan catatan administratif.

---

## 5. Penyesuaian Ledger, Audit & Laporan (`/admin/audit`, `/admin/reports`)

- **Point Ledger Imutabel:** Tidak ada penghapusan atau pengeditan baris ledger lama. Koreksi poin dilakukan dengan menambahkan entri `admin_adjustment` atau kompensasi `reversal` yang mereferensikan entri asal melalui alasan wajib.
- **Audit Log:** Seluruh perubahan campaign, peran, review, penyesuaian ledger, dan reward tercatat permanen pada `/admin/audit`.
- **Laporan & Ekspor (`/admin/reports`):** Filter berdasarkan campaign, region, kategori, status, dan rentang tanggal, lalu unduh laporan CSV aman terhadap formula injection.
