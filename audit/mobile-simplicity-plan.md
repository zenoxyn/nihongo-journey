# Plan Perbaikan: Sederhanakan Pengalaman Mobile & Pengguna Baru (Tanpa Menghapus Fitur)

Tanggal: 14 Desember 2026
Status: **Plan lengkap. Belum ada perubahan kode pada dokumen ini. Implementasi dikerjakan per fase setelah plan disetujui.**
Sumber keluhan: pengguna awam yang pertama kali membuka aplikasi di HP langsung merasa kewalahan karena tulisan/informasi terlalu banyak sekaligus.
Prinsip utama: **konten dan fitur tidak dihapus — informasi dipindah ke lapis kedua dan ditampilkan bertahap sesuai kebutuhan pengguna.**

---

## Daftar isi

1. [Ringkasan keputusan](#1-ringkasan-keputusan)
2. [Bukti audit kondisi sekarang](#2-bukti-audit-kondisi-sekarang)
3. [Definisi mode pengguna (terkunci)](#3-definisi-mode-pengguna-terkunci)
4. [Target desain per permukaan](#4-target-desain-per-permukaan)
5. [Perubahan file per file](#5-perubahan-file-per-file)
6. [Pembagian workstream & urutan eksekusi](#6-pembagian-workstream--urutan-eksekusi)
7. [Bahasa/microcopy & hitungan dinamis](#7-bahasamicrocopy--hitungan-dinamis)
8. [Strategi pengujian](#8-strategi-pengujian)
9. [Kriteria selesai per fase](#9-kriteria-selesai-per-fase)
10. [Risiko & mitigasi](#10-risiko--mitigasi)
11. [Di luar lingkup](#11-di-luar-lingkup)
12. [Keputusan yang masih perlu persetujuan pemilik](#12-keputusan-yang-masih-perlu-persetujuan-pemilik)

---

## 1. Ringkasan keputusan

### 1.1 Diagnosis

Masalahnya **bukan** jumlah konten. Koleksi 128 lesson, 923 soal, kamus, SRS, dan latihan adalah aset aplikasi. Masalahnya adalah **hierarki informasi di layar pertama**:

- Dashboard menumpuk 8 kelompok informasi sekaligus, termasuk metrik yang masih nol untuk pengguna baru.
- Navigasi utama berisi 10 item datar, lalu di mobile hanya 4 yang pertama (+ tombol "Lainnya") yang tampil di bottom bar — urutannya kebetulan, bukan disengaja.
- Halaman lesson menampilkan banyak tombol aksi yang bersaing di header, lalu mengulang aksi serupa di bagian bawah halaman.
- Istilah teknis (SRS, XP, streak, ambang, kode modul/lesson, "terdaftar") muncul sebelum pengguna paham konteksnya.
- Mobile sudah dibuat lebih kecil (`text-[11px]`, `line-clamp`, grid 2 kolom), tetapi semua seksi tetap dirender bertumpuk vertikal. Memperkecil font saja tidak menyelesaikan beban kognitif.

### 1.2 Keputusan desain yang terkunci

| # | Keputusan | Alasan |
|---|-----------|--------|
| K1 | Satu layar = satu pertanyaan: *"Aku sekarang harus klik apa?"* | Pengguna baru tidak boleh memilih di antara banyak aksi sebelum mulai. |
| K2 | Dashboard tampil beda antara **pengguna baru** dan **pengguna yang sudah mulai belajar**, berdasarkan data aktivitas yang sudah ada (tanpa storage/schema baru). | Statistik nol dan peringatan backup tidak relevan sebelum ada aktivitas. |
| K3 | Informasi detail **dipindah, bukan dihapus**: grafik statistik & cakupan target ke halaman Progres; backup tetap di Pengaturan + banner kompak untuk pengguna aktif. | Tidak ada fitur hilang; alur tetap bisa ditemukan lewat tautan yang jelas. |
| K4 | Bottom nav mobile ditetapkan eksplisit: **Beranda, Jalur, Review, Kamus, Lainnya** — tidak lagi mengambil irisan array secara kebetulan. | Kamus adalah referensi yang langsung dimengerti pemula; Buku Salah pindah ke grup Latihan di drawer. |
| K5 | Semua route lama tetap ada dan semua menu lama tetap bisa dijangkau dari sidebar/drawer yang dikelompokkan. | Tidak ada regresi navigasi. Kana (sebelumnya hanya lewat "Akses Cepat" dashboard) mendapat tempat tetap di grup Belajar. |
| K6 | Halaman lesson punya **satu CTA primer sticky** yang label & tujuannya berubah mengikuti status lesson. | Menghilangkan tombol bersaing (Selesai dibaca / Kerjakan Evaluasi / Lesson Berikutnya tampil bersamaan). |
| K7 | Materi terkait & sumber di lesson menjadi seksi collapsible (default tertutup, heading tetap terlihat). | Fokus membaca materi utama; referensi dibuka bila perlu. Heading yang tetap terlihat menjaga ekspektasi tes scroll/latihan menulis. |
| K8 | Kode teknis (`MOD-003`, `LES-...`, `Level L1`) disembunyikan dari daftar mobile; pencarian berbasis kode tetap berfungsi. | Kode hanya berguna untuk pencarian/debug, bukan untuk navigasi pemula. |
| K9 | Istilah teknis diganti bahasa sehari-hari pada konteks pemula; istilah lama boleh tetap muncul di halaman detail/progres dengan penjelasan singkat. | Mengurangi kebingungan tanpa menghilangkan konsep SRS/XP/streak bagi pengguna yang sudah paham. |
| K10 | Angka total lesson selalu dinamis (`lessons.length` / `global.totalLessons`), bukan hardcode 118. | Data aktual 128 lesson (`audit/build-expectations.json:5`); angka yang salah mengikis kepercayaan. |
| K11 | Tidak ada perubahan data konten JSON, tidak ada migrasi storage, tidak ada dependensi baru. | Risiko rendah; rollback cukup revert per commit UI. |

### 1.3 Target hasil (bisa diukur)

1. **Tes 5 detik (manual):** pengguna baru membuka `/` di HP 390×844, lalu dalam ≤5 detik bisa menjawab “klik tombol apa sekarang?” tanpa diarahkan.
2. **CTA terlihat tanpa scroll:** tombol utama dashboard pengguna baru sepenuhnya berada di dalam viewport pada `scrollY === 0` pada 390×844 dan 360×740; juga pada desktop 1280×720.
3. **Alur lesson tunggal:** dari lesson mana pun, CTA sticky mobile selalu terlihat tanpa scroll dan berlabel sesuai status (Selesai dibaca → Kerjakan evaluasi → Lanjut ke lesson berikutnya).
4. **Tidak ada overflow horizontal** di route yang sama dengan suite `e2e/device-smoke.spec.ts`.
5. **Semua spec lama hijau** setelah penyesuaian ekspektasi yang memang berubah (dirinci di §8.4).

---

## 2. Bukti audit kondisi sekarang

### 2.1 Dashboard menumpuk semua hal sekaligus

Urutan render di `src/pages/DashboardPage.tsx`:

| # | Seksi | Referensi | Relevansi untuk pengguna baru | Keputusan plan |
|---|-------|-----------|-------------------------------|---------------|
| 1 | Hero rekomendasi + progress bar kurikulum | `DashboardPage.tsx:175-246` | Tinggi — ini aksi utama | **Pertahankan, sederhanakan copy.** Sembunyikan detail “X dikuasai” dari baris progres pemula. |
| 2 | Banner peringatan backup | `DashboardPage.tsx:248-271` (`data-testid="backup-reminder"`) | Tidak relevan — belum pernah export pasti memicu banner peringatan | **Sembunyikan untuk mode baru.** Untuk pengguna aktif tampil kompak bila stale (§4.2). |
| 3 | 4 kartu statistik (Review due, Streak, XP, Dikuasai) | `DashboardPage.tsx:273-333` | Rendah — semua nol | **Sembunyikan untuk mode baru.** Untuk aktif: satu strip metrik satu baris, bukan 4 kartu. Detail tetap di `/progress`. |
| 4 | Card Target N5 (countdown, cakupan kosakata/kanji/grammar, menulis dari ingatan, rekomendasi kartu baru) | `DashboardPage.tsx:335-408` | Campuran — countdown relevan bila tanggal disetel; cakupan 0% tidak relevan | **Mode baru:** hanya satu baris countdown bila tanggal target ada. Cakupan pindah ke Progres (Fase 3). |
| 5 | Grafik Statistik Belajar 7/28 hari | `DashboardPage.tsx:410-498` (`data-testid="study-stats-card"`) | Tidak relevan — batang nol | **Mode baru: sembunyikan.** Fase 3: pindah ke `/progress` (komponen diekstrak, testid dipertahankan). |
| 6 | Rekomendasi 3 lesson + kolom Akses Cepat | `DashboardPage.tsx:500-574` | Rekomendasi relevan; Akses Cepat duplikat navigasi | **Pertahankan rekomendasi.** Hapus kolom Akses Cepat di semua mode (navigasi sudah mencakupnya; Kana dipindah ke menu, lihat K5). |
| 7 | Grid 6 modul (kartu + deskripsi + progress bar) | `DashboardPage.tsx:576-617` | Sedang — berguna sebagai peta, terlalu besar sebagai kartu | **Ubah jadi daftar baris kompak** (judul 1 baris mobile, progress bar tipis). |
| 8 | Aktivitas Terbaru | `DashboardPage.tsx:619-653` | Sudah kondisional (`recent.length > 0`) | **Pertahankan apa adanya.** Ini contoh pola yang benar. |

Catatan pendukung:

- Data pendukung seksi 4–5 dihitung di `DashboardPage.tsx:84-125` (kartu terdaftar, cakupan grammar, deret harian, status backup). Setelah seksi disembunyikan untuk mode baru, hitungan ini boleh tetap jalan (murah, data lokal), tetapi pengembang Fase 1 sebaiknya membungkus render saja — jangan refaktor hitungan di fase yang sama.
- Hero sudah memakai `getRecommendedLessons(progressList, 3)` (`src/services/PathRecommender.ts:16-37`): mengembalikan lesson belum selesai yang prasyaratnya terpenuhi, terurut `pathPosition`. Untuk profil kosong hasilnya lesson pertama — persis yang dibutuhkan mode baru.
- Judul/label hero berbeda per tema (`DashboardPage.tsx:152-166`: “Lanjutkan/Quest Berikutnya/Tujuan Berikutnya”). Plan ini **mempertahankan varian tema**; yang diubah hanya kepadatan informasi di bawahnya.

### 2.2 Navigasi datar & bottom nav kebetulan

Di `src/components/AppLayout.tsx`:

- `primaryNav` berisi **10 item** datar (`AppLayout.tsx:132-192`): Beranda, Jalur Belajar, Review, Buku Salah, Kamus, Latihan, Simulasi, Progres, Konjugasi, Latihan Dengar. Ditambah 2 item sekunder (`AppLayout.tsx:194-205`): Kosakata Pribadi, Pengaturan.
- Sidebar desktop me-render ke-10 item sebagai satu daftar tanpa kelompok (`AppLayout.tsx:253-291`).
- Drawer mobile me-render gabungan 12 item sebagai satu daftar datar (`AppLayout.tsx:478-507`), baru di bawahnya pemilih tema (`AppLayout.tsx:509-552`).
- Bottom nav mobile memakai `primaryNav.slice(0, 4)` (`AppLayout.tsx:569`) → yang tampil: **Beranda, Jalur, Review, Buku Salah**. Kamus tersembunyi di balik “Lainnya”, padahal Buku Salah justru belum relevan bagi pemula (belum ada kesalahan). Urutan ini efek samping urutan array, bukan keputusan desain.
- Header mobile memuat 3 aksi sejajar brand: toggle mode gelap, pintasan tema (ikon palet), dan hamburger (`AppLayout.tsx:411-442`). Pintasan palet duplikat dengan Pengaturan dan pemilih tema di drawer.
- Badge jumlah review jatuh tempo sudah ada di item Review (`badge: true`, dirender di sidebar/drawer/bottom nav) — perilaku ini dipertahankan.

Route yang **tidak** ada di navigasi global mana pun saat ini:

- `/kana` — hanya dijangkau lewat “Akses Cepat” dashboard (`DashboardPage.tsx:169`) dan tautan dari lesson. Bila Akses Cepat dihapus (§2.1 #6) tanpa menambah menu, Kana menjadi tidak terjangkau dari navigasi utama. Karena itu K5 mewajibkan Kana masuk grup Belajar.
- `/writing` — hanya lewat tautan latih menulis kontekstual (lesson/kana/kanji). Plan ini **tidak** menambahkannya ke nav global; perilaku deep-link tidak diubah.

### 2.3 Halaman lesson: banyak aksi bersaing

Di `src/pages/LessonPage.tsx`:

- Breadcrumb 2–3 segmen (`LessonPage.tsx:142-170`; segmen unit sudah disembunyikan di mobile).
- Header kartu berisi: baris kode `contentKey · #pathPosition · levelCode`, judul, deskripsi, pill status (`LessonPage.tsx:173-187`); banner prasyarat berisi **ID mentah** (`LessonPage.tsx:189-205`); checklist status + hingga 3 tombol sekaligus — “Selesai Membaca Materi”, “Kerjakan Evaluasi”, “Lesson Berikutnya” (`LessonPage.tsx:207-282`).
- Seluruh blok materi dirender terbuka berurutan (`LessonPage.tsx:286` → `src/components/LessonBlocksRenderer.tsx:66-85`).
- Seksi Materi Terkait & Review + tombol “Tambahkan Semua ke Review SRS” (`LessonPage.tsx:288-378`).
- Seksi Aktivitas Latihan (Flashcards / Latihan Interaktif / Evaluasi) (`LessonPage.tsx:380-432`) — isinya sebagian duplikat dengan aksi header.
- Banner “Lesson Selesai! Lanjut ke …” (`LessonPage.tsx:434-474`) — duplikat dengan tombol “Lesson Berikutnya” di header.
- Footer sumber (`LessonPage.tsx:476-492`).

Jenis blok materi (`LessonBlockType`, `src/types/content.ts:33-42`) dan renderer-nya (`LessonBlocksRenderer.tsx:174-337`) menunjukkan materi inti (`main_material`, `explanation`, `examples`) memang harus tetap terbuka. Karena itu plan ini **tidak** menutup blok materi inti secara default (§4.4).

Testid yang harus dipertahankan pindahannya secara sadar (bukan hilang diam-diam):

- `complete-content-btn` (`LessonPage.tsx:248`)
- `header-next-lesson-btn` (`LessonPage.tsx:274`)
- `lesson-next-btn` (`LessonPage.tsx:458`)

### 2.4 Daftar di Jalur & Modul menampilkan kode teknis

- `PathPage.tsx:126-140`: baris lesson menampilkan `#pathPosition · contentKey · judul modul · levelCode`. Judul modul sudah `hidden sm:inline`, tetapi kode & level tetap tampil di mobile.
- `ModulePage.tsx:51-53, 103-110, 123-125`: pengulangan pola yang sama di header modul, header unit, dan baris lesson.
- Pencarian di `PathPage.tsx:42-47` memang mencari `contentKey` — perilaku mencari dengan kode **dipertahankan**; yang disembunyikan hanya tampilannya di mobile.

### 2.5 Angka total lesson tidak konsisten (118 vs 128)

Data aktual: **128 lesson** (`audit/build-expectations.json:5`, `getGlobalSummary` memakai `lessons.length` di `src/services/ProgressService.ts:163-175`).

Hardcode 118 yang terlihat pengguna:

- `src/theme/themes.ts:61` — `curriculumTitle: 'Jalur Belajar N5 (118 Lesson)'`
- `src/pages/DashboardPage.tsx:158` — “…seluruh 118 lesson N5 telah diselesaikan!”
- `src/pages/DashboardPage.tsx:515` — “Semua 118 {lesson} →”
- `src/pages/LessonPage.tsx:451` — “Seluruh 118 {lesson} telah Anda selesaikan.”

### 2.6 Halaman Progres sudah punya sebagian yang mau dipindah

`src/pages/ProgressPage.tsx` sudah menampilkan 4 kartu statistik (`ProgressPage.tsx:53-97`) dan progres per modul (`ProgressPage.tsx:99-127`), menduplikasi seksi dashboard §2.1 #3 dan #7. Grafik deret harian (§2.1 #5) dan cakupan target (§2.1 #4) belum ada di sana — itulah yang dipindahkan pada Fase 3. Halaman ini juga tempat alami menjelaskan istilah (XP, streak, ambang) karena pengguna sudah beraktivitas.

---

## 3. Definisi mode pengguna (terkunci)

### 3.1 Sinyal yang dipakai (semua sudah ada)

Dashboard sudah membaca sinyal-sinyal ini setiap render:

- `progressList = services.progress.getAllProgress()` — `DashboardPage.tsx:47`
- `global` dari `getGlobalSummary(...)` — `DashboardPage.tsx:49` (berisi `totalLessons`, `completedLessons`, `masteredLessons`, `inProgressLessons`)
- `totalXp = services.xp.getTotalXp()` — `DashboardPage.tsx:53`
- `dueCounts` dari `services.review.getDueCounts(...)` — `DashboardPage.tsx:52`
- `storage.getAttempts()` dan `storage.getReviewLogs()` sudah dipakai untuk streak — `DashboardPage.tsx:55-64`

Tidak ada sinyal baru, storage baru, atau skema baru yang dibuat oleh plan ini.

### 3.2 Helper murni yang ditambahkan

Tambah file kecil `src/services/LearnerModeService.ts` berisi fungsi murni (mudah di-unit-test, mengikuti pola `PathRecommender.ts`/`StreakCalculator.ts`):

```ts
export interface LearnerActivitySignals {
  progressCount: number;   // progressList.length
  totalXp: number;         // services.xp.getTotalXp()
  attemptCount: number;    // storage.getAttempts().length
  reviewDueCount: number;  // dueCounts.dueNow
}

export function isBrandNewLearner(signals: LearnerActivitySignals): boolean {
  return (
    signals.progressCount === 0 &&
    signals.totalXp === 0 &&
    signals.attemptCount === 0 &&
    signals.reviewDueCount === 0
  );
}
```

Ekspor lewat barrel `src/services/index.ts` mengikuti pola ekspor yang sudah ada. Unit test baru `src/services/__tests__/LearnerMode.test.ts` mencakup tabel kasus di §8.2.

### 3.3 Semantik mode (kasus tepi yang disengaja)

| Kondisi | Mode | Alasan |
|---------|------|--------|
| Semua sinyal nol | **Baru** | Belum ada aktivitas apa pun yang perlu ditampilkan/dijaga. |
| Pernah membuka 1 lesson (record progres dibuat `openLesson`, `LessonPage.tsx:45-54`) tetapi belum menyelesaikan apa pun | **Aktif (kompak)** | Layout aktif tetap kompak; `getRecommendedLessons` akan menunjuk lesson yang belum selesai itu, jadi hero tetap mengarahkan dengan benar. |
| Punya XP dari seed/import tetapi belum menyelesaikan lesson | **Aktif** | Test `e2e/stats.spec.ts` men-seed XP event; kartu statistik & banner backup harus tetap muncul untuknya pada Fase 1. |
| Import backup berisi progres tetapi XP nol | **Aktif** | `progressCount > 0` sudah cukup. |
| Tanggal target ujian terisi di Pengaturan, profil masih baru | **Baru + chip target** | Pengguna secara eksplisit menyetel target; satu baris countdown tetap ditampilkan di hero (§4.1), isi kartu Target tidak. |
| Kartu review jatuh tempo > 0 (hampir mustahil pada profil kosong) | **Aktif** | `reviewDueCount` termasuk sinyal pengaman. |

Mode **bukan** disimpan di storage. Mode diturunkan saat render, sehingga import/reset data otomatis berpindah mode tanpa migrasi.

---

## 4. Target desain per permukaan

Breakpoint acuan: mobile `< lg` (bottom nav & header mobile aktif), desktop `lg+` (sidebar). Ukuran uji: 360×740, 390×844, 1280×720.

### 4.1 Dashboard — mode baru

Struktur render (mobile):

```text
┌ Hero (satu kartu) ─────────────────────────────┐
│ [eyebrow tema]                                 │
│ Mulai dari nol:                                │
│ Pelajaran 1 — {judul lesson rekomendasi}       │
│ {deskripsi, maks. 2 baris di mobile}           │
│ [chip kecil bila tanggal target disetel:       │
│  “Ujian JLPT: 87 hari lagi”]                   │
│ [ tombol primer full-width: “Mulai belajar” ]  │
│ ─────────────────────────────────────────────  │
│ Progres kurikulum N5        0/128 pelajaran    │
│ [ progress bar ]                               │
└────────────────────────────────────────────────┘

┌ Rekomendasi berikutnya (maks. 3 baris) ────────┐
│ #1 {judul}                              [ pill ]│
│ #2 {judul}                              [ pill ]│
│ #5 {judul}                              [ pill ]│
│ Semua jalur belajar →                          │
└────────────────────────────────────────────────┘

6 tahap dari nol ke N5
{daftar 6 modul: satu baris per modul + progress bar tipis}
```

Aturan rinci:

1. Tombol primer hero selalu ter-render selama `primaryLesson` ada; label mengikuti tema seperti sekarang (`DashboardPage.tsx:160-166`) tetapi dipersingkat bila perlu agar muat satu baris di 360px (mis. “Mulai belajar” untuk tema default bila label lama terlalu panjang — keputusan final di implementasi, wajib satu baris).
2. Baris progres di hero: teks kiri label tema yang ada (`DashboardPage.tsx:228-232`), kanan hanya `{completed}/{total} ({percent}%)`. Frasa “· {mastered} dikuasai” (`DashboardPage.tsx:235-236`) **hanya** untuk mode aktif.
3. Kartu statistik 4 (§2.1 #3), banner backup (§2.1 #2), card Target lengkap (§2.1 #4), grafik (§2.1 #5), kolom Akses Cepat (§2.1 #6): **tidak dirender** untuk mode baru.
4. Chip target: hanya bila `targetCountdownText` ada (`DashboardPage.tsx:68-82`); satu baris teks kecil di dalam hero, bukan kartu terpisah. Tautan “Detail progres →” ke `/progress` menyertai chip bila Fase 3 sudah jalan; sebelum itu chip berdiri sendiri.
5. Rekomendasi: tampilkan maksimal 3 dari `recommended` yang sudah ada (`DashboardPage.tsx:51`), baris kompak berisi nomor urut + judul + pill status. Baris kode `contentKey · Level` (`DashboardPage.tsx:531-533`) disembunyikan di mobile (`hidden sm:block`), tetap di desktop. Tautan “Semua {total} lesson →” memakai `global.totalLessons`.
6. Modul: satu daftar baris (bukan grid kartu) di semua breakpoint untuk mode baru: kode modul kecil, judul, `{selesai}/{total}` kanan, progress bar tipis di bawah judul. Deskripsi modul tidak ditampilkan di mode baru (tetap ada di halaman modul). Desktop boleh tetap 3 kolom **hanya** bila implementer membuktikan daftar baris melanggar keterbacaan desktop — default plan: daftar baris di semua ukuran agar konsisten.
7. Aktivitas Terbaru: tetap tidak ter-render karena `recent` kosong (perilaku lama dipertahankan).

Desktop mode baru: layout dua kolom (hero lebar penuh di atas, rekomendasi + modul di bawah) boleh dipakai, dengan isi dan urutan yang sama. Yang wajib identik antar-breakpoint: tidak ada kartu statistik/grafik/banner backup/card Target/Akses Cepat.

### 4.2 Dashboard — pengguna aktif

Struktur render (mobile), urut prioritas:

```text
┌ Hero kompak ───────────────────────────────────┐
│ {judul rekomendasi} {deskripsi 2 baris}        │
│ [ tombol primer: Lanjutkan … ]                 │
│ Progres N5  12/128 (9%)              [ bar ]   │
│ 3 hari streak · 240 XP · 87 hari menuju JLPT   │  ← strip metrik 1 baris (hanya nilai > 0;
└────────────────────────────────────────────────┘    chip target hanya bila tanggal disetel)

┌ (hanya bila dueNow > 0) ───────────────────────┐
│ 12 kartu pengulangan jatuh tempo  [ Review → ] │
└────────────────────────────────────────────────┘

┌ (hanya bila backup stale DAN ada data) ────────┐
│ Backup terakhir … (1 baris + tautan Pengaturan)│  ← testid backup-reminder dipertahankan
└────────────────────────────────────────────────┘

Rekomendasi berikutnya: 3 baris kompak (sama seperti mode baru)
6 modul: daftar baris kompak
Aktivitas terbaru (bila ada)
Tautan teks: “Lihat detail progres & statistik →” (/progress)
```

Aturan rinci:

1. Strip metrik menggantikan 4 kartu statistik di **semua breakpoint** untuk mode aktif (keputusan D2, §12). Urutan isi: streak (bila `currentStreak > 0`), XP total, countdown target (bila ada). Semua dipisah `·`, satu baris, wrap diizinkan di 360px.
2. Kartu review jatuh tempo hanya bila `dueCounts.dueNow > 0`; label memakai bahasa awam: “{n} kartu pengulangan jatuh tempo”. Badge angka tetap ada di navigasi.
3. Banner backup: syarat tampil = `backupStale && (completedLessons > 0 || totalXp > 0 || attemptCount > 0)`. Untuk data seed XP pada `e2e/stats.spec.ts` syarat ini terpenuhi. Teks diperpendek menjadi satu baris + tautan “Export dari Pengaturan”. Boleh ditutup untuk sesi ini dengan `useState` lokal (tidak disimpan) — bukan syarat plan.
4. Card Target lengkap & grafik **tidak** dirender di dashboard mulai Fase 3 (pindah ke Progres). Pada Fase 1 keduanya masih boleh tampil untuk mode aktif di posisi lama; Fase 3 memindahkannya. Selama masa transisi, jangan render keduanya di dua tempat sekaligus setelah Fase 3 selesai.
5. Kolom Akses Cepat dihapus di semua mode mulai Fase 1 (array `quickLinks` `DashboardPage.tsx:168-173` dan seksinya `DashboardPage.tsx:547-573` dihapus; ikon yang tak lagi terpakai dibersihkan dari import).

### 4.3 Navigasi global (`AppLayout.tsx`)

#### 4.3.1 Bottom nav mobile (K4)

Ganti `primaryNav.slice(0, 4)` (`AppLayout.tsx:569`) dengan array eksplisit baru, misalnya `mobilePrimaryNav`, berisi tepat 4 item + tombol “Lainnya” yang sudah ada:

| Posisi | Tujuan | Label tampilan | Label aksesibel/`aria-label` |
|--------|--------|----------------|------------------------------|
| 1 | `/` | Beranda | label tema `navDashboard` (`shortLabel: 'Beranda'` sudah ada) |
| 2 | `/path` | Jalur | `shortLabel: 'Jalur'` sudah ada |
| 3 | `/review` | Review | `shortLabel: 'Review'` sudah ada; badge `dueNowCount` dipertahankan persis seperti sekarang (`AppLayout.tsx:584-588`) |
| 4 | `/dictionary` | Kamus | `shortLabel: 'Kamus'` (baru) |

Ikon per tema dipertahankan dengan pemetaan yang sama seperti item sumbernya di `primaryNav` (tema travel/RPG memakai ikon khusus). Tombol “Lainnya” tidak berubah.

#### 4.3.2 Grup di sidebar & drawer (K5)

Susun ulang item yang sudah ada — **tidak ada route yang dihapus** — menjadi grup berjudul. Setiap item tetap dialihkan persis seperti sekarang (`to`, ikon tema, badge review).

| Grup | Item (route) | Catatan |
|------|--------------|---------|
| **Belajar** | Beranda (`/`), Jalur Belajar (`/path`), Kamus & Referensi (`/dictionary`), Hiragana & Katakana (`/kana`) **baru di nav**, Kosakata Pribadi (`/personal-vocabulary`) | Kana wajib masuk (pengganti Akses Cepat). Kosakata Pribadi pindah dari “sekunder” ke grup ini agar semua referensi berkumpul. |
| **Latihan** | Review SRS (`/review`, badge), Latihan (`/practice`), Buku Salah (`/mistakes`), Konjugasi (`/conjugation`), Latihan Dengar (`/dictation`) | Buku Salah keluar dari bottom nav, tetap 1 klik dari drawer. |
| **Ujian & Progres** | Simulasi N5 (`/simulator`), Progres (`/progress`) | — |
| (bawah, tanpa judul grup) | Pengaturan & Data (`/settings`), pemilih tema & toggle terang/gelap | Perilaku pemilih tema saat ini dipertahankan. |

Implementasi:

- Pertahankan satu definisi item per route; bangun dari definisi itu daftar per grup untuk sidebar dan drawer (hindari dua daftar manual yang bisa berbeda).
- Judul grup dirender sebagai teks kecil muted di atas daftar grupnya; bukan elemen fokus. Di sidebar, tiap grup dibungkus `<nav aria-label="...">` atau satu `<nav aria-label="Navigasi utama">` dengan heading grup — pilih yang menjaga tes lama (“link Jalur Belajar di `aside`”, `e2e/scroll.spec.ts:65`) tetap hijau.
- Fokus drawer: mekanisme trap/Escape/return-focus yang ada (`AppLayout.tsx:74-113`) tidak diubah; query fokusnya (`a[href], button...`) tetap mencakup semua item grup.
- Urutan Tab: mengikuti urutan grup di atas.

#### 4.3.3 Header mobile

Keputusan default plan (D1, §12): **hapus ikon pintasan palet** dari header mobile (`AppLayout.tsx:424-430`). Alasan: duplikat dengan Pengaturan dan pemilih tema di drawer; header mobile cukup berisi brand + toggle terang/gelap + hamburger. Bila pemilik menolak, alternatifnya label `aria-label` yang ada tetap dipertahankan dan tidak ada perubahan lain.

### 4.4 Halaman lesson

#### 4.4.1 Header yang lebih ringan (mobile)

- Breadcrumb mobile: hanya tautan kembali “← Jalur Belajar” (segmen modul/unit hanya `sm:` ke atas, seperti pola yang sudah dipakai untuk unit di `LessonPage.tsx:166-168`).
- Baris kode `contentKey · #pathPosition · levelCode` (`LessonPage.tsx:176-178`): `hidden sm:block`.
- Deskripsi: `line-clamp-2 sm:line-clamp-none` (pola sudah dipakai di hero dashboard).
- Pill status tetap tampil (satu-satunya indikator status yang dipertahankan di header).
- Banner prasyarat: tetap satu baris, tetapi tampilkan **judul** lesson prasyarat (lewat `getLessonById` yang sudah diimpor `LessonPage.tsx:23`), bukan ID mentah; format: “Sebaiknya selesaikan dulu: {judul1}, {judul2}”. Tautan tetap ke lesson prasyarat.
- Checklist “Materi dibaca / Evaluasi dikirim” (`LessonPage.tsx:208-242`): tetap sebagai teks status kecil (termasuk persen evaluasi terbaik bila ada), **tanpa tombol** di dalamnya. Seluruh tombol aksi header lama dipindah ke CTA sticky (§4.4.2).

#### 4.4.2 CTA primer sticky (K6) — tabel status terkunci

Render satu bar di `LessonPage` segera **setelah header** di DOM (agar urutan Tab wajar), dengan kelas sticky yang mengikuti preseden halaman attempt (`sticky bottom-16 lg:bottom-4 z-30`, lihat `audit/attempt-compact-plan.md` §3): di mobile bar melayang tepat di atas bottom nav global; konten halaman diberi ruang bawah ekstra saat bar tampil (`pb-*` pada wrapper halaman) agar footer sumber tidak tertutup. Toast global mobile berada di `bottom-20` (`AppLayout.tsx:608`) — tumpang tindih sesaat dengan bar dapat diterima (preseden yang sama dengan attempt), tetapi posisi bar wajib diverifikasi via bounding-box pada §8.3.

Isi bar ditentukan dari field progres yang sudah dibaca halaman ini (`contentCompletedAt`, `evaluationSubmittedAt`, `bestEvaluationPercent`, `completedAt` via `isCompleted`, `hasEvaluation`, `evaluation`, `nextLesson`):

| Kondisi | Label tombol | Aksi | `data-testid` |
|---------|--------------|------|---------------|
| Belum menandai materi selesai (`!progress?.contentCompletedAt`) | “Selesai dibaca” + sublabel kecil “Tandai materi selesai” | `onClick={handleCompleteContent}` (handler tidak diubah) | `complete-content-btn` (dipindah dari header lama) |
| Materi selesai, ada evaluasi, belum pernah mengirim (`contentCompletedAt && hasEvaluation && !evaluationSubmittedAt && evaluation`) | “Kerjakan evaluasi” + sublabel “{n} soal · lulus ≥ {ambang}%” | Link ke `/lessons/{id}/evaluation` | `lesson-primary-cta` (baru) |
| Materi selesai, evaluasi sudah dikirim tetapi belum lulus (`... && evaluationSubmittedAt && !isCompleted`) | “Coba lagi evaluasi” + sublabel “Terbaik {x}%” (bila `bestEvaluationPercent` ada) | Link yang sama | `lesson-primary-cta` |
| Lesson selesai & ada lesson berikutnya (`isCompleted && nextLesson`) | “Lanjut: {judul lesson berikutnya}” (dipotong 1 baris) | Link ke lesson berikutnya | `lesson-next-btn` (dipindah dari banner lama) |
| Lesson selesai & tidak ada berikutnya | “Buka Simulasi N5” | Link `/simulator` | `lesson-next-btn` |
| Tidak ada evaluasi (`!hasEvaluation`) & materi selesai & belum `isCompleted` | “Lanjut: {judul berikutnya}” bila ada; bila tidak ada, tampilkan teks status non-aksi “Pelajaran selesai” | Link / teks | `lesson-next-btn` bila berupa tautan |

Aturan tambahan:

- Banner bawah “Lesson Selesai!” lama (`LessonPage.tsx:434-474`) **dihapus** (fungsinya diambil alih CTA sticky). Jangan sampai ada dua elemen dengan `data-testid="lesson-next-btn"` dalam satu render.
- Seksi Aktivitas Latihan (`LessonPage.tsx:380-432`) dipertahankan sebagai aksi sekunder di bawah materi (Flashcards, Latihan Interaktif, dan tautan evaluasi bila relevan), karena ketiganya adalah jalur latihan setelah membaca — tetapi tidak lagi menjadi satu-satunya jalan ke evaluasi.
- Handler `handleCompleteContent` dan `handleEnrollAllReview` tidak diubah logikanya; hanya teks toast yang disesuaikan bahasanya (§7).
- Secara aksesibilitas: bar adalah `<div>` berisi link/button biasa (focusable wajar); tidak ada `aria-label` ganda yang membingungkan.

#### 4.4.3 Seksi collapsible: Materi Terkait & Sumber (K7)

Pola: heading seksi selalu dirender; tombol toggle (“Lihat materi terkait” / “Sembunyikan”) dengan `aria-expanded` + `aria-controls`; isi dirender hanya saat terbuka. Default **tertutup di semua breakpoint** (konsisten; menghindari hook `matchMedia`).

- Materi Terkait: heading tetap persis “Materi Terkait & Kartu {review}” agar locator tes berbasis heading tetap menemukan seksinya. Tambahkan hitungan kecil pada tombol: “{n} item”. Konten (grid kartu, tautan “Latihan menulis” dengan parameter `trace=1&from=`, tombol “Tambahkan semua ke Pengulangan”) tidak berubah isinya.
- Sumber Acuan: pola sama; default tertutup; heading “Sumber Acuan Materi:” tetap tampil.
- Dampak scroll restoration: header seksi tetap ada di posisi yang sama, sehingga pemulihan posisi ke seksi Materi Terkait (diuji `e2e/scroll.spec.ts`) tetap bermakna; tes diperbarui untuk membuka toggle sebelum mengklik tautan (§8.4).

#### 4.4.4 Blok materi tidak ditutup mendadak

Default plan: **isi blok materi tetap terbuka semua** pada Fase 2. Alasan: blok inti (`main_material`, `explanation`, `examples`) adalah pelajaran itu sendiri; menutupnya berisiko menyembunyikan tombol “Simpan kalimat” dan audio contoh yang diuji (`e2e/save-sentence.spec.ts`, `e2e/audio.spec.ts`).

Opsi lanjutan Fase 3 (hanya bila Fase 2 dinilai cukup dan manual QA mendukung): jadikan **hanya** blok `common_mistakes` dan `practice_set_links` collapsible di `LessonBlocksRenderer.tsx`, dengan komponen pembungkus per-blok yang state-nya di-key per `{lessonId}:{blockType}:{index}` agar tidak terbawa antar-lesson. Ini bukan syarat selesai Fase 2.

### 4.5 Daftar Jalur Belajar & halaman Modul (Fase 3, ringan)

- Baris lesson (`PathPage.tsx:126-140`, `ModulePage.tsx:123-125`): tampilkan `#pathPosition`, judul, status, dan skor (bila ada). Sembunyikan `contentKey` dan `levelCode` di `<sm` (`hidden sm:inline`); di desktop boleh tetap tampil.
- Header modul/unit (`ModulePage.tsx:51-53`, `103-110`): kode modul/unit `hidden sm:inline`.
- Pencarian tetap mencocokkan `contentKey` (`PathPage.tsx:45`) — perilaku tidak berubah; placeholder pencarian tidak perlu diubah.
- Filter yang ada (modul/status/cari) tidak diubah.

### 4.6 Halaman Progres (Fase 3 — tujuan pindahan)

Tambahkan ke `src/pages/ProgressPage.tsx`:

1. **Komponen grafik statistik** hasil ekstraksi dari dashboard (§5, WS5): judul “Statistik Belajar”, toggle 7/28 hari, `data-testid` yang sama (`study-stats-card`, `study-stats-range-*`, `study-stats-bar`).
2. **Seksi cakupan Target N5**: hitung mundur ujian (bila tanggal disetel) + baris cakupan kosakata/kanji/grammar + “Menulis tanpa melihat contoh: kana … · kanji …”, memakai perhitungan yang sama dengan dashboard lama (`DashboardPage.tsx:84-150`) dan util `buildDailySeries`/`summarizeDailySeries` yang sama (`src/services/StudyStatsService.ts`).
3. Penjelasan satu baris untuk istilah di halaman ini (XP, streak, ambang) sebagai subjudul kecil — halaman ini memang tempat pengguna memeriksa diri, jadi penjelasan di sini tepat.

Setelah Fase 3, dashboard mode aktif tidak lagi me-render grafik maupun card Target lengkap (§4.2 aturan 4).

### 4.7 Pengaturan (perubahan copy saja)

- Teks bantu tanggal target (`SettingsPage.tsx:422` menyebut “kartu Target N5 di beranda”) diubah menjadi “ringkasan target di beranda & detail cakupan di Progres”.
- Tidak ada perubahan perilaku export/import/reset/tema/zona waktu/ambang.

---

## 5. Perubahan file per file

| File | Fase | Perubahan |
|------|------|-----------|
| `audit/mobile-simplicity-plan.md` | 0 | Dokumen ini. |
| `src/services/LearnerModeService.ts` | 1 | **Baru.** `LearnerActivitySignals` + `isBrandNewLearner` (§3.2). |
| `src/services/index.ts` | 1 | Ekspor `LearnerModeService` mengikuti pola barrel yang ada. |
| `src/services/__tests__/LearnerMode.test.ts` | 1 | **Baru.** Unit test tabel kasus §3.3. |
| `src/pages/DashboardPage.tsx` | 1 | Hitung `modeBaru` dari sinyal yang sudah dibaca; kondisionalkan seksi sesuai §4.1/§4.2; hapus `quickLinks` + seksinya; modul jadi daftar baris kompak; chip/strip metrik; hitungan dinamis §7; bersihkan import ikon yang tak terpakai. |
| `src/components/AppLayout.tsx` | 2 | `mobilePrimaryNav` eksplisit; grup nav sidebar+drawer §4.3.2 (definisi item tunggal dipakai bersama); Kana masuk grup Belajar; hapus ikon palet header mobile (D1). Mekanisme fokus drawer & ScrollRestoration tidak diubah. |
| `src/pages/LessonPage.tsx` | 2 | Header ringan §4.4.1; CTA sticky §4.4.2 (testid dipindah, banner bawah lama dihapus); collapsible Materi Terkait & Sumber §4.4.3; judul prasyarat §4.4.1; hitungan dinamis §7; teks toast §7. Handler bisnis tidak diubah. |
| `src/theme/themes.ts` | 2 | `curriculumTitle` tanpa angka hardcode (§7). Label tema lain tidak diubah. |
| `src/pages/PathPage.tsx` | 3 | Judul/subjudul memakai total dinamis; baris lesson tanpa kode di mobile (§4.5). |
| `src/pages/ModulePage.tsx` | 3 | Kode modul/unit/lesson disembunyikan di mobile (§4.5). |
| `src/pages/ProgressPage.tsx` | 3 | Terima komponen statistik (§4.6.1) + seksi cakupan Target (§4.6.2) + subbantuan istilah (§4.6.3). |
| `src/components/StudyStatsCard.tsx` | 3 | **Baru.** Ekstraksi seksi grafik dari `DashboardPage.tsx:410-498` (termasuk state rentang 7/28 dan testid). Dipakai hanya oleh `/progress` setelah Fase 3. |
| `src/pages/DashboardPage.tsx` | 3 | Hapus render grafik & card Target lengkap untuk semua mode; sisakan chip/strip §4.2. Hapus state/hitungan yang hanya dipakai kedua seksi itu bila sudah tidak ada pemakai lain. |
| `src/pages/SettingsPage.tsx` | 3 | Copy bantu tanggal target (§4.7) saja. |
| `e2e/mobile-simplicity.spec.ts` | 1–2 | **Baru.** Spec perilaku baru (§8.3), bertambah per fase. |
| `e2e/stats.spec.ts` | 3 | Assertions grafik pindah ke `/progress`; assertion banner backup tetap di `/`. |
| `e2e/target.spec.ts` | 1, lalu 3 | Fase 1: profil baru + tanggal target → chip countdown terlihat (bukan kartu lengkap). Fase 3: cakupan terlihat di `/progress` dengan copy baru. |
| `e2e/scroll.spec.ts` | 2 | Buka toggle Materi Terkait sebelum klik “Latihan menulis”; assertion heading & pemulihan scroll tetap. |
| `e2e/lesson-trace-nav.spec.ts` | 2 | Sama seperti di atas untuk kedua kasus (kana & kanji). |
| `e2e/a11y.spec.ts` | 2 | Tambah assertion grup drawer/menu dan `aria-expanded` toggle seksi lesson (boleh di spec baru). |
| `e2e/device-smoke.spec.ts` | 2 | Route `/` sudah tercakup; tambah pemeriksaan label bottom nav bila belum ada di spec baru. |

File yang **sengaja tidak diubah**: seluruh `src/data/**` (konten & hash), `src/content/**`, service bisnis selain helper baru, `src/App.tsx` (tidak ada route baru/berubah), `index.html`, `vercel.json`, konfigurasi PWA.

---

## 6. Pembagian workstream & urutan eksekusi

Fase disusun agar setiap fase bisa berhenti/rollback sendiri dan selalu menyisakan aplikasi yang hijau.

### Fase 0 — Baseline (tanpa kode)

1. Build & jalankan preview (`npm run build`, `npm run preview -- --port 4173 --host 127.0.0.1` — pola yang sama dengan `playwright.config.ts:18-21`).
2. Tangkap screenshot sebelum perubahan pada viewport 360×740, 390×844, 1280×720 untuk route: `/`, `/path`, `/lessons/LES-WS-002`, `/progress` (tema default, mode terang). Simpan hanya untuk dibandingkan saat QA (lampiran PR/catatan sesi; tidak wajib di-commit).
3. Catat manual: apakah CTA hero dashboard terlihat tanpa scroll pada tiap viewport; berapa seksi yang harus di-scroll melewati CTA rekomendasi.
4. Lakukan “tes 5 detik” pada diri sendiri/teman: buka `/` di HP, tanya “klik apa sekarang?” — catat jawaban mentah sebagai baseline kualitatif.

### Fase 1 — Dashboard mode baru/aktif + hitungan dinamis (WS1)

Pemilik: `src/pages/DashboardPage.tsx`, `src/services/LearnerModeService.ts`, `src/services/index.ts`, unit test baru, penyesuaian `e2e/target.spec.ts` bagian Fase 1.

Langkah:

1. Tambah `LearnerModeService` + unit test (§8.2). Jalankan `npm test` hijau sebelum menyentuh UI.
2. Di `DashboardPage`, turunkan `modeBaru = isBrandNewLearner({ progressCount: progressList.length, totalXp, attemptCount: storage.getAttempts().length, reviewDueCount: dueCounts.dueNow })`.
3. Bungkus render kondisional sesuai tabel §4.1/§4.2. Jangan menghapus perhitungan lama di fase ini kecuali yang menjadi tak terpakai total (mis. `quickLinks`).
4. Hapus seksi Akses Cepat + array `quickLinks`; bersihkan import ikon (`Compass`, `Download` untuk quick link, dst.) hanya bila benar-benar tak terpakai — periksa satu per satu dengan `npm run lint`.
5. Ubah grid modul menjadi daftar baris kompak (tetap satu DOM yang responsif; jangan render dua versi mobile/desktop).
6. Terapkan hitungan dinamis di dashboard (§7) dan chip target mode baru.
7. Tulis `e2e/mobile-simplicity.spec.ts` kasus dashboard (§8.3 no. 1–4).
8. Gate Fase 1: §9.

### Fase 2 — Navigasi + lesson (WS2 & WS3, dapat berjalan paralel)

WS2 — `src/components/AppLayout.tsx` (+ sentuhan `src/theme/themes.ts` untuk judul kurikulum):

1. Definisikan item nav satu kali, lalu bentuk `mobilePrimaryNav` dan grup sidebar/drawer darinya (§4.3.1–§4.3.2). Tambahkan item Kana (`/kana`) dengan ikon yang berbeda dari Kamus (Kamus memakai `BookOpen`; untuk Kana pilih ikon huruf/bahasa dari `lucide-react`, mis. `Languages`, dan pastikan import-nya terkompilasi).
2. Render grup di sidebar & drawer dengan heading grup; pertahankan badge review, `NavLink end` untuk Beranda, dan perilaku drawer (focus trap/Escape).
3. Hapus ikon palet header mobile (D1).
4. UBAH `curriculumTitle` di `themes.ts:61` menjadi tanpa angka.
5. Gate: `e2e/a11y.spec.ts`, `e2e/scroll.spec.ts` kasus sidebar, `e2e/device-smoke.spec.ts`.

WS3 — `src/pages/LessonPage.tsx`:

1. Ringankan header (§4.4.1) termasuk judul prasyarat.
2. Tambah CTA sticky (§4.4.2) dengan tabel status; hapus tombol-tombol header lama dan banner bawah lama; pindahkan testid sesuai tabel. **Verifikasi tidak ada testid duplikat** dengan pencarian teks di file hasil.
3. Jadikan Materi Terkait & Sumber collapsible (§4.4.3) dengan tombol `aria-expanded`/`aria-controls`.
4. Hitungan dinamis penutup lesson (§7) + teks toast bahasa awam (§7).
5. Gate: spec lesson baru (§8.3 no. 5–6), `e2e/scroll.spec.ts`, `e2e/lesson-trace-nav.spec.ts`, `e2e/save-sentence.spec.ts`, `e2e/audio.spec.ts` tetap hijau.

### Fase 3 — Pindahan Progres + poles (WS4 & WS5)

WS4 — Ekstraksi statistik (`src/components/StudyStatsCard.tsx` baru, `ProgressPage.tsx`, `DashboardPage.tsx`):

1. Pindahkan seksi grafik persis apa adanya (testid & perilaku toggle 7/28) ke komponen baru; render di `/progress`.
2. Pindahkan perhitungan cakupan Target (§4.6.2) ke seksi baru di `/progress` dengan copy §7.
3. Hapus render grafik & card Target lengkap dari dashboard untuk semua mode; dashboard aktif menyisakan chip/strip (§4.2). Hapus state/hitungan yang tak terpakai; `npm run lint` harus bersih.
4. Perbarui `e2e/stats.spec.ts` & `e2e/target.spec.ts` sesuai tabel §8.4.

WS5 — Poles daftar & copy (dapat paralel dengan WS4 setelah Fase 2):

1. `PathPage.tsx`: subjudul memakai `lessons.length`; baris tanpa kode di mobile (§4.5).
2. `ModulePage.tsx`: kode disembunyikan di mobile (§4.5).
3. `SettingsPage.tsx`: copy tanggal target (§4.7).
4. (Opsional, hanya bila manual QA mendukung) collapsible `common_mistakes`/`practice_set_links` (§4.4.4) — dengan test tambahan bahwa tombol simpan/audio contoh tetap terjangkau.

### Aturan commit (disarankan)

Satu commit per workstream, pesan mengikuti pola repo (`feat(dashboard): …`, `feat(layout): …`, `feat(lesson): …`, `refactor(progress): …`, `test(e2e): …`). Jangan mencampur Fase 1–3 dalam satu commit besar.

---

## 7. Bahasa/microcopy & hitungan dinamis

### 7.1 Penggantian istilah (konteks pemula saja)

Istilah lama **tidak** diganti global di semua halaman pada fase ini. Penggantian hanya pada permukaan yang dilihat pemula, supaya tes berbasis teks di halaman lain tidak runtuh tanpa alasan.

| Istilah sekarang | Dipakai di | Pengganti | Tetap boleh muncul di |
|------------------|-----------|-----------|------------------------|
| “Review SRS” (judul kartu dashboard) | Dashboard stat card | “Pengulangan hari ini” (kontekstual menimpa label tema) — label nav `navReview: 'Review SRS'` di `themes.ts:54` **tidak** diubah | Halaman Review, judul dokumen |
| “{n} dikuasai” pada baris progres hero | Dashboard hero | Hanya mode aktif; mode baru hanya `{selesai}/{total} ({%}%)` | Progres |
| “Kosakata terdaftar” / “Kanji terdaftar” | Card Target dashboard lama | “Kosakata yang sedang diulang” / “Kanji yang sedang diulang” (di seksi cakupan Progres) | — |
| “Menulis dari ingatan: kana … · kanji …” | Card Target | “Menulis tanpa melihat contoh: kana … · kanji …” | — |
| “Tambahkan Semua ke Review SRS” | `LessonPage.tsx:303` | “Tambahkan semua ke Pengulangan” | Toast hasil tetap informatif: “{n} item ditambahkan ke antrean pengulangan.” |
| “Ambang: {x}%” | Stat card dashboard | Di CTA evaluasi: “lulus ≥ {ambang}%”. Di Progres/Pengaturan istilah ambang tetap, dengan subbantuan satu baris | Progres, Pengaturan, halaman evaluasi |
| “MOD-003 · … · Level L1” | Baris daftar & header | Disembunyikan di mobile (§4.4.1, §4.5); tetap di desktop | Pencarian kode tetap berfungsi |
| ID prasyarat mentah | Banner prasyarat `LessonPage.tsx:195-202` | Judul lesson prasyarat | URL & pencarian |

### 7.2 Hitungan dinamis (K10)

| Lokasi | Perubahan |
|--------|-----------|
| `src/theme/themes.ts:61` | `curriculumTitle: 'Jalur Belajar N5'` (tanpa “(118 Lesson)”) |
| `src/pages/PathPage.tsx` header | Subjudul menampilkan total dari data yang sudah diimpor file itu (`lessons` dari `contentRegistry`), mis. “{n} pelajaran dari nol hingga N5…” — kalimat disesuaikan dengan teks subjudul yang ada (`PathPage.tsx:59-61`) |
| `src/pages/DashboardPage.tsx:158` | `Selamat, seluruh ${global.totalLessons} lesson N5 telah diselesaikan!` |
| `src/pages/DashboardPage.tsx:515` | `Semua ${global.totalLessons} {lessonSingular} →` |
| `src/pages/LessonPage.tsx:451` | Tambah `lessons` ke import dari `contentRegistry` (daftar import ada di `LessonPage.tsx:17-30`; ekspornya `contentRegistry.ts:41`), lalu `Seluruh ${lessons.length} {lessonSingular} …` |

Verifikasi: tidak ada lagi string “118” yang tampil sebagai total lesson di UI (pencarian string di `src/` untuk teks tampak pengguna; abaikan nilai hash/kode ID data). Tes tema (`src/theme/__tests__/ThemePersistence.test.ts`) membandingkan label antar-tema — penghapusan angka dari label bersama tetap konsisten karena ketiganya memakai `BASE_MENU_LABELS`.

---

## 8. Strategi pengujian

### 8.1 Gate umum setiap fase

Jalankan dari root repo (Node 22+ sesuai README):

```bash
npm run lint               # tsc --noEmit
npm test                   # unit: services + theme
npm run content:validate   # tidak ada perubahan data, tetap wajib hijau
npm run build
npx playwright test e2e/mobile-simplicity.spec.ts e2e/stats.spec.ts e2e/target.spec.ts e2e/scroll.spec.ts e2e/lesson-trace-nav.spec.ts e2e/a11y.spec.ts e2e/device-smoke.spec.ts
```

Gate akhir (setelah Fase 3): `npx playwright test` penuh. Catatan: `playwright.config.ts` menjalankan build+preview sendiri (`:18-21`) pada port 4173, jadi jangan jalankan server preview manual bersamaan dengan suite.

### 8.2 Unit test baru — `LearnerMode.test.ts`

Gaya mengikuti test yang ada (`node:test` + assert, di `src/services/__tests__/`). Tabel kasus wajib:

| progressCount | totalXp | attemptCount | reviewDueCount | `isBrandNewLearner` |
|---|---|---|---|---|
| 0 | 0 | 0 | 0 | `true` |
| 1 (record lesson terbuka) | 0 | 0 | 0 | `false` |
| 0 | 30 (seed XP) | 0 | 0 | `false` |
| 0 | 0 | 1 | 0 | `false` |
| 0 | 0 | 0 | 5 | `false` |
| 3 | 120 | 2 | 4 | `false` |

Tidak ada perubahan service bisnis lain, jadi tidak ada unit test service lain yang perlu ditulis/diubah.

### 8.3 Spec E2E baru — `e2e/mobile-simplicity.spec.ts`

Konvensi mengikuti spec yang ada: viewport eksplisit via `page.setViewportSize`, seed lewat `addInitScript` + `localStorage` bila perlu (pola `e2e/stats.spec.ts:27-53`), assertions berbasis role/testid.

| # | Skenario | Viewport | Assertion kunci |
|---|----------|----------|-----------------|
| 1 | Profil baru (tanpa seed) membuka `/` | 390×844 | Tombol CTA hero (`link`/`button` dg. nama sesuai tema default) **sepenuhnya di viewport** pada `scrollY === 0` (boundingBox). `data-testid="study-stats-card"` count 0; `backup-reminder` count 0; teks “Akses Cepat” count 0. |
| 2 | Profil baru membuka `/` | 360×740 & 1280×720 | Sama seperti #1 untuk visibilitas CTA (desktop: di viewport 720p). Tidak ada overflow horizontal. |
| 3 | Profil baru: bottom nav | 390×844 | Label bottom nav berurutan persis: Beranda, Jalur, Review, Kamus, Lainnya. Mengklik “Kamus” menuju `/dictionary`; mengklik CTA hero menuju lesson rekomendasi pertama (URL cocok `/lessons/...` dan bukan `/path`). |
| 4 | Profil baru + tanggal target disetel (lewat `/settings` seperti `e2e/target.spec.ts:16-25`) | 390×844 | Teks countdown (`/\d+ hari lagi/`) terlihat di dashboard; seksi cakupan lengkap tidak tampil di dashboard. |
| 5 | Lesson `LES-WS-002` profil baru | 390×844 | CTA sticky `complete-content-btn` terlihat di viewport pada `scrollY === 0` dan berada **di atas** bottom nav (tepi bawah CTA ≤ tepi atas bottom nav). Klik CTA → status berubah (toast/teks checklist) dan CTA berubah menjadi tautan evaluasi (`lesson-primary-cta`, label “Kerjakan evaluasi”), karena `LES-WS-002` memiliki `hasEvaluation: true`. |
| 6 | Lesson: collapsible Materi Terkait | 390×844 | Heading “Materi Terkait” terlihat; tautan “Latihan menulis” count 0 sebelum dibuka; tombol toggle `aria-expanded` berubah `false → true` setelah klik; setelah dibuka tautan pertama menuju `/kana` dengan `char=CHR-HIR-001&from=...&trace=1` (pola URL seperti `e2e/scroll.spec.ts:27-29`). |
| 7 | Drawer mobile berisi grup | 390×844 | Setelah membuka hamburger: heading grup Belajar/Latihan/Ujian & Progres terlihat; link “Hiragana & Katakana” menuju `/kana`; link “Buku Salah” ada di grup Latihan; Escape menutup (perilaku lama tetap). |
| 8 | Smoke tiga tema profil baru | 390×844 | Untuk tiap tema (seed `nihongo-journey-theme` sesuai `themes.ts:7`): CTA hero terlihat, tidak ada page error. Tema gelap `.dark`/atribut mode tidak rusak (cukup assert tidak ada page error + CTA terlihat). |

### 8.4 Penyesuaian spec lama (ekspektasi yang memang berubah)

| Spec | Penyesuaian | Fase |
|------|-------------|------|
| `e2e/target.spec.ts:27-35` | Assertion kartu “Target N5” + “Kosakata terdaftar” diganti: Fase 1 → countdown kompak terlihat di `/`; Fase 3 → buka `/progress`, assert countdown + teks “Kosakata yang sedang diulang”. | 1, lalu 3 |
| `e2e/stats.spec.ts:62-73` | Fase 1: **tidak berubah** (seed XP → mode aktif; grafik & banner tetap di dashboard). Fase 3: bagian grafik diarahkan ke `/progress` (setelah `goto('/progress')`); bagian banner backup tetap di `/`. | 3 |
| `e2e/scroll.spec.ts:13-25` | Setelah heading Materi Terkait ditemukan: klik tombol pembuka toggle, baru klik “Latihan menulis”. Assertion pemulihan posisi scroll tidak berubah. | 2 |
| `e2e/lesson-trace-nav.spec.ts:10-15, 42-47` | Sama: buka toggle sebelum mencari tautan kartu. | 2 |
| `e2e/a11y.spec.ts:13-23` | Tetap harus hijau. Trigger pertama yang cocok `/menu/i` adalah hamburger header (bottom nav “Lainnya” juga cocok pola menu tetapi muncul lebih akhir di DOM — pastikan tidak mengandalkan urutan rapuh; bila rapuh, persempit selector ke header). Assertion grup/toggle baru boleh ditambah di spec baru, bukan mengubah maksud test lama. | 2 |
| `e2e/device-smoke.spec.ts` | Tidak diubah maksudnya; route `/` dan `/lessons/...` yang sudah ada otomatis menguji layout baru dari overflow horizontal. | — |

Spec yang **harus tetap hijau tanpa perubahan**: `persistence`, `mistakes`, `conjugation`, `dictation`, `simulator`, `attempt-compact`, `save-sentence`, `audio`, `cheat-sheet`, `stroke-tracer`, `tracer-touch`, `writing-progress`, `writing-level`, `result-actions`, `reading-gloss`, `pwa`. Kegagalan di salah satu ini saat implementasi berarti perubahan UI menyentuh permukaan yang tidak seharusnya diubah — hentikan dan periksa, jangan longgarkan test diam-diam.

### 8.5 QA manual (wajib sebelum menyatakan fase selesai)

- [ ] HP 390×844 & 360×740: tes 5 detik pada `/` (profil baru) — pengguna/tautan uji dapat menyebut aksi berikutnya tanpa diarahkan.
- [ ] Desktop 1280×720: CTA hero & sticky lesson terlihat; sidebar grup rapi; tidak ada kolom kosong bekas Akses Cepat.
- [ ] Ketiga tema × terang/gelap: dashboard mode baru & aktif, drawer, lesson — tidak ada teks terpotong aneh, kontras tetap memakai variabel tema yang ada.
- [ ] Keyboard saja: buka drawer dengan hamburger, Escape menutup dan fokus kembali; toggle Materi Terkait bisa dioperasikan; CTA sticky terjangkau Tab setelah header.
- [ ] Skenario data: profil kosong → selesaikan 1 lesson → kembali ke `/` (mode aktif, rekomendasi menunjuk lesson berikutnya); import backup lama (bila punya fixture) → mode aktif.
- [ ] Safari iOS nyata/manual bila tersedia: CTA sticky tidak tertutup bottom nav; drawer tetap bisa dibuka/ditutup. (Suite Playwright hanya memproyeksikan Chromium; `playwright.config.ts:11-16`.)
- [ ] Sebelum/sesudah: bandingkan screenshot Fase 0 dengan hasil akhir pada viewport yang sama.

---

## 9. Kriteria selesai per fase

### Fase 1 selesai bila

- Profil kosong di 390×844: CTA hero terlihat tanpa scroll; tidak ada kartu statistik, banner backup, card Target lengkap, grafik, atau Akses Cepat di DOM dashboard.
- Profil berisi XP/progres: strip metrik kompak tampil; banner backup tampil hanya bila stale & ada data; grafik & Target Fase 1 masih di dashboard untuk mode aktif.
- Unit test `LearnerMode` hijau; spec baru kasus 1–4 hijau; `stats.spec` & `target.spec` (versi Fase 1) hijau; `lint`, `test`, `content:validate`, `build` hijau.

### Fase 2 selesai bila

- Bottom nav mobile persis Beranda/Jalur/Review/Kamus/Lainnya di semua tema; Kamus & Kana terjangkau ≤2 ketukan dari halaman mana pun (bottom nav / drawer).
- Sidebar & drawer menampilkan grup §4.3.2; seluruh 12 tujuan lama ditambah Kana (13 tujuan) terjangkau.
- Lesson: tepat satu CTA primer sticky mengikuti tabel §4.4.2; tidak ada testid ganda; banner bawah lama hilang; Materi Terkait/Sumber collapsible dengan heading tetap terlihat.
- Spec baru kasus 3, 5–7 hijau; spec lama §8.4 Fase 2 hijau; QA manual keyboard pada §8.5 tercentang untuk permukaan yang disentuh.

### Fase 3 selesai bila

- Grafik statistik & cakupan Target hanya ada di `/progress` (dashboard menyisakan chip/strip); `stats.spec` & `target.spec` versi Fase 3 hijau.
- Daftar Jalur/Modul tidak menampilkan `contentKey`/`levelCode` di mobile; pencarian kode tetap bekerja (uji manual: cari “LES-WS-002” menemukan barisnya).
- Tidak ada teks total “118 lesson” yang tampil di UI; total yang tampil selalu sama dengan jumlah data (128 saat dokumen ini ditulis).
- `npx playwright test` penuh hijau; `lint`, `npm test`, `content:validate`, `build` hijau; QA manual §8.5 lengkap termasuk tes 5 detik ulang (bandingkan dengan baseline Fase 0).

---

## 10. Risiko & mitigasi

| Risiko | Mitigasi dalam plan |
|--------|---------------------|
| Test lama mengunci tampilan dashboard/lesson lama (stats, target, scroll) | Mode aktif didefinisikan agar seed XP pada `stats.spec` tetap berperilaku lama pada Fase 1; perubahan ekspektasi dirinci eksplisit per fase di §8.4 — bukan dilonggarkan diam-diam. |
| Menghapus Akses Cepat menghilangkan jalan ke Kana | Kana wajib masuk grup Belajar (§4.3.2) dan diuji di spec baru kasus 7 sebelum Akses Cepat dihapus secara permanen (Fase 2 ≥ penghapusan di Fase 1 — urutan aman: tambah menu Kana di Fase 2 awal, atau terima Fase 1 menghapus Akses Cepat tetapi Kana tetap terjangkau dari lesson; gate Fase 1 tidak mengklaim Kana ada di nav). |
| CTA sticky tertutup bottom nav / bertabrakan toast | Preseden `sticky bottom-16 lg:bottom-4` dari plan attempt; wajib assertion bounding-box pada §8.3 kasus 5 di dua viewport HP. |
| Collapsible Materi Terkait mengubah tinggi halaman & memengaruhi scroll restoration | Heading seksi tidak berpindah; konten yang ditutup berada di bawah heading. Spec scroll diperbarui untuk membuka toggle; posisi heading yang dipulihkan tetap diuji. |
| Label tema RPG/Travel membuat teks CTA terlalu panjang di 360px | Label wajib satu baris; implementer boleh memendekkan label aksi per tema (bukan menghilangkan makna “mulai/lanjut”). Smoke tiga tema di §8.3 kasus 8. |
| Pengguna lama kehilangan statistik cepat di dashboard | Strip metrik tetap menampilkan streak/XP/countdown; tautan “detail progres” selalu ada untuk mode aktif; angka lengkap tidak hilang, hanya pindah satu klik. |
| Mode baru salah klasifikasi setelah import/reset | Mode diturunkan dari data setiap render (§3.3); tidak ada flag tersimpan yang bisa basi. Kasus import di tabel §3.3 diuji manual. |
| Perubahan tanpa data JSON tetap mengubah hash konten? | Perubahan hanya di kode/label UI, bukan file data; `content:validate` adalah gate untuk membuktikannya. Label tema ada di kode, bukan JSON konten. |
| Safari iOS: `sticky` + `h-screen` sidebar/drawer berperilaku berbeda | Perilaku sticky mengikuti pola attempt yang sudah diterima; QA manual Safari di §8.5. Tidak ada API baru yang dipakai. |

---

## 11. Di luar lingkup

- Mengubah isi pelajaran, soal, kamus, atau urutan kurikulum (termasuk membuat estimasi menit per lesson — field seperti itu tidak ada di `Lesson` saat ini, `src/types/content.ts:73-89`).
- Onboarding wizard bertahap, akun/pengguna server, sinkronisasi, atau penyimpanan preferensi mode baru/aktif (mode diturunkan dari data).
- Perubahan route, penghapusan halaman, atau perubahan nama rute yang ada.
- Redesign halaman selain yang disebut: Review, Kana, Kamus, Grammar, Latihan/Diktasi/Konjugasi, Simulator/Attempt, Menulis, Cheat Sheet, Pengaturan (selain satu baris copy §4.7).
- Menghapus gamification (XP/streak/pencapaian). Mereka tetap ada; hanya tidak ditonjolkan ke pemula.
- Menghapus pemilih tema/mode gelap. Hanya pintasan palet di header mobile yang diusulkan hilang (D1).
- Menambah `/writing` ke navigasi global.
- Perubahan PWA/manifest, `vercel.json`, atau kebijakan cache. Konten offline tetap sama.
- Menulis ulang `LessonBlocksRenderer` besar-besaran. Satu-satunya sentuhan yang diizinkan pada Fase 3 adalah collapsible opsional untuk dua jenis blok (§4.4.4).

---

## 12. Keputusan yang masih perlu persetujuan pemilik

Plan ini sudah cukup terkunci untuk dieksekusi. Tiga titik berikut memakai **default yang direkomendasikan** bila pemilik tidak mengubahnya:

| ID | Keputusan | Default plan | Alternatif |
|----|-----------|--------------|------------|
| D1 | Ikon palet di header mobile (`AppLayout.tsx:424-430`) | **Hapus** (tema tetap di drawer & Pengaturan) | Pertahankan; tidak ada perubahan lain |
| D2 | Metrik dashboard pengguna aktif | **Strip satu baris di semua breakpoint**; detail di Progres | Desktop tetap 4 kartu, mobile strip — lebih banyak kode kondisional |
| D3 | Collapsible blok `common_mistakes`/`practice_set_links` | **Tunda ke Fase 3 opsional**, hanya bila QA manual mendukung | Kerjakan di Fase 2 (risiko menyentuh renderer interaktif lebih besar) |

Persetujuan yang diminta sebelum implementasi dimulai:

- [ ] Setuju dengan cakupan Fase 1 (dashboard dua mode + helper + hitungan dinamis dashboard).
- [ ] Setuju komposisi bottom nav: Beranda, Jalur, Review, Kamus, Lainnya.
- [ ] Setuju migrasi testid CTA lesson sesuai tabel §4.4.2 (banner bawah lama dihapus).
- [ ] Konfirmasi D1–D3 memakai default, atau catat alternatifnya di sini:

```text
D1: …
D2: …
D3: …
```

Setelah persetujuan, pengerjaan dimulai dari Fase 0 (baseline) lalu Fase 1, dengan gate §9 di setiap fase. Tidak ada kode yang diubah oleh dokumen ini sendiri.
