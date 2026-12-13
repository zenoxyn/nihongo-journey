# Rencana Pengembangan Fitur Pembelajaran N5 — Nihongo Journey

Tanggal: 13 Desember 2026
Status: **WS1–WS17 selesai diimplementasikan dan ter-commit (lihat §16).**
Konteks pemilik: aplikasi untuk belajar sendiri (bukan untuk dijual); review penutur
asli **tidak** menjadi gate — kualitas konten dijaga lewat template dari pola/
contoh yang sudah ada di data + validasi mekanis, dan dikoreksi alami selama
pemakaian. Lisensi: MIT (sudah terpasang).

## 1. Titik berangkat (terverifikasi dari data)

| Area | Sekarang | Target N5 umum | Gap |
|---|---|---|---|
| Kosakata | 52 entri (1–6/kategori) | ±800 kata | Terbesar |
| Kanji | 18 | ±100 | Belum ada komponen/radikal & kata majemuk |
| Grammar | 24 pola inti | ±75–90 poin | Konjugasi belum sistematis |
| Reading | 18 passage (6 topik × 3 varian) | Volume bertingkat | Pendek & repetitif |
| Listening | 27 script TTS-only | Audio + variasi | Tanpa dictation/shadowing |
| Simulator | 37 soal (vocab 20, grammar 11, reading 4, listening 2) | Listening ±⅓ sesi | Timpang vs JLPT asli |
| Review SRS | vocab/kanji/kana/personal | + grammar & kesalahan | Grammar & jawaban salah tidak direview |

Yang sudah kuat dan menjadi fondasi semua workstream di bawah: urutan 118
lesson, kana lengkap, 12 tipe soal (875 soal, duplikat intra-asesmen = 0),
SRS + gamifikasi, stroke-order KanjiVG, TTS, export/import aman, a11y,
Playwright 11/11, unit 70/70.

Prinsip pengerjaan per workstream (berlaku untuk semua):

1. Satu workstream = satu slice ter-commit sendiri; gate wajib hijau sebelum
   lanjut: `content:validate`, `lint`, `npm test`, Playwright terkait,
   build bila menyentuh bundle.
2. Perubahan skema data selalu backward-compatible (field baru `optional`
   dengan default) + `contentHash` entri dihitung ulang + manifest diperbarui.
3. Angka ekspektasi di `audit/build-expectations.json` dan README diperbarui
   hanya di akhir milestone konten, dalam commit yang sama dengan datanya.
4. Konten baru sedapat mungkin diturunkan dari pola/contoh/kosakata yang
   sudah ada di repo (bukan karangan bebas), lalu divalidasi script.

## 2. WS1 — Buku Salah (mistake notebook)

**Nilai:** retensi tertinggi per usaha. Data jawaban salah sudah tersimpan di
setiap `AttemptResponse` (`isCorrect === false`).

- Service baru: himpunan soal salah dari semua responses scorable, dedupe per
  `questionId` (pertahankan kesalahan terakhir), urutkan terbaru dulu.
  Soal hilang dari daftar begitu dijawab benar *setelah* kesalahan terakhirnya.
- Progres koreksi persisten: key storage baru (mis. `nihongo:mistakeProgress`)
  menyimpan `{ questionId, wrongCount, correctedCount, lastWrongAt,
  lastCorrectedAt }`; ikut export/import (field opsional, kompatibel mundur).
- UI: route `/mistakes` (link di nav): daftar kartu berisi prompt, jawabanmu
  vs jawaban benar, penjelasan; tombol **Latihan ulang** membuka sesi drill
  menebak ulang soal-soal itu (presenter yang ada, grading lokal — bukan
  attempt resmi) dan jawaban benar di sesi itu menandai soal terkoreksi.
- Tes: unit derivasi daftar (salah→masuk, benar sesudah salah→keluar,
  flashcard/`isCorrect=null` tidak masuk, dedupe); Playwright: jawab salah
  di practice → muncul di Buku Salah → latih benar → hilang dari daftar.

