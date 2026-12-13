# Plan Perbaikan: Latihan Menulis dari Lesson, Tombol Kembali, dan Bug Mobile Trace

Tanggal: 13 Desember 2026
Status: **Diimplementasikan pada sesi yang sama (WS-A hardening tracer + WS-B pintu masuk lesson/tombol kembali), menunggu commit integrasi supervisor.**
Dilaporkan pengguna dari halaman lesson (bukan dari `/kana` langsung).

## 1. Temuan audit (terbukti di kode & reproduksi)

### B1 — Tidak ada pintu masuk latihan menulis dari lesson
- Kartu kana di blok materi lesson (`LessonBlocksRenderer`, grid karakter)
  hanya menampilkan **diagram pasif** `StrokeOrderDiagram` — tidak ada
  tracer dan tidak ada tautan latihan.
- Seksi **"Materi Terkait & Kartu Review SRS"** (`LessonPage.tsx:292`) hanya
  punya tautan `Detail →`. Pengguna yang membuka lesson tidak menemukan
  jalan ke fitur latihan menulis tanpa pindah halaman dan mencari sendiri.
- Link kana di seksi itu dibangun sebagai `/kana?script=hiragana`
  (`LessonPage.tsx:317`) — **karakter spesifiknya tidak dibawa**, jadi di
  `/kana` tidak ada karakter terpilih dan panel detail/tracer tidak muncul.

### B2 — Tidak ada jalan kembali ke lesson dari `/kana`
- `KanaPage` tidak membaca asal navigasi sama sekali: tidak ada parameter
  `from`, tidak ada tombol/link kembali ke lesson. Satu-satunya jalan keluar
  adalah navigasi global (sidebar/bottom bar) atau back browser.
- `KanjiDetailPage` punya tautan statis "Kembali ke Daftar Kanji" dan
  masalah yang sama untuk asal lesson.

### B3 — Latihan menulis di mobile bisa mati total tanpa pesan (akar masalah terbukti)
Urutan handler di `StrokeTracer.tsx:80-89` saat ini:

1. `e.preventDefault()`
2. `svgRef.current?.setPointerCapture?.(e.pointerId)` ← **bisa throw**
3. `drawingRef.current = [point]` ← **setelah** langkah 2

Reproduksi supervisor (Chromium, emulasi mobile 390px):
- Drag sentuh sungguhan mengikuti goresan pertama あ: **berhasil**
  (polyline 21 titik, progres maju ke goresan 2).
- `PointerEvent` sintetis dengan `pointerId` tak aktif: **throw
  `NotFoundError: Failed to execute 'setPointerCapture'`**, dan karena
  langkah 3 tidak pernah tercapai, menggambar tidak dimulai sama sekali —
  pengguna melihat tidak terjadi apa-apa, tanpa pesan error.
  Browser mobile yang perilakunya berbeda di sekitar capture
  (Safari/WebKit dan varian turunannya termasuk yang paling rawan)
  mengenai jalur yang sama.

Faktor pendukung lain:
- `handlePointerCancel` membuang goresan yang sedang digambar secara
  diam-diam (browser dapat memicu cancel di tengah gestur), bukan menilai/
  mempertahankannya.
- Ukuran tracer di panel mobile hanya `w-20` (80px) — kecil untuk jari
  dan tertutup jari saat menggambar.
- Dua instance tracer selalu terpasang sekaligus (panel desktop tersembunyi
  + lembar mobile) mengikuti pola diagram yang sudah ada; aman secara
  visual, tetapi memperumit pengujian dan pembaca layar.

## 2. Perbaikan yang direncanakan

### WS-A — Hardening `StrokeTracer` (pemilik: `src/components/StrokeTracer.tsx`)
1. Urutan handler diperbaiki: pasang state/ref menggambar **dulu**,
   bungkus `setPointerCapture` dalam try/catch (kegagalan capture tidak
   boleh membatalkan gambar — pointermove tetap diterima elemen).
