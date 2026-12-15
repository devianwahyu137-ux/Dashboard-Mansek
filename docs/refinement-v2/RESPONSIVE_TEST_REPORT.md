# RESPONSIVE_TEST_REPORT.md — Hasil Uji Responsif Lintas Perangkat (Sprint 05)

**Tanggal Uji:** 2026-12-15 (WIB)  
**Mesin Browser Diuji:** Headless **Chromium** (`68` pengecekan viewport + `2` pengecekan zoom) & **WebKit 27.2** (`9` pengecekan viewport).  
**Disclaimer Perangkat Fisik:** Seluruh pengujian dijalankan menggunakan emulasi viewport browser pada macOS; **tidak** ada klaim pengujian pada perangkat fisik iPhone/iPad/Android.

---

## 1. Matriks 16 Viewport Chromium (`0` Overflow Horizontal)

| Kelas Perangkat   | Dimensi Diuji                                                                        | Rute Diuji                                                                                 | Overflow (`scrollWidth > innerWidth`) |
| :---------------- | :----------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :-----------------------------------: |
| **Mobile**        | `320x568`, `360x800`, `390x844`, `430x932`                                           | Employee (`/employee`, `/leaderboard`, `/submissions/new`) + Admin/Reviewer (`320`, `390`) |              **0 / 20**               |
| **Tablet / iPad** | `768x1024`, `820x1180`, `834x1194`, `1024x1366`, `1024x768`, `1194x834`, `1366x1024` | Employee + Admin/Reviewer (`768x1024`, `1024x768`)                                         |              **0 / 29**               |
| **Desktop**       | `1280x720`, `1366x768`, `1440x900`, `1920x1080`, `2560x1440`                         | Employee + Admin/Reviewer (`1440x900`)                                                     |              **0 / 19**               |
| **Browser Zoom**  | `125%`, `200%` pada `1440x900`                                                       | `/employee`                                                                                |               **0 / 2**               |

> **Temuan yang Diperbaiki Selama Pengujian:** Uji matriks Sprint 05 mendeteksi overflow `11px` (`331 > 320`) pada `320x568` di `/admin/reports` akibat `<table className="sr-only">` di `ComparisonBarChart`. Dibungkus dengan `<div className="sr-only">` dan diverifikasi ulang menjadi `0` overflow di seluruh 68 pengecekan Chromium.

---

## 2. Pengujian Cross-Browser WebKit (`9` Pengecekan — `0` Overflow, `0` Error)

| Viewport WebKit      | Rute Diuji                                                        | Hasil Overflow & Error |
| :------------------- | :---------------------------------------------------------------- | :--------------------: |
| `1440x900` (Desktop) | `/employee`, `/employee/leaderboard`, `/employee/submissions/new` |   **0 overflow / 0**   |
| `768x1024` (iPad)    | `/employee`, `/employee/leaderboard`, `/employee/submissions/new` |   **0 overflow / 0**   |
| `390x844` (Mobile)   | `/employee`, `/employee/leaderboard`, `/employee/submissions/new` |   **0 overflow / 0**   |

---

## 3. Verifikasi Perilaku Layout & Aksesibilitas

- **Navigasi Adaptif:** Sidebar `232px` pada desktop, rail ikon `68px` pada iPad Portrait (`768–1023px`), drawer geser + bottom navigation `5` slot pada mobile (`< 768px`) dengan tombol hamburger `44x44px` (`h-11 w-11`).
- **Konsistensi Tema:** Mode Terang & Mode Gelap diverifikasi pada tangkapan layar final desktop dan mobile.
- **Semantik:** Atribut `scope="col"` pada tabel, `role="img"` pada pembungkus grafik, `aria-current="page"` pada breadcrumb/filter aktif, serta `aria-describedby` / `aria-invalid` pada form ulasan Reviewer.
