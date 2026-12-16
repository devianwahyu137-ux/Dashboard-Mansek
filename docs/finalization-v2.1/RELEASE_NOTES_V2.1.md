# RELEASE_NOTES_V2.1.md — Catatan Rilis V2.1 Stable Mentor Demonstration (Lokal)

**Versi Target:** `V2.1` (di atas fondasi `0.2.0-demo` / Refinement V2)  
**Tanggal Rilis Lokal:** 2026-12-16 (Asia/Jakarta)  
**Status Gerbang Rilis:** **READY FOR LOCAL MENTOR DEMONSTRATION** _(Rilis Cloud ditahan hingga checklist keamanan pemilik selesai)_

---

## Ringkasan Perubahan Utama di V2.1 (Sprint 01–03)

### 1. Keamanan & Integritas Database (`202612160001` & `202612160002`)

- Menutup celah `UPDATE` langsung Reviewer non-admin pada tabel `submissions` lewat RLS (`submissions_update_scoped`); seluruh keputusan verifikasi wajib melewati fungsi teratomisasi `process_submission_review()`.
- Menutup celah penukaran `role_id` oleh Admin untuk melepas status ADMIN sendiri atau menghapus ADMIN aktif terakhir (`enforce_user_role_safety()`).
- Menolak pembatalan klaim (`withdrawn`) pada kompetisi yang sudah `closed`/`finalized`/`archived` serta menegakkan batas tanggal kejadian WIB (`[starts_at, min(ends_at, todayWIB)]`) di UI, server action, dan trigger database.
- Mewajibkan hadiah berbasis peringkat (`rank_based`) berasal dari kompetisi berstatus `finalized`, memperketat trigger imutabilitas `campaigns`, `activities`, `point_rules`, dan `leaderboard_snapshots`.
- Menambahkan header HTTP keamanan lengkap termasuk `Content-Security-Policy` di `next.config.ts`, sanitasi pesan error database di server, allowlist host di `/auth/logout`, dan perbaikan regex referensi bukti serta validasi `requires_attachment`/`notes_required` di server action.

### 2. Pengalaman Visual & Interaktif (_Corporate Performance Arena_)

- Penyegaran visual Light Mode default & Dark Mode penuh dengan keluarga `7` ilustrasi vektor statis ringan (`public/illustrations/`) dan komponen ilustrasi interaktif yang mendukung kontrol gerak tiga lapis (`prefers-reduced-motion`, sakelar Profile, dan Pause otomatis/manual pada Hero).
- Peningkatan shell navigasi responsif (`max-w-[1600px]`, drawer tablet `< lg`, pop-over notifikasi, menu akun, indikator `StatusBadge` aktif).
- Penyederhanaan Beranda Employee, klasemen podium dengan penanda `(Seri)`, workbench master-detail Reviewer dengan toast keputusan yang andal (`useActionState`), drawer peserta Admin dengan konfirmasi pencabutan peran, serta Management **Executive Intelligence Hub** dengan **Regional Executive Scorecards**.

### 3. Stabilisasi & Kualitas Operasional

- Menghapus kueri duplikat pada detail kompetisi dan ringkasan eksekutif Management, mengganti lookup array reward ke `Map`, dan menyertakan direktori `public/` dalam image `Dockerfile` `standalone`.
- Memverifikasi alur lengkap E2E **Skenario A–H** terhadap PostgreSQL 17 lokal dan mereset database demonstrasi kembali ke kondisi seed bersih.