## 3. WS2 — Grammar SRS + trainer konjugasi kata kerja

**Nilai:** grammar saat ini tidak masuk memori jangka panjang sama sekali.

- Tambah `targetType: 'grammar'` pada ReviewCard. Kartu dibuat per contoh
  grammar (`grammar-examples.json`): sisi depan pola + kalimat rumpang,
  belakang kalimat penuh + arti. Enroll dari halaman detail grammar dan dari
  lesson (contentLinks grammar yang sekarang disaring keluar di
  `enrollFromLesson`).
- `ReviewPage`/`resolveCardDisplay` diperluas untuk tipe grammar.
- Dataset kata kerja N5 baru (`src/data/datasets/verbs/verbs-n5.json`,
  ±80 kata kerja): {word, reading, meaningId, group
  (ichidan/godan/irregular), klasifikasi khusus (する/くる dll.)}.
- Engine konjugasi murni (service): bentuk kamus/た/て/ない/たい/よう
  (volisional)/pemboleh (potential) mengikuti aturan grup — termasuk
  perubahan bunyi godan (う→った/いて/わない dst.) dan irregular.
- Mode drill baru di halaman Practice (atau route `/conjugation`): soal
  dibuat runtime dari dataset + engine (seed sesi), memakai presenter yang
  ada; tidak menambah jumlah soal di dataset (angka ekspektasi tidak berubah).
- Tes: tabel vektor konjugasi untuk tiap grup (kata uji dikenal: 食べる,
  飲む, 行く, 買う, する, くる, ある), SRS grammar round-trip, enroll grammar.

## 4. WS3 — Paket ekspansi kosakata & kanji (bertahap)

**Nilai:** menutup gap konten terbesar; dikerjakan per paket ter-commit.

- **Vocab Tahap A (+±150 → ±200):** tema angka & kata bantu bilangan lengkap,
  waktu/tanggal/durasi, sekolah & benda sekolah, makanan/minuman,
  transportasi & tempat, cuaca/musim, tubuh, keluarga & pekerjaan lanjutan,
  kata kerja harian, kata sifat tambahan. Format entri sama persis dengan 52
  yang ada; script validasi: tidak ada kata duplikat vs kamus lama, romaji
  konsisten dengan kana, `kanjiForm` hanya bila mengandung CJK.
- **Kanji Tahap A (+32 → 50) dan Tahap B (+±50 → ±100):** daftar kanji N5
  umum (a.l. 年・月・火・水… yang belum ada, nama tempat, kata kerja umum).
  Syarat keras: `strokeCount` pada entri baru **harus cocok dengan KanjiVG** —
  jalankan `scripts/generate-stroke-order.py` (sudah di-pin SHA) untuk
  meregenerasi `stroke-order.json` (glyph baru ikut), lalu manifest + hash.
  Tiap entri kanji wajib punya contoh kata majemuk (onyomi/kunyomi) yang
  kosakatanya sedapat mungkin sudah ada di kamus.
- Lesson: paket ini awalnya hidup di kamus + SRS (tidak wajib menunggu
  lesson baru); unit lesson penguat menyusul bila waktu ada.
- Tes: `content:validate` (termasuk cek hash per entri baru kami sendiri),
  audit dedupe tetap 0, README/ekspektasi diperbarui per tahap.

## 5. WS4 — Latihan menulis (trace)

**Nilai:** satu-satunya skill produksi yang belum terlatih; datanya sudah ada.

- Komponen trace di atas data `stroke-order.json`: pengguna menggambar tiap
  goresan berurutan di kanvas/SVG mengikuti panduan samar; penilaian per
  goresan membandingkan titik-titik goresan pengguna dengan path KanjiVG
  (jarak titik akhir + kedekatan sampel titik; toleransi longgar, fokus
  urutan & bentuk kasar, bukan kaligrafi).
