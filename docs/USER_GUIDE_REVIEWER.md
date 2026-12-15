# USER_GUIDE_REVIEWER.md — Panduan Peninjau (Reviewer)

**Aplikasi:** AREA 3 — Performance & Rewards Hub  
**Peran:** `REVIEWER` (Supervisor Regional / Tim)

---

## 1. Ruang Kerja Reviewer (`/reviewer`)

- Menampilkan ringkasan beban review pada region atau tim yang menjadi wewenang Anda (misalnya `Jabar Juara`, `Jateng DIY`, atau `Kalimantan`).
- Anda tidak dapat melihat atau memproses pengajuan di luar cakupan region/tim yang ditugaskan.

---

## 2. Mengelola Antrean Review (`/reviewer/queue`)

- Gunakan filter **Region** dan **Kategori** untuk menyaring klaim menunggu review (`submitted`, `under_review`) maupun riwayat keputusan.
- Pada perangkat mobile dan tablet sempit, tabel otomatis berubah menjadi kartu ringkas yang nyaman disentuh tanpa scroll samping.

---

## 3. Memeriksa & Memutuskan Klaim (`/reviewer/queue/[id]`)

1. Periksa detail klaim karyawan, kategori, kuantitas, deskripsi, referensi bukti, estimasi poin, serta kalkulasi aturan resmi sistem.
2. Pilih salah satu keputusan dengan menyertakan **alasan keputusan minimal 3 karakter**:
   - **Setujui (`approved`):** Mengunci klaim dan secara atomik mencatat tepat satu transaksi poin terverifikasi ke `point_ledger` serta mengirim notifikasi ke karyawan.
   - **Minta Revisi (`revision_requested`):** Mengembalikan klaim kepada karyawan agar dapat diperbaiki dan diajukan ulang; belum ada poin yang diberikan.
   - **Tolak (`rejected`):** Menutup klaim tanpa pemberian poin.
3. Konfirmasikan keputusan melalui dialog konfirmasi sebelum diproses server.

---

## 4. Aturan Integritas Wajib

- **Anti Konflik Kepentingan:** Sistem (baik server maupun database) memblokir Anda menyetujui, menolak, atau meninjau pengajuan milik diri sendiri.
- **Anti Persetujuan Ganda:** Klik ganda atau pemanggilan bersamaan dicegah melalui penguncian baris transaksi PostgreSQL dan `idempotency_key`.
- Poin resmi dihitung berdasarkan versi aturan (`rule_version_id`) yang tercatat pada klaim; perubahan aturan di masa depan tidak mengubah poin pengajuan yang sudah disetujui.
