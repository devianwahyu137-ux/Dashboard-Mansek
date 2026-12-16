# USER_GUIDE_REVIEWER.md — Panduan Pengguna Peninjau (`REVIEWER`)

**Ruang Kerja:** **Control Center** (`/reviewer` -> `/reviewer/queue`)  
**Cakupan Data:** Reviewer hanya dapat melihat dan memproses klaim dari **wilayah / tim yang ditugaskan** kepadanya.

---

## 1. Membuka Antrean Review (`/reviewer/queue`)

- Bila akun Anda memiliki lebih dari satu peran (misalnya `EMPLOYEE` sekaligus `REVIEWER`), gunakan pengalih **Mode Tampilan** (`Participant Hub` / `Control Center`) pada sidebar atau menu atas untuk berpindah ruang kerja dengan aman.
- Gunakan tab cepat **`Menunggu Verifikasi`**, **`Perlu Revisi`**, dan **`Selesai`**, serta filter pencarian peserta, kompetisi, wilayah terotorisasi, atau kategori.

---

## 2. Memutuskan Pengajuan (Split-View Desktop / Detail Mobile)

1. Klik item klaim pada **Daftar Antrean** (kiri pada desktop) untuk menampilkan panel detail di sebelah kanan tanpa reload halaman penuh.
2. Periksa informasi penting:
   - Identitas peserta, wilayah/tim, tanggal pencapaian (`WIB`), dan waktu kirim.
   - Rincian aktivitas, kuantitas/metrik, keterangan peserta, referensi bukti teks internal, dan **Hitungan Sistem Saat Setuju** sesuai versi aturan aktif.
3. Pilih salah satu keputusan di bagian **Keputusan Verifikasi**:
   - **Setujui:** Mengesahkan pengajuan dan mengkreditkan poin terverifikasi secara otomatis sebanyak satu kali ke ledger peserta.
   - **Minta Revisi:** Mengembalikan klaim ke peserta untuk perbaikan (wajib mengisi **Catatan Keputusan Peninjau** minimal 3 karakter).
   - **Tolak:** Menolak pengajuan tanpa menambah poin (wajib mengisi **Catatan Keputusan Peninjau**).
4. Setelah konfirmasi, notifikasi toast **Keputusan Tersimpan** muncul, daftar antrean menyegarkan otomatis, dan Anda dapat langsung meninjau item berikutnya.

---

## 3. Aturan Integritas & Anti-Konflik

- **Anti-Self-Approval:** Sistem memblokir Anda menyetujui, meminta revisi, atau menolak pengajuan milik Anda sendiri (`Konflik Kepentingan Diblokir`). Klaim pribadi Anda harus ditinjau oleh Reviewer/Admin lain yang berwenang.
- **Status Peserta & Kompetisi:** Pengajuan dari akun berstatus nonaktif atau di luar kelayakan kompetisi ditolak oleh pengaman server & database.
