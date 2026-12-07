# Nihongo Journey

> Platform belajar bahasa Jepang pribadi, dari nol sampai siap JLPT N5, dalam bahasa Indonesia.

## Kenapa Proyek Ini Dibuat

Saya membuat proyek ini karena saya sendiri ingin belajar bahasa Jepang, dan sebagian besar materi bagus di internet disajikan dalam bahasa Inggris. Nihongo Journey hadir sebagai ruang belajar pribadi berbahasa Indonesia yang:

- **Terstruktur** — materi disusun berurutan dari hiragana/katakana sampai simulasi JLPT N5, jadi tinggal ikut alurnya tanpa bingung mau mulai dari mana.
- **Lengkap dalam satu tempat** — sistem tulisan, kosakata, tata bahasa, kanji, reading, listening, dan latihan soal ada di satu aplikasi.
- **Bisa dipakai mandiri** — progres belajar tersimpan di perangkat (offline-friendly), tanpa perlu akun atau server.
- **Gratis dan terbuka** — bisa dipakai, dipelajari, dan dimodifikasi siapa saja yang ingin belajar bahasa Jepang.

Jadi pada intinya: ini alat belajar bahasa Jepang yang saya bangun untuk diri sendiri, sekaligus berbagi ke orang lain yang punya tujuan yang sama.

## Fitur

- **6 modul terstruktur**: Sistem Tulisan Jepang, Kosakata, Tata Bahasa, Kanji, Reading & Listening, dan Persiapan JLPT N5.
- **Latihan kana** (hiragana & katakana) lengkap dengan dakuten, handakuten, yōon, sokuon, dan chōon.
- **Kamus & kosakata** dengan pencarian, detail entri, dan kosakata pribadi buatan pengguna.
- **Tata bahasa** dengan pola kalimat, partikel, dan contoh kalimat.
- **Kanji** dengan onyomi, kunyomi, jumlah goresan, dan contoh penggunaan.
- **Reading & listening** berbasis naskah, dilengkapi pemutar suara (speech).
- **Latihan & kuis** serta simulasi berformat JLPT N5.
- **Review terjadwal & sistem pengulangan** untuk memperkuat hafalan.
- **Gamifikasi**: XP, streak, dan achievement untuk menjaga motivasi.
- **Tema visual**: `default`, `rpg`, dan `travel`, masing-masing dengan mode terang/gelap.
- **Progres lokal**: data belajar disimpan di IndexedDB (`idb`) dengan cadangan LocalStorage, serta fitur ekspor/impor data.

## Teknologi

- **React 19 + TypeScript**
- **Vite 8** + **Tailwind CSS v4**
- **React Router v8** (single-page application)
- **Zod** (validasi skema konten)
- **`idb` (IndexedDB)** + **LocalStorage** (penyimpanan progres)
- **lucide-react** (ikon) & **motion** (animasi)

## Menjalankan Secara Lokal

**Prasyarat:** Node.js 22+

1. Pasang dependensi:
   ```bash
   npm install
   ```
2. Jalankan dev server:
   ```bash
   npm run dev
   ```
   Aplikasi dapat diakses di `http://localhost:3000`.

## Scripts

| Script | Deskripsi |
| --- | --- |
| `npm run dev` | Menjalankan dev server Vite pada port 3000 |
| `npm run content:validate` | Memvalidasi skema, integritas referensi, dan jumlah data di `src/data/` |
| `npm run build` | Build produksi ke `dist/` (menjalankan `content:validate` lewat `prebuild` terlebih dahulu) |
| `npm run preview` | Melihat hasil build produksi |
| `npm run lint` | Type-check dengan `tsc --noEmit` |
| `npm test` | Menjalankan unit test di `src/services/__tests__/` |
| `npm run clean` | Menghapus `dist/` dan `server.js` |

## Struktur Proyek

```
src/
├── components/     # Komponen UI bersama (layout, renderer, speech player, dsb.)
├── config/         # Konfigurasi aplikasi (gamifikasi, review)
├── content/        # Registri & akses konten pembelajaran
├── context/        # React context (state aplikasi)
├── data/           # Konten pembelajaran (JSON)
│   ├── curriculum/ # Modul, unit, dan urutan jalur belajar
│   ├── datasets/   # Kana, kosakata, kanji, tata bahasa, bacaan, soal
│   ├── lessons/    # Pelajaran per area/modul
│   └── references/ # Katalog sumber
├── pages/          # Halaman aplikasi (dashboard, kamus, kana, latihan, dsb.)
├── persistence/    # Adapter IndexedDB & LocalStorage + migrasi
├── schemas/        # Skema Zod untuk validasi konten
├── services/       # Logika bisnis (grading, progres, review, XP, ekspor/impor)
└── theme/          # Sistem tema dan tes
```

## Konten Pembelajaran

Konten belajar tersimpan sebagai JSON terstruktur di `src/data/`, mencakup antara lain:

| Kategori | Jumlah |
| --- | --- |
| Modul | 6 |
| Unit | 50 |
| Pelajaran | 118 |
| Karakter kana | 220 |
| Entri kosakata | 52 |
| Entri kanji | 18 |
| Pola tata bahasa | 24 |
| Soal | 875 |
| Soal asesmen | 268 |
| Teks bacaan | 18 |
| Naskah listening | 27 |

Validasi konten berjalan otomatis pada `prebuild` dan di workflow CI (`.github/workflows/ci.yml`), dengan jumlah data yang diharapkan tersimpan di `audit/build-expectations.json`.

## Pengujian & CI

- Unit test berada di `src/services/__tests__/` dan `src/theme/__tests__/`.
- Workflow CI (`.github/workflows/ci.yml`) menjalankan `content:validate`, `lint`, `test`, dan `build` pada setiap push/PR ke branch `main`.

## Deployment

Proyek dipersiapkan untuk deploy ke **Vercel**. `vercel.json` menyediakan rewrite SPA ke `index.html` beserta header keamanan (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`).

## Lisensi

Belum ditetapkan. Tambahkan berkas `LICENSE` bila ingin menentukan lisensinya.
