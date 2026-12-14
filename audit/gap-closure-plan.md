# Plan Penutupan Gap — Batch H–O (sesudah commit `cab9cb5`, sudah di-push)

Status: **dokumen planning saja**. Belum ada perubahan kode/data dari
dokumen ini; eksekusi menunggu instruksi pemilik. Pola eksekusi sama
seperti batch A–G: sub-agent konten paralel menulis fragment di folder
temp, supervisor me-merge, mengintegrasikan, memverifikasi per batch,
commit per batch, dan melapor.

## 1. Baseline saat ini (terverifikasi)

| Aspek | Angka sekarang |
|---|---|
| Kosakata / Kanji / Kana | 733 / 135 / 220 |
| Grammar | 61 pola / 86 contoh |
| Soal | 1151 (flashcard 422, listening comprehension 36, reading comprehension 112, matching 22, sentence arrangement 22, character recognition 38) |
| Teks | Reading 30 · Listening 27 (`script_only`, TTS browser) |
| Assessment / Lesson | 271 / 128 |
| Bundle utama | 1.829 KB mentah / ±415 KB gzip (warning >500 KB) |
| Gate | validate PASSED, unit 172/172, lint (tsc) bersih, build OK, Playwright terpilih 14/14 |
| Git | `cab9cb5` sudah ter-push ke `origin/main` |

## 2. Peta batch → masalah yang ditutup

| Batch | Masalah | Nilai untuk pemakaian pribadi |
|---|---|---|
| H | Listening: audio TTS saja + soal listening tipis | **Tertinggi** — satu-satunya gap belajar yang tersisa besar |
| I | Drill grammar/kanji baru + jenis soal tipis | Tinggi — pola & kanji batch E/G belum terdill di assessment |
| J | 107 kosakata dictionary-only (+ audit sisa lama) | Sedang — struktur kurikulum jadi utuh |
| K | Variasi teks reading terbatas | Sedang — tipe teks ala soal JLPT |
| L | Bundle utama 415 KB gzip | Sedang — loading pertama & share ke orang lain |
| M | CI tidak menjalankan Playwright, lint sebatas tsc, tanpa component test | Sedang — regresi ketahuan otomatis |
| N | Storage LocalStorage (kuota ±5 MB) | Rendah sekarang, wajib sebelum data bertahun |
| O | Service worker versi manual `nihongo-v1` | Rendah — risiko cache basi saat deploy |

Urutan eksekusi yang disarankan: **H → J → I → K → L → M → O → N**
(redo dari yang berdampak ke belajar; N terakhir karena paling invasif).

## 3. Batch H — Listening audio asli + soal

### H1. Pipeline audio (supervisor, bukan sub-agent)
1. Inventaris 27 script di `listening-scripts.json`: per script ada
   `lines` (speaker/japanese/reading/translationId) dan `ttsScript`
   (teks terbaca TTS). Putuskan granularitas audio: **satu MP3 per
   script** (urutan dialog digabung dengan jeda antarbaris ±400 ms) —
   cukup untuk didengar & shadowing; per-baris dipotong dari file yang
   sama bila dictation butuh.
2. Mesin TTS neural: **edge-tts** (voice `ja-JP-NanamiNeural` /
   `ja-JP-KeitaNeural`, rate/pitch dikunci di script) sebagai pilihan
   utama — gratis, bisa diotomatiskan, jalan di Windows/CI. VOICEVOX
   lokal dicatat sebagai alternatif offline bila suara edge tidak cocok.
3. Script baru `scripts/generate-audio.py` (idempotent, cache per-file):
   input dataset → `public/audio/listening/<CONTENTKEY>.mp3` +
   `public/audio/manifest.json` (hash + durasi per file). Total estimasi
   27 file × 150–350 KB ≈ 3–8 MB.
4. Migrasi skema dengan sadar (ini menyentuh aturan lama):
   - `listening-scripts.json`: `audioStatus: script_only → audio_ready`,
     `audioPath: null → "/audio/listening/LST-xxx.mp3"`.
   - Schema Passage di `src/schemas/content.ts` dan validator DATA-012
     di `scripts/validate-content.ts:261` (saat ini *wajib* script_only)
     diubah: validasi keberadaan file audio + manifest hash cocok.
   - Teks lama yang sudah terlanjur `script_only` di data lain tidak
     disentuh (aturan baru hanya untuk listening scripts).
5. Player: `ListeningAudioPlayer`/`SpeechPlayer` memutar MP3 dulu
   (`<audio>`), fallback ke rantai TTS lama bila file gagal dimuat
   (404/offline-first-load). Dictation & shadowing memakai MP3 yang sama.
6. Service worker: tambah route cache-first khusus `/audio/`
   (sekarang cache-first hanya `/assets/`), supaya audio ter-cache
   setelah pemutaran pertama dan bisa didengar offline.
7. Atribusi lisensi: suara edge-tts adalah keluaran layanan Microsoft —
   cek syarat pakai untuk konten yang dibagikan; bila ragu, jalur
   VOICEVOX (lisensi eksplisit per voice) dipakai sebagai pengganti.
   Keputusan ini dicatat di laporan batch, bukan diasumsikan.