- Mode: kana dulu (rentang perhatian kecil, semua kana satu huruf), lalu
  kanji dari kamus. Umpan balik: benar per goresan, ulangi goresan ini,
  selesai beri label urutan benar.
- Aksesibilitas: lewati mode trace dengan tombol; tidak ada penalti keyboard.
- Tes: fungsi skoring murni (trace sempurna lolos, urutan terbalik gagal,
  kosong gagal); Playwright smoke membuka mode trace di kana.

## 6. WS5 — Simulator setara JLPT + diagnosis

- Seimbangkan section per simulasi (usulan total ±40):
  文字・語彙 16 · 文法 10 · 読解 7 · 聴解 7 — listening diambil dari pool
  `listening_comprehension` yang ada (36 soal) dengan rotasi antar-sim.
- Halaman hasil: skor per section dengan ambang per-bagian (JLPT: 38/60
  ≈ 63%) di samping skor total; bagian terlemah menampilkan rekomendasi
  lesson/modul terkait (pemetaan section→modul yang sudah ada).
- `suggestedPassingRatio` total diselaraskan (0,6 dipertahankan kecuali ada
  alasan data).
- Tes: validator (4 section, hitungan), Playwright simulasi mini sampai hasil.

## 7. WS6 — Dashboard target N5

- Setting baru opsional: tanggal target ujian (`targetExamDate`) — field
  opsional di skema settings agar data lama tetap valid.
- Kartu dashboard: hitung mundur, cakupan kamus (% kosakata & kanji yang
  sudah pernah di-review/mastered terhadap total entri kamus — **denominator
  mengikuti isi kamus aktual**, bukan angka 800/100 yang abstrak), grammar
  (% lesson MOD-003 selesai), dan saran harian sederhana (sisa kartu jatuh
  tempo + 5 kata/kartu baru bila ada).
- Tanpa notifikasi push (web tanpa server); cukup ditampilkan saat dibuka.

## 8. WS7 — Dictation & shadowing listening

- **Dictation:** pilih script listening → dengar per segmen (TTS yang ada,
  kecepatan existing) → ketik jawaban kana per segmen → grading normalisasi
  NFKC seperti typing_answer. Halaman kecil baru, data script yang ada.
- **Shadowing:** rekam suara sendiri per kalimat (`MediaRecorder`, lokal
  saja), putar ulang berdampingan dengan TTS untuk dibandingkan pendengarannya.
  Tanpa penilaian AI pada tahap ini.
- Tes: Playwright alur dictation satu segmen (tanpa audio fisik: cukup state
  grading), izin recorder ditolak tidak crash.

## 9. WS8 — Reading volume + gloss kata

- Tambah ±12 passage baru bertingkat (kehidupan harian makin panjang) +
  3–4 soal per passage — masuk hitungan ekspektasi.
- Gloss per kata: ketuk kata Jepang di passage → arti kamus. Segmentasi
  sederhana longest-match terhadap daftar kosakata+kanji kamus (tanpa
  tokenizer eksternal); kata tak dikenal tetap bisa dicari manual.
- Mode furigana bertahap memanfaatkan field reading yang sudah ada di data.

## 10. WS9 — PWA & offline (opsional, dampak personal)

- `manifest.webmanifest` + service worker manual (tanpa dependensi baru):
  HTML network-first, aset hashed cache-first, app bisa di-install & dibuka
  offline. Strategi update eksplisit agar konten baru tidak tertahan cache
  lama (versi dari hash aset).
- Tes: Playwright offline reload setelah cache hangat.

## 11. WS10 — Export deck Anki (CSV)

- Tombol di Pengaturan: unduh CSV kartu SRS aktif (depan/belakang/tag per
  tipe termasuk grammar bila WS2 selesai) yang bisa di-import Anki apa adanya.
  Tanpa dependensi `.apkg` pada tahap ini.

## 11B. WS11 — Latihan menulis progresif (garis bantu memudar)

