# Plan Perbaikan: Halaman Latihan/Evaluasi Dibuat Compact Satu Layar

Tanggal: 14 Desember 2026
Status: **Plan + bukti audit. Implementasi dikerjakan setelah dokumen ini.**

## 1. Keluhan pengguna

Di halaman evaluasi/latihan (contoh `EVAL-LES-WS-014`), untuk soal pilihan
ganda tombol **Berikutnya** berada di bawah fold sehingga harus scroll dulu
untuk pindah soal. Banner atas (`contentKey · tipe`, judul, instruksi,
disclaimer) dinilai terlalu besar untuk informasi yang tidak terlalu penting.

## 2. Bukti audit (struktur sekarang)

- Header asesmen (`AttemptPage.tsx` header): kartu `p-3 sm:p-6` berisi baris
  kunci, judul `text-2xl`, paragraf instruksi, dan **kotak disclaimer
  terpisah** — sekitar 170–200px di desktop.
- `QuestionPresenter`: kartu `p-3.5 sm:p-6 space-y-5`; passage/konteks
  tanpa batas tinggi; prompt `sm:text-lg`; opsi pilihan **bertumpuk vertikal
  4 baris** @ `p-3.5` (bukan grid).
- Bar navigasi per soal (Sebelumnya/Berikutnya/Tandai) berada **di bawah**
  presenter tanpa sticky — di viewport pendek tombol Berikutnya di bawah fold.

## 3. Perbaikan yang direncanakan (desain terkunci)

### Header dipadatkan (tidak ada informasi yang hilang)
- Kartu header `p-3 sm:p-4`, jarak antar-baris diperkecil.
- Baris kunci `text-[10px]`; judul `text-base sm:text-lg leading-tight`
  dibatasi **satu baris** (`line-clamp-1` + atribut `title` teks penuh).
- Instruksi tampil di semua ukuran sebagai `text-xs sm:text-sm line-clamp-2`.
- Disclaimer menjadi satu baris teks `text-[11px]` muted `line-clamp-2`
  (tanpa kotak ikon terpisah).
- Root halaman `space-y-3 sm:space-y-4`.

### Presenter soal lebih ringkas
- Kartu soal `p-3.5 sm:p-4`, jarak `space-y-3 sm:space-y-4`.
- Prompt `sm:text-base`.
- Opsi pilihan ganda: grid **2 kolom di `sm:` ke atas** (tetap 1 kolom di
  mobile) dengan gap rapat dan padding tombol `p-2.5 sm:p-3`.
- Blok passage & konteks inline: `max-h-44 sm:max-h-56 overflow-y-auto`
  (scroll internal) agar soal reading panjang tidak mendorong tombol
  navigasi keluar layar.

### Navigasi selalu terlihat (sticky)
- Bar navigasi per-soal (Sebelumnya / Berikutnya|Kirim / Tandai) dibuat
  `sticky bottom-16 lg:bottom-4 z-30` dengan bayangan halus — di mobile
  melayang tepat di atas bottom-nav global, di desktop sedikit di atas
  tepi bawah. Tombol Berikutnya/Kirim **selalu terlihat tanpa scroll**
  di viewport 720p maupun HP, apa pun panjang soalnya.
- Bila sticky terbukti tidak bekerja di struktur grid saat ini (dibuktikan
  spec), agent berpindah ke pola fixed bar dengan offset sidebar desktop
  yang terukur dari `AppLayout`, dan melaporkannya.

## 4. Verifikasi

- Spec baru `e2e/attempt-compact.spec.ts`: pada 1280×720 dan 390×844 di
  halaman practice/evaluation dengan soal pilihan ganda yang aktif —
  bounding-box tombol Berikutnya/Kirim berada **sepenuhnya di dalam
  viewport pada `scrollY === 0`** (tanpa scroll paksa Playwright), tinggi
  header < 170px, dan klik Berikutnya memindahkan soal yang aktif.
- Spec lama terdampak tetap hijau: persistence (scan palette), mistakes,
  conjugation, simulator (presenter bersama dipakai di mana-mana).
- `npx tsc --noEmit` bersih.

## 5. Di luar lingkup

- Mengubah isi teks instruksi/disclaimer asesmen (hanya tampilannya).
- Layout halaman hasil (final) selain efek samping positif dari presenter
  yang lebih ringkas.
- Mengubah tinggi bottom-nav global di `AppLayout`.
