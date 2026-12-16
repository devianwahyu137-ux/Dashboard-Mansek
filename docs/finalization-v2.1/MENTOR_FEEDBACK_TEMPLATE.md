# MENTOR_FEEDBACK_TEMPLATE.md — Lembar Evaluasi & Konfirmasi Kebijakan Resmi

**Nama Peninjau / Mentor:** `[Isi Nama]`  
**Tanggal Review:** `[YYYY-MM-DD]`  
**Versi Aplikasi yang Diuji:** `AREA 3 — Performance & Rewards Hub (V2.1 — Lokal)`

---

## Bagian A — Penilaian Pengalaman Pengguna & Visual

| Aspek Penilaian                                                   | Skor (1–5) | Catatan / Masukan Spesifik |
| :---------------------------------------------------------------- | :--------: | :------------------------- |
| 1. Kejelasan alur **Ajukan Pencapaian** untuk karyawan non-teknis |   `[ ]`    |                            |
| 2. Efisiensi kerja Reviewer pada **Pusat Persetujuan**            |   `[ ]`    |                            |
| 3. Kemudahan Admin mengatur kompetisi & aturan tanpa kode/SQL     |   `[ ]`    |                            |
| 4. Kelengkapan ringkasan wilayah & ekspor untuk **Management**    |   `[ ]`    |                            |
| 5. Tampilan visual Light/Dark & responsivitas mobile/tablet       |   `[ ]`    |                            |

---

## Bagian B — Konfirmasi Kebijakan Resmi (Menggantikan Aturan Demo `OQ-01`–`Q-12`)

Mohon berikan arahan resmi terkait poin kebijakan bisnis berikut sebelum tahap implementasi produksi:

1. **Formula Poin & Batas Klaim:**
   - Bagaimana formula poin resmi untuk `Trading Saham`, `General Event`, dan `Rating Racing` (apakah berbasis kuantitas, tier rating, atau input manual terverifikasi)?
   - Berapa batas frekuensi klaim harian/mingguan/periode kompetisi?
2. **Hierarki Persetujuan & Cakupan Reviewer:**
   - Apakah persetujuan cukup 1 tahap oleh Reviewer wilayah, atau memerlukan eskalasi Admin untuk klaim di atas ambang tertentu?
   - Bolehkah Reviewer meninjau lintas wilayah apabila supervisor wilayah asal berhalangan?
3. **Bukti Lampiran (`OQ-04`):**
   - Apakah bukti cukup berupa teks referensi/nomor tiket internal, atau diwajibkan unggah file (PDF/gambar) dengan retensi & pemindaian keamanan khusus?
   - Data apa yang **dilarang** dicantumkan dalam kolom bukti (mis. nomor rekening efek nasabah, SID, dokumen rahasia)?
4. **Klasemen & Penghargaan (`Master Leaderboard` & `Rewards`):**
   - Bagaimana aturan tie-break resmi saat dua peserta memiliki poin sama?
   - Apakah pengakuan reward selalu menunggu status kompetisi **Selesai/Final** (`finalized`), atau ada milestone yang diberikan langsung saat kompetisi berjalan?
5. **Infrastruktur & Integrasi Login (`OQ-08`):**
   - Lingkungan hosting internal/cloud apa yang disetujui untuk tahap produksi, dan apakah login memerlukan SSO korporat / MFA tambahan?

---

## Bagian C — Keputusan Tindak Lanjut Mentor

- [ ] Lanjut sinkronisasi aturan resmi & persiapan lingkungan cloud/staging
- [ ] Lanjut dengan penyesuaian alur / tampilan tertentu (tuliskan di Bagian A)
- [ ] Tahan sambil menunggu konfirmasi kebijakan internal divisi Area 3