**Nilai:** tracer yang ada (WS4) baru melatih *meniru*; pemilik meminta
tahapan sadar seperti Duolingo — garis bantu penuh yang **perlahan hilang**
sampai pengguna bisa menulis karakter dari ingatan. Ini pengembangan
langsung di atas `StrokeTracer` + `StrokeScoring` yang sudah ada.

Tangangga per karakter (disimpan per karakter per pengguna):

| Level | Nama | Tampilan | Penilaian |
|---|---|---|---|
| 0 | Lihat | Diagram urutan goresan bernomor (mode sekarang) | — |
| 1 | Trace penuh | Goresan panduan samar seperti tracer sekarang | Per goresan, urutan wajib |
| 2 | Trace sebagian | Hanya titik awal + nomor urutan; garis panduan hilang | Per goresan, urutan wajib |
| 3 | Bayangan | Kotak karakter kosong + nomor goresan kecil | Per goresan dari ingatan |
| 4 | Mandiri | Kosong total; tulis seluruh karakter | Per goresan; lulus = karakter dikuasai tulis |

- **Progresi:** lulus satu level tanpa skip → naik level; gagal dua kali
  berturut pada level yang sama → turun satu level (tidak pernah di bawah
  level yang sedang dilatih saat itu kecuali gagal total).
- **Penyimpanan:** `writingProgress` per karakter
  `{ char, level, attempts, passes, lastPracticedAt }` di key storage baru;
  ikut export/import sebagai field opsional (kompatibel mundur), jurnal
  impor otomatis ter-cover lewat `STORAGE_KEYS`.
- **Sesi campuran:** mode "Latihan Menulis" memilih ±10 karakter terlemah
  (level terendah, paling lama tidak dilatih) dari kana + kanji, menulis
  berurutan dengan level masing-masing.
- **Target awal:** semua kana satu huruf + semua kanji di kamus; yōon dan
  gabungan tetap dipelajari dari huruf dasarnya.
- **Integrasi:** dari KanaPage/KanjiDetail tombol latihan memakai level
  tersimpan karakter itu (bukan selalu dari trace penuh); dari lesson,
  tautan "Latihan menulis" yang ada membuka sesi karakter itu pada
  levelnya. Dashboard menambah cakupan tulis (% kana/kanji di level ≥3).
- **Tes:** unit logika naik/turun level + persistensi (service murni);
  Playwright: karakter pada level 3 tidak menampilkan path panduan,
  latihan tetap bisa diselesaikan (sintetis), dan level naik setelah lulus.

## 12. Urutan eksekusi yang disarankan

1. **WS1 Buku Salah** — paling murah, langsung kepakai tiap belajar.
2. **WS2 grammar SRS + konjugasi** — fondasi retensi grammar.
3. **WS3 paket vocab/kanji tahap A** — nilai konten terbesar.
4. **WS4 trace kana** — unik memanfaatkan data yang sudah ada.
5. **WS11 latihan menulis progresif** — menutup WS4: dari meniru menjadi
   menulis dari ingatan; prioritas naik karena ini permintaan langsung
   pemilik dan fondasinya (tracer + skoring) sudah jadi.
6. **WS5 simulator + WS6 dashboard target** — motivasi & diagnosis.
7. **WS12 lesson materi baru + grammar lanjutan** — nilai belajar terbesar
   berikutnya setelah WS11.
8. **WS13 statistik mingguan, WS14 pengingat backup, WS15 simpan kalimat,
   WS16 cheat sheet, WS17 ikon PWA** — quick-win berurutan, bisa diselipkan
   lebih dulu dari WS12 bila mau (masing-masing slice kecil yang berdiri sendiri).
9. Sisanya (WS3 tahap B, WS7, WS8, WS9, WS10) sesuai kebutuhan pemakaian —
   tidak ada yang wajib. Split bundle tahap 2 dan penilaian ucapan ASR
   **tidak masuk rencana** (keputusan pemilik, 13 Desember 2026).