### H2. Soal listening comprehension (+36 → total 72)
- Sub-agent: 3 agent × 9 script, masing-masing menulis 1–2 soal per
  script dalam format `listening_comprehension` yang sudah ada
  (passageId menunjuk script, prompt instruksi Indonesia, opsi 3–4).
- Supervisor: dedupe stimulus, hash, append ke
  `questions-module-05.json`, tautkan ke PRAC lesson listening
  (`LES-LST-001..006`) dan biarkan simulator menariknya dari pool modul.
- Verifikasi khusus: putar 3 MP3 acak di browser (Playwright audio spec
  yang ada + cek manual satu file penuh).

## 4. Batch I — Drill grammar/kanji baru + jenis soal tipis

### I1. Soal grammar GRA-052..061 (60 soal)
Dua sub-agent (5 pola × 12 soal): per pola 6 soal =
4 multiple_choice, 2 fill_in_blank (cloze memakai contoh pola itu
sendiri), tersebar di `questions-module-03.json`. Supervisor menempelkannya
ke PRAC anchor lesson yang sama dengan integrasi D2 batch E.

### I2. Soal kanji baru (70 soal)
35 kanji × 2: satu soal arti-kanji, satu soal baca-kanji
(`character_recognition` / multiple_choice) di
`questions-module-04.json`, ditempel ke PRAC lesson kanji segrup
(peta grup→lesson sama seperti integrasi Batch G).

### I3. Booster jenis tipis (deterministik, supervisor)
- **Matching +18** (22 → 40): pasangan kata↔arti / pola↔fungsi
  digenerate dari kosakata & grammar yang sudah ada (script
  deterministik dengan seed; tidak perlu authoring bebas).
- **Sentence arrangement +18** (22 → 40): digenerate dari kalimat
  contoh `grammar-examples.json` yang belum dipakai soal (tokenisasi
  per bunsetsu dari field `reading`), diverifikasi manusia per item
  oleh sub-agent pemeriksa sebelum merge.
Semua soal baru: hash ulang, counts recompute dari data, commit sendiri.

## 5. Batch J — 107 kosakata dictionary-only ke kurikulum

1. **Audit dulu (supervisor)**: hitung *semua* entri kosakata yang belum
   ter-link ke lesson mana pun (bukan hanya 107 batch F — termasuk sisa
   lama). Hasil audit menentukan angka final batch ini.
2. **Tanpa lesson baru** (menghindari renumbering pathPosition global):
   petakan per kelompok ke lesson terdekat yang sudah ada:
   - `Kata sifat` → lesson kosakata kata sifat terdekat (ditemukan dari
     audit judul/dominan kategori LES-VOC);
   - `Rumah dan benda harian` → LES-VOC-046 (Tempat/transpor/cuaca)
     atau lesson rumah terdekat hasil audit;
   - `Kata abstrak dasar` → LES-VOC-045 (Sekolah, makanan & belanja);
   - `Ungkapan sehari-hari` → LES-VOC-001/002 (Salam & ungkapan).
3. Append `main_material` + `contentLinks` (pola script Batch D), lalu
   flashcard deterministik per entri (pola yang sama seperti batch F).
4. Kriteria selesai: entri hasil audit berstatus *unlinked* = 0, kecuali
   yang memang disengaja didokumentasikan per item di laporan.

## 6. Batch K — Variasi teks reading (+15 teks, +45 soal)

1. Audit relasi `reading-passages.json` ↔ payload passage di lesson
   RDG (sumber-kebenaran tunggal harus dipastikan sebelum menambah).
2. Tipe teks baru ala JLPT N5 (tiap tipe 2–3 teks):
   email pribadi dari teman, notis sekolah/perpustakaan, pengumuman
   fasilitas umum, petunjuk pemakaian sederhana, iklan/promosi kecil,
   surat kantor sangat sederhana, memo kalender/jadwal.
   Tiap teks: 3–6 baris, layout table-like bila perlu dipertahankan
   sederhana, reading per baris + terjemahan Indonesia.
3. Soal: 3 `reading_comprehension` per teks (45 soal) di
   `questions-module-05.json`, ditempel ke PRAC `LES-RDG-001..006`
   bergiliran sesuai tipe.
4. Target: reading 30 → 45 teks; reading comprehension 112 → 157.

## 7. Batch L — Split bundle tahap 2 (target chunk utama ≤200 KB gzip)

Dikerjakan bertahap, satu tahap satu commit, gate penuh tiap tahap
(`npm test` + build + Playwright semua route):

- **L1 Examinations lazy**: `assessment`/`practiceSets`/`simulations`/
  `lessonPracticeEval` (±230 KB mentah) keluar dari registry eager
  (`src/content/contentRegistry.ts:4-11,61-76`) menjadi loader dinamis
  per tipe assessment — melanjutkan pola `loadQuestionsForAssessment`
  yang sudah terbukti.
