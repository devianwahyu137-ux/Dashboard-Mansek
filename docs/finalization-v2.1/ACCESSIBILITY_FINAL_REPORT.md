# ACCESSIBILITY_FINAL_REPORT.md — Audit Aksesibilitas & Interaksi Keyboard (V2.1 Sprint 03)

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Acuan:** WCAG 2.2 AA-oriented engineering checks  
**Catatan Kejujuran:** Pengujian otomatis `axe-core` (`@axe-core/playwright`), audit skor Lighthouse Accessibility, dan uji dengar pembaca layar (VoiceOver / NVDA) **belum dijalankan** karena perangkat bantu tersebut tidak terpasang / tidak dieksekusi di sesi ini. Seluruh klaim di bawah berdasarkan verifikasi DOM Chromium terotomasi & inspeksi kode aktual.

---

## 1. Hasil Verifikasi Teknis yang Dijalankan di Sprint 03

| Pemeriksaan                                       | Hasil Terukur      | Detail Bukti                                                                                                                                         |
| :------------------------------------------------ | :----------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Struktur Semantik (`<main>` & tunggal `<h1>`)** | **76/76 Lulus**    | Setiap rute di matriks 19 viewport memiliki tepat satu `<h1>`, landmark `<main>`, serta `0` tombol tanpa label (`emptyButtons: 0`).                  |
| **Focus Trap Dialog Preview Kompetisi (`Admin`)** | **Lulus (`true`)** | Diuji langsung saat Skenario F: pembukaan dialog preview kompetisi di `/admin/campaigns` mengunci fokus di dalam modal (`dialogFocusTrapped`).       |
| **Sakelar Kurangi Gerak (`Profile`)**             | **Lulus (`true`)** | Toggle `button[role="switch"][aria-label="Kurangi gerak dekoratif"]` mengubah `document.documentElement.dataset.reducedMotion` menjadi `"true"`.     |
| **Zoom `125%` & `200%`**                          | **Lulus**          | Tidak ditemukan horizontal overflow atau tombol terpotong pada perbesaran `125%` dan `200%` di `/employee`.                                          |
| **Pembatas Input Kalender & Feedback Review**     | **Lulus**          | Input tanggal dibatasi `min`/`max` WIB (`todayWIB`), tombol nonaktif menjelaskan alasan (`points <= 0`), fokus diarahkan saat catatan review kosong. |

---

## 2. Praktik Aksesibilitas Terpasang di Kode

- **Non-Color-Only Status:** Badge status (`Disetujui`, `Menunggu Verifikasi`, `Perlu Revisi`, `Ditolak`, `Memenuhi Syarat`) selalu memadukan ikon Lucide dengan teks label eksplisit.
- **Kontras Light & Dark Mode:** Token latar `#F3F6FA` / `#FFFFFF` dengan teks `#14283E` & `#586A82` serta mode gelap `#0B1422` / `#142237` dengan `#F1F5F9` & `#A8B9CB` divalidasi kontrasnya secara visual pada 30 tangkapan layar final.
- **Target Sentuh (`>= 44px`):** Tombol utama (`min-h-11 sm:min-h-10`), tombol menu seluler, navigasi bawah, serta item sidebar dirancang ramah sentuh di resolusi `320px`–`430px`.
- **Alternatif Data Grafik:** `ComparisonBarChart` menyertakan atribut `role="img"` beserta ringkasan nilai teks persis di bawah kanvas Recharts.

---

## 3. Celah Verifikasi untuk Tahap Pra-Produksi

1. Jalankan pemindaian `@axe-core/playwright` terintegrasi CI pada seluruh rute Participant Hub & Control Center.
2. Lakukan uji navigasi pembaca layar penuh menggunakan macOS VoiceOver / NVDA sebelum rilis korporat.