## 13. Di luar lingkup

- Akun/multi-device sync/backend apa pun (local-first adalah keputusan desain).
- Review penutur asli sebagai gate (keputusan pemilik; risiko kualitas bahasa
  diterima dan dimitigasi verifikasi mekanis + penulisan berbasis pola).
- Split bundle examinations/lessons tahap 2 sebelum ada keluhan nyata.
- Penjualan/komersialisasi dan perubahan lisensi (MIT tetap).

## 14. Workstream lanjutan yang disetujui (WS12–WS17)

Disetujui pemilik 13 Desember 2026 (setelah WS1–WS10 selesai) dan menjadi
bagian resmi rencana ini. Dikerjakan berurutan sesuai §12 atau diselipkan
sebagai slice kecil yang berdiri sendiri.

### WS12 — Lesson untuk materi baru + paket grammar lanjutan
Kosakata 220 dan kanji 100 saat ini hidup di kamus + SRS, tetapi lesson
resmi (MOD-002/MOD-004) baru mengajar subset awalnya.
- Paket lesson penguat per tema dari entri kamus yang ada (mis. angka &
  kata bantu bilangan, kanji waktu, kanji tubuh): blok materi dari entri
  kamus + latihan flashcard/practice dari soal yang sudah ada atau baru
  mengikuti pola lesson tetangga. DB tetap 0 soal duplikat intra-asesmen.
- Paket ±15 pola grammar lanjutan di MOD-003: 〜てもいいです / 〜ないでください /
  〜てから / 〜たら / 〜すぎる / 〜ほしい / 〜たり〜たり / 〜し (menghubungkan)
  / 〜と (kondisional) / 〜ば (pengantar) / 〜なければなりません (level
  pengantar) / dll. — pola dan contoh mengikuti gaya 24 pola yang ada,
  lalu grammar SRS (WS2) otomatis menampungnya.

### WS13 — Grafik statistik mingguan di dashboard
Diagram batang dari data yang sudah tersimpan: XP per hari (dari
`xpEvents`), kartu review selesai per hari (`reviewLogs`), dan estimasi
menit belajar (jumlah `timeSpentMs` responses per hari) untuk 7/28 hari
terakhir, berbasis timezone pengguna. Tanpa library grafik (div/CSS).

### WS14 — Pengingat backup
Simpan `lastExportAt` setiap export JSON berhasil; dashboard & halaman
Pengaturan menampilkan peringatan bila >30 hari ("Terakhir backup: … —
export sekarang"), dan tombol export dibuat lebih menonjol. (Tanggal
target & data belajar tetap local-first; ini jaring pengaman manual.)

### WS15 — Simpan kalimat ke kosakata pribadi
Aksi "Simpan kalimat ini" pada contoh kalimat di lesson/grammar/reading:
menyimpan kalimat Jepang + bacaan + arti ke kosakata pribadi (lewat
`PersonalVocabService.create` yang ada), otomatis masuk SRS personal.
Tanpa perubahan skema.

### WS16 — Papan cheat grammar printable
Halaman ringkasan semua pola grammar (struktur + satu contoh + arti)
dengan stylesheet print (nav disembunyikan, layout bersih satu kolom)
untuk dicetak/dibaca offline. Tautan dari halaman Tata Bahasa.

### WS17 — Ikon PWA PNG asli 192/512 (+maskable)
Generate dari favicon SVG yang ada (rasterisasi via browser/script lokal),
tambahkan ke `manifest.webmanifest` (termasuk varian maskable), supaya
prompt install Chrome konsisten. Tanpa dependensi baru bila bisa.

### Tidak direncanakan (keputusan pemilik, 13 Desember 2026)

- **Split bundle tahap 2** (examinations & badan lesson lazy per modul):
  tidak masuk rencana; performa sekarang sudah cukup untuk pemakaian pribadi.