- **L2 Lessons lazy per unit**: `lessons-index.ts` (128 import statis)
  dipecah menjadi index metadata tipis + `import()` per lesson/unit.
  Konsumen sinkron yang harus dialihkan bertahap: LessonPage,
  PathPage, ModulePage, DashboardPage (rekomendasi),
  `enrollFromLesson`, `getNextLessonById`. Ini tahap paling berisiko —
  urutan di paling akhir dalam batch L dan commit terpisah per konsumen.
- **L3 Dataset per halaman**: dictionary (vocab/kanji/kana/grammar)
  dimuat dinamis mengikuti route yang sudah lazy, bukan dari registry
  eager.
- **L4 Font per tema**: stylesheet font display hanya dimuat sesuai
  tema aktif (Cinzel untuk rpg, Cormorant untuk travel, Shippori untuk
  default), IBM Plex Mono hanya bila dibutuhkan.
- Ukur sebelum/sesudah dari output build (gzip per chunk); target
  chunk utama **≤200 KB gzip** tanpa mengubah perilaku route mana pun.

## 8. Batch M — CI, lint, component test

1. **Playwright di CI**: job baru di `.github/workflows/ci.yml`
   (install browser chromium + deps, jalankan suite via webServer yang
   sudah ada). Pembagian: PR menjalankan subset smoke
   (device-smoke, reading-gloss, persistence, pwa), `main`/jadwal
   menjalankan semua. Tambah proyek mobile (`Pixel 5`, `iPhone 12`)
   di `playwright.config.ts` khusus subset device-smoke.
2. **ESLint flat config**: `typescript-eslint` + `react-hooks` +
   `jsx-a11y`. Script `lint` yang sekarang (tsc) diganti nama menjadi
   `typecheck`; `lint` baru menjalankan ESLint (+ typecheck di CI).
   Komentar `eslint-disable` yatim di AppLayout diselesaikan
   (config atau refactor deps). Prettier: satu config, check di CI.
3. **Component test**: Vitest + jsdom + Testing Library untuk alur
   kritis yang sekarang hanya tertutup e2e: fokus keyboard
   QuestionPresenter, hint interval ReviewPage, ruby furigana
   GlossedJapaneseText.
4. **Bundle budget**: script CI gagal bila chunk utama gzip melewati
   ambang yang ditetapkan setelah Batch L.

## 9. Batch N — Storage: LocalStorage → IndexedDB (tahap akhir)

1. **N0 (cepat, interim)**: meteran kuota di Pengaturan (persen dari
   estimasi 5 MB + daftar koleksi terbesar) dan peringatan 70%.
   Tanpa migrasi data.
2. **N1 (migrasi penuh)**: jadikan adapter IndexedDB (`idb` sudah jadi
   dependensi) sebagai backend utama dengan antarmuka yang sama persis
   (kontrak adapter yang sudah dites di PersistenceHardening).
   Migrasi boot LocalStorage→IDB memakai pola jurnal yang sudah ada di
   jalur import; semantik karantina-corrupt dan event multi-tab
   dipertahankan (banner tab-lain tetap, ditambah BroadcastChannel
   bila perlu). Format export/import JSON tidak berubah.
3. Verifikasi: unit contract test yang sama untuk kedua adapter,
   Playwright persistence (multi-tab, kill di tengah import/import
   round-trip, private-mode fallback) tetap hijau.
4. Rollback: migrasi satu arah yang aman — LocalStorage dibiarkan utuh
   sampai migrasi pertama sukses terverifikasi, fallback baca tetap ada.

## 10. Batch O — Service worker versioning

1. Nama cache di-inject dari build (hash manifest aset), bukan literal
   manual `nihongo-v1` — tidak ada lagi langkah "ingat bump versi".
2. Update worker dibuat *waiting* + prompt "versi baru tersedia —
   muat ulang" (toast), menggantikan `skipWaiting`+`claim` langsung
   yang berisiko chunk lazy tab lama 404.
3. Perluas `e2e/pwa.spec.ts`: simulasi deploy baru → prompt muncul →
   reload → cache lama bersih, navigasi offline tetap jalan.

## 11. Gate & aturan main yang berlaku untuk semua batch

- Commit per batch (H, I, J, K, L per tahap, M, O, N0, N1 terpisah).
- Counts selalu **recompute dari data** (manifest + build-expectations),
  tidak pernah increment manual.
- Hash entri/file selalu diregenerasi script; `content:validate`
  adalah gerbang wajib sebelum commit mana pun.
- Gate final tiap batch: validate + test + lint/typecheck + build;
  Playwright relevan per area yang disentuh; suite penuh sebelum
  menyatakan plan selesai.
- Sub-agent konten tidak mengedit repo; supervisor satu-satunya yang
  menulis ke `src/data/**` dan mengintegrasikan.

## 12. Di luar scope plan ini (tetap ditunda secara sadar)

Review penutur asli (keputusan pemilik: aplikasi belajar pribadi),
placement test, materi N4, sync cloud/akun, SSR/prerender SEO penuh
(share sosmed cukup dengan og:image yang sudah ada), dan verifikasi
perangkat nyata iOS/screen-reader (dicatat sebagai residual risiko,
bukan pekerjaan kode).