2. `pointercancel` diperlakukan seperti `pointerup` bila sudah ada cukup
   titik (≥2): nilai goresannya; bila terlalu pendek, bersihkan tanpa pesan.
   Tambahkan penjaga `lostpointercapture` agar tidak menilai dua kali.
3. Kelas `touch-none` + `select-none` pada SVG sebagai pelapis di samping
   style inline `touchAction: 'none'` yang sudah ada.
4. Regresi wajib: PointerEvent sintetis ber-ID tak aktif kini tetap
   menghasilkan polyline dan penilaian (bukan throw), plus drag sentuh
   sungguhan tetap lulus (Playwright, emulasi mobile).

### WS-B — Pintu masuk latihan dari lesson + konteks kembali (pemilik: halaman lesson/kana/kanji)
1. **Tautan konteks kana:** kartu kana di seksi Materi Terkait kini
   menautkan ke `/kana?script=<script>&char=<contentKey>&from=<path lesson>`,
   dan ada tombol sekunder **"Latihan menulis"** yang menautkan ke URL yang
   sama ditambah `trace=1`. Kartu kanji serupa ke `/kanji/<id>?trace=1&from=...`.
   (Di dalam `LessonBlocksRenderer`, kartu karakter kana di badan materi
   mendapat tautan kecil yang sama bila strukturnya mengizinkan tanpa
   tombol-dalam-tombol — bila berisiko, seksi Materi Terkait saja yang wajib.)
2. **KanaPage deep-link:** baca `char` (contentKey) → preselect karakter itu
   (termasuk menyelaraskan tab script), `trace=1` → tracer terbuka otomatis,
   `from` (divalidasi internal, harus diawali `/lessons/`) → tombol
   **"← Kembali ke lesson"** tampil di panel desktop dan lembar mobile.
   Tanpa parameter, perilaku halaman persis seperti sekarang.
3. **KanjiDetailPage:** `trace=1` membuka tracer otomatis; `from` lesson
   menampilkan "Kembali ke lesson" sebagai tautan keluar utama, tautan
   kamus yang ada tetap ada sebagai sekunder.
4. **Ukuran mobile:** tracer di lembar mobile diperbesar dari `w-20`
   menjadi `w-32 sm:w-36` (tetap di dalam lembar scrollable yang ada).

### Di luar lingkup
- Mengubah desain seksi Materi Terkait selain menambah aksi per kartu.
- Penilaian tulisan berbasis OCR/ML.
- Mengubah perilaku panel ganda desktop/mobile di luar perubahan ukuran.

## 3. Verifikasi (kriteria selesai)

- `npx tsc --noEmit` bersih; `npm test` hijau; `content:validate` hijau
  (tidak ada perubahan data).
- Playwright baru: (a) dari lesson WS-002, tautan Latihan menulis membuka
  `/kana` dengan karakter yang benar sudah terpilih **dan** tracer terbuka;
  (b) banner/tombol kembali ke lesson terlihat dan berfungsi; (c) drag
  sintetis + sentuh pada tracer mobile tetap menggambar dan menilai
  (termasuk kasus pointerId tak aktif yang dulu mematikan handler).
- Playwright lama (stroke-tracer, a11y, device-smoke, persistence) tetap hijau.
- Smoke manual supervisor via CDP touch-drag pada build preview.

## 4. Pembagian kerja

- **Agent A (WS-A):** `StrokeTracer.tsx` + spec `e2e/tracer-touch.spec.ts` saja.
- **Agent B (WS-B):** `LessonPage.tsx`, `KanaPage.tsx`, `KanjiDetailPage.tsx`,
  (`LessonBlocksRenderer.tsx` bila aman) + spec `e2e/lesson-trace-nav.spec.ts`,
  dan penyesuaian `e2e/stroke-tracer.spec.ts` bila label/perilaku berubah.
- Supervisor (sesi utama): review diff, koreksi, gate penuh, commit.