- **Penilaian ucapan otomatis (ASR):** tidak masuk rencana.
- Catatan saran lama "U7" dengan isi di atas **dicoret dari rencana ini**
  atas persetujuan pemilik. Verifikasi perangkat nyata oleh pemilik tetap
  hal personal yang berguna, tetapi bukan workstream pengembangan.

## 16. Status implementasi (13 Desember 2026)

WS11–WS17 **selesai dikerjakan** dalam dua batch paralel (agent A–E per §15)
dan divalidasi supervisor: `content:validate` PASSED (128 lesson, 923 soal,
39 pola grammar, hash `e3bd80e6…`), `lint` bersih, unit **156/156**,
Playwright **48/48**, audit dedupe tetap 0. Bedanya dari desain awal yang
layak dicatat: WS12 menambah 15 pola beserta 2 lesson grammar; WS13
menampilkan cakupan menulis (WS11) di kartu Target; tanggal target tetap
di storage terpisah (tidak ikut export) sesuai keputusan desain §15 C.

## 15. Rencana eksekusi WS11–WS17 (batch paralel + supervisor)

Dikerjakan dalam **satu batch paralel** oleh agent dengan kepemilikan file
tidak overlap, lalu integrasi & validasi oleh supervisor (gate penuh,
audit dedupe ulang, Playwright penuh, commit per batch):

| Agent | Workstream | File utama | Verifikasi khas |
|---|---|---|---|
| A | WS11 menulis progresif | `StrokeTracer`, halaman kana/kanji, service progres baru, storage/ekspor, route sesi | Unit progresi level; Playwright level 3 tanpa panduan |
| B | WS12 lesson + grammar baru | `lessons-index`, file lesson baru (vocab/kanji/grammar), `grammar-patterns/examples`, `curriculum/path.json` | `content:validate` (hash per entri) |
| C | WS13 statistik + WS14 backup | Dashboard, Settings, service agregasi + goal storage | Unit agregasi timezone; Playwright kartu statistik & banner backup |
| D | WS15 simpan kalimat + WS16 cheat sheet | `LessonBlocksRenderer`, GrammarDetail, halaman cheat sheet baru, `index.css` print | Playwright simpan kalimat & halaman cetak |
| E | WS17 ikon PWA asli | `public/icon-*.png`, `manifest.webmanifest` | Header PNG 192/512 terverifikasi; spec PWA lama tetap hijau |

Keputusan desain yang dikunci supervisor untuk batch ini:

- **WS11:** level per karakter 1–4 (trace penuh → titik awal+nomor →
  nomor saja → kosong); naik bila lulus tanpa skip, turun setelah 2 gagal
  beruntun; progres ikut export/import (field opsional).
- **WS12:** lesson baru bersifat *content-only* (`hasEvaluation: false`,
  pola LES-JLP-001..004) agar tidak butuh asesmen baru; ditempel di akhir
  urutan global (`pathPosition` baru teratas) sehingga lesson lama tidak
  berubah nomor. Grammar baru sebagai pola+contoh referensi (masuk SRS
  grammar WS2 yang sudah ada).
- **WS13:** agregasi murni dari `xpEvents`/`reviewLogs`/`timeSpentMs`
  responses per tanggal lokal timezone pengguna; tanpa dependensi grafik.
- **WS14:** `lastExportAt` dicatat saat export JSON berhasil (dan tidak
  saat impor), banner muncul bila belum pernah atau >30 hari.
- **WS15:** tombol simpan memakai `PersonalVocabService.create` yang ada;
  duplikat ditangani dengan toast info, bukan error.
- **WS16:** route `/grammar/cheat-sheet` (statis mengalahkan `:grammarId`);
  stylesheet print menyembunyikan navigasi app.
- **WS17:** PNG dibuat dari favicon SVG via Chromium headless (tanpa
  dependensi baru); maskable dengan latar tema + padding safe-zone.
