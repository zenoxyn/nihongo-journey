# Rencana Materi OP — Nihongo Journey (N5)

Status: **DRAFT PLAN — belum dieksekusi.** Dokumen ini rencana kerja, bukan spec.
Jika dokumen ini bertabrakan dengan source yang bisa dieksekusi
(`package.json`, `.github/workflows/ci.yml`, `scripts/validate-content.ts`,
`src/schemas/content.ts`, `audit/build-expectations.json`, `vercel.json`,
`AGENTS.md`), source itulah yang menang dan plan ini wajib diamendemen dulu.

Tanggal baseline: 2026-12-14 · Commit baseline: `84217fa`
Metode baseline: hitung ulang dari `src/data/**/*.json` + `npm run content:validate` PASSED
(manifestHash `0f58c4d5f9df6005197ded809f8146e7fcdcd42966799b53b8adbbb013a74396`).

---

## 0. Definisi "OP" dan non-goal

**OP di plan ini artinya:** cakupan N5 lengkap *dan dalam* — tidak ada lubang
klasik N5 yang belum ter-cover, tiap item punya contoh & drill yang cukup,
format soal mirip ujian beneran, dan semua klaim ("N5 lengkap") bisa
dibuktikan dari output validator/coverage script. OP **bukan** menambah
materi N4 lalu mengklaimnya N5.

Definisi kerja per fase ada di §5–§11. Angka target final mengikat adalah
**minimum** (§4), bukan angka pas; total akhir selalu dihitung ulang dari
data (lihat §3 aturan hitung).

### Non-goal eksplisit

- Tidak ada backend/akun/sync cloud. App tetap local-first (IndexedDB +
  LocalStorage fallback) seperti arsitektur sekarang.
- Tidak ada AI tutor / subagent *runtime* di dalam app. Subagent di plan ini
  hanya pola kerja pengembangan (§12), bukan fitur produk.
- Tidak ada question type baru, assessment type baru, atau dataset file baru
  kecuali diputuskan lewat decision gate (§13) dan dikerjakan sebagai batch
  skema/tooling terpisah lebih dulu (§14).
- Tidak ada lesson baru secara default. Menambah lesson berarti: entri
  `src/data/lessons-meta.json`, entri `src/data/curriculum/path.json`
  (wajib 1:1 dengan `pathPosition`, validator `scripts/validate-content.ts:224-232`),
  dan — bila `hasEvaluation: true` — assessment `PRAC-` + `EVAL-` dengan
  ≥5 soal scorable di `EVAL-` (validator `:361-372`). Biaya ini harus
  disetujui eksplisit per lesson (decision D-09).
- Materi N4 (pasif, kausatif, 〜やすい/にくい, dll.) **tidak** masuk jalur inti
  N5. Yang ambigu klasifikasinya hanya boleh masuk sebagai track "Bridge"
  (§8.4) setelah klasifikasi tercatat.

---

## 1. Fakta baseline (terverifikasi 2026-12-14)

### 1.1 Hitungan resmi (sumber: `audit/build-expectations.json`, lolos validator)

| Entitas | Jumlah | File |
|---|---:|---|
| Modul / Unit / Lesson | 6 / 50 / 128 | `src/data/curriculum/*.json`, `lessons-meta.json` |
| Lesson blocks | 889 | `src/data/lessons/<area>/*.json` |
| Prerequisites | 120 | lesson files |
| Kana | 220 (104 hiragana + 116 katakana) | `datasets/writing-system/hiragana.json`, `katakana.json` |
| Kosakata | 733 (VOC-001..VOC-733) | `datasets/vocabulary/vocabulary.json` |
| Kanji | 135 (KAN-001..KAN-135) | `datasets/kanji/kanji.json` |
| Pola grammar | 61 (GRA-001..GRA-061) | `datasets/grammar/grammar-patterns.json` |
| Contoh grammar | 86 | `datasets/grammar/grammar-examples.json` |
| Soal | 1.809 | `datasets/questions/questions-module-01..06.json` |
| Assessment | 278 | `datasets/examinations/*.json` (8 file, lihat §3.5) |
| Reading passages | 45 (RDG-001..RDG-045) | `datasets/questions/reading-passages.json` |
| Listening scripts | 27 (LST-001..LST-027) | `datasets/questions/listening-scripts.json` |
| Content sources | 7 (SRC-001..SRC-007) | `references/source-list.json` |

Lesson per area: writing_system 22, vocabulary 46, grammar 24, kanji 20,
reading 6, listening 6, jlpt_preparation 4.

### 1.2 Distribusi soal (hitung ulang dari 6 file `questions-module-0N.json`)

Per file: M1=218, M2=909, M3=210, M4=166, M5=195, M6=111.
Prefix `contentKey` teramati per file: `QST-WS` (M1), `QST-VOC` (M2),
`QST-GRA` (M3), `QST-KAN` (M4), `QST-RL` (M5), `QST-JLP` (M6);
nomor maksimum baseline: WS-218, VOC-909, GRA-210, KAN-166, RL-195, JLP-111.
**Eksekutor wajib menghitung ulang maksimum + celah nomor sebelum assign
range ID baru** — angka di atas hanya snapshot baseline.

Per `questionType` (12 tipe, semua wajib terwakili — validator `:325-327`):

| Tipe | Jumlah | Tipe | Jumlah |
|---|---:|---|---:|
| flashcard | 833 | true_false | 102 |
| multiple_choice | 167 | typing_answer | 80 |
| reading_comprehension | 157 | character_recognition | 73 |
| fill_in_blank | 127 | vocabulary_recall | 72 |
| listening_comprehension | 72 | matching | 40 |
| reading | 46 | sentence_arrangement | 40 |

Per `difficulty` (mentah, **termasuk flashcard**): easy 1.351, medium 440,
hard 18. Baseline scorable-only (tanpa flashcard) belum pernah dihitung —
Fase 0 wajib menghasilkan angka ini sebelum target difficulty dikunci (§15).

Semua 1.809 soal berstatus `published` (validator mewajibkan
`status === 'published'` untuk soal yang sudah ada di `src/data/`, `:298-300`).
Artinya status review/QC **tidak boleh disimpan di dataset**; state QC hidup
di fragment temp di luar repo (§12), merge hanya untuk yang sudah published.

### 1.3 Distribusi konten lain (hitung ulang)

- **Grammar examples per pola:** 36 pola punya 1 contoh
  (GRA-003, GRA-005 s/d GRA-039), 25 pola punya 2 contoh. Tidak ada pola
  dengan 0 contoh. Total 86.
- **Reading `passageType`:** notice 14, sentences 8, words 5, dialogue 5,
  paragraph 5, diary 5, email 2, announcement 1. Soal per teks:
  1 soal ×6 teks, 2 ×6, 3 ×21, 4 ×12.
- **Listening:** 27/27 `audioStatus: available` + MP3 ada di
  `public/audio/listening/LST-001.mp3` s/d `LST-027.mp3` (27 file).
  Soal per script: 2 soal ×15 script, 3 soal ×12 script.
- **Simulasi:** 3 simulasi × 40 soal (16/10/7/7 per section), menit section
  11/13/16/10 (total 50). Total slot 120, unik 115 — ID yang dipakai ulang:
  `QST-JLP-0036`, `QST-JLP-0073`, `QST-JLP-0110`.
- **Vocab per `posCode`:** n 411, v 119, adj-i 58, exp 50, adv 28, adj-na 25,
  num 19, ctr 11, qw 8, pn 3, conj 1. Kategori teks bebas ada 35 nilai
  (banyak label pecahan/duplikat, mis. kategori 1–2 entri yang tumpang tindih
  dengan kategori besar).
- **Kata yang tidak pernah muncul di soal mana pun** (cek `word`+`kana`
  terhadap seluruh isi 6 file soal): VOC-078（一本）, VOC-098（十二月）,
  VOC-105（先月）, VOC-165（空港）, VOC-168（自転車）.
- **Demonstrativa:** `これ` dan `どれ` ada sebagai entri vocab; `それ` dan
  `あれ` **tidak ada** sebagai entri vocab (hanya muncul sebagai materi
  grammar GRA-005).
- **Counters:** baru 11 entri `posCode: ctr`, dan belum ada entri
  個・台・冊.
- **Kanji:** field `usageNote` terisi hanya 22/135. Schema kanji
  (`src/schemas/content.ts:120-150`) tidak punya field radikal/komponen.
  KAN-084「国」(grup "Sekolah dan bahasa", levelCode `L2`) yatim: contentKey
  dan karakternya tidak muncul di lesson mana pun.
- **Verbs:** dataset konjugasi `datasets/verbs/verbs-n5.json` berisi 83 verb
  (VERB-001..), dan merupakan subset penuh dari 119 vocab verb
  (sisa 36 verb vocab belum masuk trainer). Dataset ini diimpor langsung
  oleh `src/pages/ConjugationPage.tsx` dan **tidak** divalidasi schema,
  tetapi tetap ter-hash di manifest. Service: `src/services/VerbConjugation.ts`
  (`VerbGroup 'ichidan'|'godan'|'irregular'`, `conjugate()`).
- **Pola yang terbukti absen** dari `grammar-patterns.json` (pencarian string
  pada seluruh field dataset, hasil 0): `とき`, `てみる`, `だれも`, `誰も`,
  `方`. Daftar ini kandidat, bukan keputusan klasifikasi — lihat §8.2.
- **Sumber:** ketujuh SRC di `references/source-list.json`
  (Irodori, Minato, Tae Kim, Jisho, daftar N5 umum, situs resmi JLPT,
  NHK Easy) berstatus `verificationStatus: unverified` semua.
  **Tidak ada klaim di plan ini yang boleh menyebut sumber "terverifikasi"
  sebelum Fase 0/1 mengubah statusnya berdasarkan pemeriksaan nyata.**

---

## 2. Defect & gap yang menjadi scope plan

| # | Temuan | Bukti | Ditutup di |
|---|---|---|---|
| G-01 | KAN-084 yatim, tidak ter-link ke lesson | §1.3 | Fase 0 |
| G-02 | Instruksi simulasi usang: "audio belum tersedia", padahal 27 MP3 `available` | `simulations-n5.json` field `instructions` SIM-001..003 | Fase 0 |
| G-03 | Reuse soal antar-simulasi (120 slot / 115 unik) | §1.3 | Fase 0 (gate) + Fase 5 |
| G-04 | 36 pola grammar hanya 1 contoh | §1.3 | Fase 2.1 |
| G-05 | Pola klasik N5 absen sebagai pola tersendiri | §1.3 (kandidat) | Fase 2.2 |
| G-06 | 4 pola berlabel "pengantar" (GRA-028, GRA-032, GRA-038, GRA-039) | nama pola di dataset | Fase 2.4 |
| G-07 | Flashcard 46% soal, MC hanya 167, hard 18 (1%) | §1.2 | Fase 3 |
| G-08 | 5 vocab tidak pernah muncul di soal | §1.3 | Fase 1/3 |
| G-09 | それ/あれ belum entri vocab; set kata ganti & counters tipis | §1.3 | Fase 1 |
| G-10 | Kategori vocab terfragmentasi (35 label) | §1.3 | Fase 0 (peta) + Fase 1 (penegakan) |
| G-11 | Trainer konjugasi: 83/119 verb; kata sifat belum ada | §1.3 | Fase 1.4 |
| G-12 | Reading berat di notice (14/45), tipis di email/announcement | §1.3 | Fase 4.1 |
| G-13 | Listening: 15 script hanya 2 soal; belum ada tipe dictation angka & inferensi gaya ujian | §1.3 | Fase 4.2 |
| G-14 | Simulasi 3×40 soal, 50 menit, bukan full-length; reuse ID | §1.3 | Fase 5 |
| G-15 | Kanji: `usageNote` 22/135, tidak ada radikal/komponen | §1.3 | Fase 6.1 |
| G-16 | Tidak ada pitch accent di vocab (schema tidak punya field) | `VocabularyEntrySchema:97-118` | Keputusan D-01 → Fase 1 |
| G-17 | Semua SRC `unverified` | `source-list.json` | Fase 0/1 (verifikasi nyata) |

---

## 3. Aturan main teknis (dari validator & schema — jangan dilanggar)

### 3.1 Alur edit konten apa pun di `src/data/**/*.json`

Urutan wajib (ringkasan `AGENTS.md` §Editing learning content):

1. Ubah entri → hitung ulang `contentHash` entri yang disentuh. Rumus:
   `sha256(JSON.stringify(entry tanpa field contentHash))`, hex lowercase
   (validator `:25-28,56-67`). **Hitung di Node/JS**, key order sama persis
   dengan urutan field di file. Jangan pakai `json.dumps` Python default
   (spacing & urutan bisa beda → hash meleset). Pengecualian terverifikasi:
   `GrammarExample` tidak punya field `contentHash` sama sekali di schema
   (`:184-193`) dan tidak masuk daftar assert hash (validator `:154-166`).
2. Bila jumlah entitas berubah, update `audit/build-expectations.json`
   (`expected_build_counts`) **sesuai hitungan ulang dari data**, bukan
   increment manual. Validator menegakkan angka persis (`:374-379` dst).
3. Bila lesson berubah, sinkronkan `src/data/lessons-meta.json`: isinya
   persis lesson penuh dikurangi `blocks` dan `contentHash`, untuk 128
   lesson. **Tidak ada generator script** — Fase 0 membuat script sinkron
   khusus (§4, S-5) dan membuktikannya identik sebelum dipakai produksi;
   validator **tidak** mengecek file ini, jadi meta basi = judul/metadata
   salah diam-diam di UI.
4. Jalankan `npm run content:manifest` (regenerasi `src/data/manifest.json`;
   file JSON di-`walk` semua oleh validator `:74-86`, hash dinormalisasi
   CRLF→LF, urut code-point; jaga file tetap LF sesuai `.gitattributes`),
   lalu `npm run content:validate`. Melewati langkah ini membuat `build`
   gagal di `prebuild`.
5. Listening script: wajib MP3 di `public/audio/listening/<contentKey>.mp3`
   + entri `public/audio/manifest.json` (bytes + sha256 cocok) — ditegakkan
   validator DATA-012 (`:265-291`). Generate via `py scripts/generate-audio.py`
   (butuh paket `edge_tts` + internet; voice default
   `ja-JP-NanamiNeural`, rate default `-5%` — lihat header script).
   Reading passage wajib `audioPath: null` (`:248-258`).
6. Stroke-order hanya lewat `py scripts/generate-stroke-order.py`
   (KanjiVG, pin SHA terkunci di script). Plan ini tidak menyentuh
   stroke-order.

### 3.2 Schema yang mengikat authoring (semua di `src/schemas/content.ts`)

- `LevelCode`: lesson `L0|L1|L2|L3` (`:3`); vocab & grammar hanya `L1|L2|L3`
  (`:108,174`). Track Bridge **tidak bisa** memakai kode baru tanpa ubah
  schema (keputusan D-03).
- `QuestionType`: tepat 12 nilai (`:15-28`), tidak ada tipe lain tanpa
  perubahan schema + UI presenter + validator + test.
- `AssessmentType`: `lesson_practice|lesson_evaluation|module_exam|
  practice_set|simulation` (`:30-36`). Placement test butuh keputusan
  (D-05).
- `QuestionSchema` (`:195-214`): `options`/`context`/`correctAnswer` bentuknya
  per tipe — yang ditegakkan validator: `matching` wajib
  `options.left/right` array + `correctAnswer` object (`:310-318`);
  `sentence_arrangement` wajib `options` & `correctAnswer` array (`:319-323`);
  `isScorable === (questionType !== 'flashcard')` (`:301-303`);
  `explanation` wajib string non-kosong; `difficulty` ∈ easy|medium|hard.
  Bentuk `options`/`correctAnswer` untuk tipe lain **harus dibaca dari
  contoh nyata di dataset + `QuestionPresenter`** sebelum authoring
  (tugas inspeksi per tipe, Fase 3.0) — jangan mengarang format dari tebakan.
- `VocabularyEntrySchema` (`:97-118`): 19 field, `kanjiForm` null bila tak ada
  CJK (validator DATA-005 `:235-239`), `verbGroup` ∈ '1'|'2'|'3' atau null,
  `posCode` free-string di schema (daftar kanonik dipelihara plan ini, §7.2,
  karena UI search/grouping bergantung padanya).
- `GrammarPatternSchema` (`:169-182`): 12 field termasuk `commonMistakes`
  array dan `focusParticle` nullable. `GrammarExampleSchema` (`:184-193`):
  8 field, tanpa hash.
- `PassageSchema` (`:243-272`): `lines[]` = speaker(nullable)/japanese/
  reading/romaji/translationId; `vocabulary[]` word/reading/meaningId;
  `kind` ∈ reading|listening; `audioStatus` ∈ none|script_only|available
  tetapi untuk listening validator efektif mewajibkan `available` (§3.1.5).
- `LessonContentLinkSchema` (`:56-59`): targetType ∈ kana|vocabulary|kanji|
  grammar — hanya keempat ini yang bisa di-link dari lesson. Linking vocab
  baru ke lesson = tambah `contentLinks` + materi lesson (§7.4).
- `ContentSourceSchema` (`:274-279`): `verificationStatus` ∈
  unverified|verified. Mengubah ke `verified` butuh bukti pemeriksaan
  yang dicatat (tanggal, URL/dokumen, oleh siapa) di commit message /
  laporan batch — bukan sekadar niat.

### 3.3 Registry & loading

Satu-satunya lapisan akses konten: `src/content/contentRegistry.ts`.
Dataset reference (vocab/kanji/kana/grammar) dan soal/passage/assessment
di-**lazy-load** ke array mutable yang mulai kosong; caller wajib `await`
loader (`loadVocabulary()`, `loadQuestionsForModules()`, dll.) sebelum
getter sinkron dipakai. **Batch konten tidak boleh** menambah static import
dataset baru ke jalur eager — itu merusak chunk split dan budget bundle
(`npm run bundle:check`, entry utama ≤200 KB gzip). File dataset baru apa
pun wajib didaftarkan di loader registry **dan** di daftar parse validator
(validator meng-hardcode daftar file di `:106-152`: 6 file soal, 8 file
examination) — menambah file tanpa mendaftarkan keduanya = konten tidak
tervalidasi dan tidak termuat.

### 3.4 Gate per batch (urutan CI, dari `AGENTS.md` + `.github/workflows/ci.yml`)

```bash
npm run content:validate   # wajib PALING AKHIR workflow konten, dan pertama di gate
npm run typecheck          # tsc --noEmit (terpisah dari lint!)
npm run lint               # ESLint; baseline sehat = 0 error, ~21 warning disengaja
npm test                   # node:test via tsx — hanya services + theme tests
npm run test:component     # tsx --test komponen (jsdom), tidak termasuk npm test
npm run build              # prebuild menjalankan content:validate lagi
npm run bundle:check       # entry utama ≤200 KB gzip
npx playwright test e2e/<spesifik>.spec.ts   # hanya spec area yang disentuh
```

Perubahan konten murni pun harus lolos typecheck+lint+test karena file
JSON diimpor sebagai module. Spec e2e yang ada (22 file di `e2e/`):
a11y, attempt-compact, audio, cheat-sheet, conjugation, device-smoke,
dictation, lesson-trace-nav, mistakes, mobile-simplicity, persistence,
pwa, reading-gloss, result-actions, save-sentence, scroll, simulator,
stats, stroke-tracer, target, tracer-touch, writing-level,
writing-progress. Pemetaan fase→spec wajib ada di §15.3.

### 3.5 Inventaris file yang boleh disentuh per jenis konten

| Jenis | File dataset | File assessment terkait |
|---|---|---|
| Soal modul 1 | `questions/questions-module-01.json` (prefix QST-WS) | `examinations/exm-module-01.json`, PRAC/EVAL di `lesson-practice-eval.json` |
| Soal modul 2 | `questions-module-02.json` (QST-VOC) | `exm-module-02.json` |
| Soal modul 3 | `questions-module-03.json` (QST-GRA) | `exm-module-03.json` |
| Soal modul 4 | `questions-module-04.json` (QST-KAN) | `exm-module-04.json` |
| Soal modul 5 | `questions-module-05.json` (QST-RL) | `exm-module-05.json` |
| Soal modul 6 | `questions-module-06.json` (QST-JLP) | `simulations-n5.json`, `practice-sets.json` |

Assessment per lesson (`PRAC-<lessonId>`, `EVAL-<lessonId>`) tinggal di
`lesson-practice-eval.json` (238 assessment pada baseline). Simulator
menarik soal lintas modul: `loadQuestionsForAssessment` memuat semua modul
untuk `simulation` (registry `:229`) — pool simulasi boleh berisi soal dari
file modul mana pun, tetapi **ID unik lintas simulasi** tetap kebijakan plan
ini (G-03), bukan batasan teknis.

---

## 4. Target akhir (minimum, terukur)

Target = angka terendah yang boleh diklaim "OP selesai". Bila realisasi
melebihi target, angka final dicatat dari hitung ulang — plan tidak
diubah retroaktif.

| Aspek | Sekarang | Target minimum | Delta minimum |
|---|---:|---:|---:|
| Kosakata | 733 | ≥900 | ≥167 |
| Pola grammar inti | 61 | ≥72 pola inti | ≥11 (termasuk hasil split §8.3) |
| Contoh grammar | 86 | ≥4 per pola inti (formula, bukan angka absolut) | ≥202 pada 72 pola |
| Kanji | 135 | 135 (tidak ditambah; didalamkan) | field baru terisi 135/135 |
| `usageNote` kanji terisi | 22 | 135 | 113 |
| Soal total | 1.809 | ≥2.600 (lantai, bukan langit-langit) | ≥791 |
| Reading passages | 45 | ≥75 | ≥30 |
| Listening scripts | 27 | ≥52 | ≥25 |
| Simulasi | 3 × 40, 5 slot reuse | 5 simulasi, 0 reuse | +2 simulasi baru |
| Verb di trainer | 83 | 119 (semua vocab verb) | 36 |
| Kata sifat di trainer | 0 dataset | 83 entri (58 adj-i + 25 adj-na baseline; hitung ulang saat eksekusi) | dataset baru |

Minimum per tipe soal (target absolut, bukan delta):

| Tipe | Sekarang | Target | Catatan delta |
|---|---:|---:|---|
| multiple_choice | 167 | ≥450 | +283 |
| fill_in_blank | 127 | ≥250 | +123 |
| sentence_arrangement | 40 | ≥110 | +70, mayoritas hasil generate deterministik |
| matching | 40 | ≥100 | +60 |
| listening_comprehension | 72 | ≥156 **dan** ≥3 per script | +25 script×3=75, backfill 15 script×1=15 |
| reading_comprehension | 157 | ≥247 **dan** ≥2 per teks lama, ≥3 per teks baru | +30×3=90, backfill teks 1-soal = +12 |
| character_recognition | 73 | ≥150 | ≈ +77 (drill baca-kanji) |
| typing_answer | 80 | ≥130 | +50 (produksi konjugasi) |
| vocabulary_recall | 72 | ≥122 | +50 |
| true_false | 102 | ≥132, rasio benar/salah seimbang 40–60% | +30, nilai salah via antonim/tetangga makna |
| reading | 46 | ≥46 (tidak turun) | soal pendamping teks baru memakai `reading_comprehension` |
| flashcard | 833 | tidak ada target naik; proporsi dari total harus <40% | naik hanya seperlunya untuk vocab baru per lesson (PRAC), ±1 per entri baru |

Difficulty: target dihitung atas **soal scorable saja** (bukan mentah):
`hard` 10–15% dari scorable, `easy` ≤45% dari scorable. Angka baseline
scorable-only dihasilkan Fase 0; bila baseline ternyata sudah memenuhi,
target tidak diturunkan — gate-nya tetap "tidak boleh menurun".

Pitch accent (bila D-01 disetujui): entri baru 100% terisi; backfill entri
lama ≥95% terisi sebelum klaim "OP" — atau waiver tertulis di decision log
dengan alasan (§13).

---

## 5. Fase 0 — Hygiene & instrumentasi (batch B0)

Tujuan: perbaiki defect murah dulu, dan pasang alat ukur supaya fase
berikutnya tidak berjalan dari ingatan.

### B0.1 — Link KAN-084「国」ke lesson

- [ ] Temukan lesson kanji yang memuat grup "Sekolah dan bahasa"
      (cari `groupName` yang sama pada entri KAN lain, lalu lacak
      `contentLinks` targetType `kanji` di `src/data/lessons/kanji/*.json`).
- [ ] Tambah KAN-084 ke `contentLinks` lesson tsb + blok `main_material`
      lesson tsb mengikuti format blok yang sudah ada di file itu
      (baca 1 lesson kanji utuh sebagai contoh pola — jangan mengarang
      struktur payload blok).
- [ ] Sinkronkan `lessons-meta.json` (via script S-5), regen hash lesson
      (hash dihitung atas lesson penuh **termasuk** blocks, tanpa
      `contentHash`), `content:manifest`, `content:validate`.
- Selesai bila: pencarian `KAN-084` muncul di ≥1 lesson file dan
  `lessons-meta.json`; validate PASS; tidak ada count berubah
  (build-expectations tidak disentuh).

### B0.2 — Perbaiki instruksi simulasi yang usang (G-02)

- [ ] Di `simulations-n5.json`, ganti kalimat "Bagian menyimak (聴解)
      menggunakan naskah karena audio belum tersedia di dataset" pada
      SIM-001..003 dengan teks yang sesuai fakta: 聴解 memakai audio MP3;
      perilaku fallback TTS browser disebut hanya bila memang masih
      perilaku app (verifikasi di komponen pemutar, jangan berasumsi).
- [ ] Re-hash ketiga entri, manifest, validate, `npx playwright test
      e2e/simulator.spec.ts e2e/audio.spec.ts`.
- Selesai bila: tidak ada string "audio belum tersedia" di `src/data`.

### B0.3 — Coverage script (alat ukur, bukan validator)

Buat `scripts/check-op-coverage.mjs` (baru, di luar `src/data`) yang
membaca dataset existing dan mencetak JSON ke stdout:

- hitungan per entitas (harus sama dengan `audit/build-expectations.json`
  pada baseline; bila beda → STOP, ada drift yang harus dijelaskan dulu)
- vocab: per kategori & posCode, jumlah tak ter-link ke lesson
  (cek `contentLinks`), jumlah tak muncul di soal mana pun,
  jumlah tanpa contoh
- grammar: contoh per pola (min/median), pola tanpa soal terhubung
  (via lessonId→lesson→contentLinks→grammar, atau via assessment terkait —
  metode dipilih & didokumentasikan di header script)
- kanji: terisi `usageNote`, yatim dari lesson (metode B0.1: key tidak
  muncul di lesson mana pun)
- soal: per tipe × difficulty mentah **dan scorable-only**, per modul file,
  per lesson (PRAC flashcard count)
- passage: soal per teks/script (min, daftar yang di bawah ambang §4)
- simulasi: slot vs unik, ID reuse, soal per section, menit per section
- verbs: vocab verb vs isi `verbs-n5.json` (selisih dua arah)

- [ ] Script jalan di Node tanpa dependency baru; output baseline disimpan
      ke `audit/op-baseline.json` (snapshot commit B0, bukan file hidup).
- Selesai bila: `node scripts/check-op-coverage.mjs` mereproduksi semua
  angka §1 plan ini (selisih apa pun = temuan baru yang dicatat, plan
  diamendemen sebelum lanjut).

### B0.4 — Peta taksonomi kategori vocab (G-10) — dokumen, bukan edit data

- [ ] Tulis `audit/op-vocab-taxonomy.md`: peta 35 kategori baseline →
      ±12 kategori kanonik yang diusulkan (nama Indonesia, definisi 1
      baris, contoh 3 entri HEAD), termasuk keputusan untuk label
      pecahan 1–2 entri (gabung ke mana).
- [ ] Peta ini **disetujui owner** sebelum Fase 1 menulis kategori apa pun.
      Migrasi kategori entri lama dikerjakan di Fase 1.0 sebagai batch
      tersendiri (mass-edit + re-hash semua yang disentuh), tidak dicampur
      dengan authoring entri baru.

### B0.5 — Verifikasi sumber untuk SRC-005 & SRC-006 (G-17, prasyarat Fase 1 & 5)

- [ ] SRC-005 (daftar kosakata/kanji N5 umum): hasilkan diff list mentah
      (sumber eksternal yang dipilih dicatat URL + tanggal akses +
      lisensinya) terhadap 733 vocab + 135 kanji existing → artefak
      `audit/op-source-n5-diff.json` (format di §7.1). Sumber yang
      lisensinya melarang redistribusi tidak boleh disalin mentah ke repo;
      yang dipakai hanya daftar kata (fakta) + authoring orisinal.
- [ ] SRC-006 (situs resmi JLPT): catat format resmi N5 terkini (bagian,
      jumlah soal per bagian, durasi, skor/batas lulus bila diterbitkan)
      → `audit/op-jlpt-n5-format.md` dengan URL + tanggal. **Angka format
      ujian tidak boleh diambil dari ingatan siapa pun** — Fase 5 membaca
      file ini, bukan §1.3.
- [ ] Ubah `verificationStatus` hanya untuk SRC yang benar-benar sudah
      diperiksa, di batch terpisah dari batch konten; SRC lain tetap
      `unverified` dan plan tidak mengklaim sebaliknya.

Gate Fase 0: §3.4 penuh + `e2e/simulator.spec.ts`, `e2e/audio.spec.ts`,
`e2e/reading-gloss.spec.ts`. Commit per sub-batch (B0.1, B0.2, B0.5
terpisah; B0.3/B0.4 artefak non-data boleh digabung dengan B0.1).

---

## 6. Fase 0.5 — Keputusan skema & tooling (batch S, sebelum authoring massal)

Setiap item S di bawah adalah commit terpisah berisi kode+test, **tanpa**
perubahan data konten massal. Tidak ada fase konten yang bergantung pada
S yang belum selesai.

### S-1 — Script sinkronisasi `lessons-meta.json`

- [ ] `scripts/sync-lessons-meta.mjs`: untuk 128 lesson, baca
      `src/data/lessons/<area>/<id>.json`, hasilkan meta = salinan lesson
      tanpa `blocks` & `contentHash`, tulis ke `lessons-meta.json`
      (LF, urutan entri mengikuti file existing), lalu **assert** tidak ada
      field hilang/lebih selain dua field itu.
- [ ] Mode `--check`: hanya membandingkan, exit non-zero bila beda.
      Jalankan `--check` pada baseline commit **sebelum** dipakai menulis:
      bila baseline sudah tidak sinkron, STOP dan laporkan daftar
      ketidakcocokannya — jangan diam-diam "memperbaiki" baseline lewat
      script ini di commit yang sama.
- [ ] Uji: ubah satu judul lesson di temp copy → `--check` gagal tepat
      pada lesson itu; sinkron → `--check` lolos.

### S-2 — Field pitch accent (tergantung D-01)

- [ ] Tambah field opsional di `VocabularyEntrySchema` dan tipe di
      `src/types/content.ts` (desain nilai mengikuti D-01; contoh bentuk:
      `pitchAccent: z.number().int().nullable().optional()` di interim,
      dikeraskan belakangan setelah backfill).
- [ ] UI menampilkan aksen hanya bila terisi (komponen kamus/detail vocab);
      entri tanpa aksen tidak berubah tampilannya.
- [ ] Test: unit untuk formatter tampilan aksen; e2e kamus tidak regresi
      (`e2e/reading-gloss.spec.ts` sebagai jaring terdekat + spec kamus
      yang relevan bila ada).
- [ ] Skema dikeraskan (wajib terisi, nullable hanya untuk kasus
      tak-beraksen yang memang valid) **hanya** di batch setelah backfill
      mencapai ambang §4 — batch itu juga yang menaikkan gate validator.

### S-3 — Field radikal kanji (tergantung D-02)

- [ ] Tambah `radical` (+ opsional `radicalReading`) ke `KanjiEntrySchema`
      & tipe, interim opsional seperti S-2.
- [ ] Bila UI menampilkan radikal, test tampilannya; pencarian dictionary
      berdasarkan radikal hanya bila D-02 menyetujuinya (scope tambahan,
      bukan bawaan).

### S-4 — Penanda Bridge (tergantung D-03)

Pilih salah satu, catat di decision log, baru implementasi:

- **Opsi A (disarankan):** tanpa field baru — pola Bridge dibedakan lewat
  `status`? Tidak bisa: status pola dipaksa `'published'` oleh schema.
  Opsi A yang valid: pakai `levelCode` existing tertinggi (`L3`) + penanda
  tekstual di `name`/`notes`, dan gating UI berdasarkan daftar contentKey
  Bridge yang dipelihara di kode (bukan data). Konsekuensi: daftar itu
  harus dirawat manual; coverage script memeriksa konsistensinya.
- **Opsi B:** field boolean baru `isBridge` di `GrammarPatternSchema`
  (+ tipe, + validator ringan), UI mengunci pola Bridge sampai modul N5
  inti selesai (definisi "selesai" harus operasional: mis. semua lesson
  MOD-001..005 `hasEvaluation` lulus EVAL ≥ ambang, atau progress
  manual — dipilih di D-03).
- Opsi C (kode level baru, mis. `'BR'`) ditolak kecuali ada alasan UI
  yang kuat: menyentuh enum di banyak tempat dan berisiko pada kode yang
  mengasumsikan L0–L3.

### S-5 — Kurung target & gate baru

- [ ] `audit/op-targets.json`: angka §4 dalam format yang bisa dibaca
      `check-op-coverage.mjs --targets` dan gagal bila minimum tidak
      tercapai. File ini bukan pengganti `build-expectations.json`
      (yang menegakkan angka persis); keduanya hidup berdampingan.
- [ ] Validator ditambah **hanya** gate struktural baru yang sudah
      disepakati per fase (mis. "setiap pola grammar ≥1 contoh" sudah
      implisit tidak ditegakkan sekarang — penegakan ≥4 contoh dilakukan
      di batch penutup Fase 2, bukan di awal, supaya batch intermediary
      tetap bisa commit).
- [ ] CI: tidak ada perubahan workflow oleh plan ini kecuali penambahan
      `check-op-coverage.mjs --targets` sebagai step non-blocking sampai
      target tercapai, lalu blocking — perubahan CI adalah keputusan
      terpisah (D-10).

---

## 7. Fase 1 — Kosakata (MOD-002)

### 7.1 Sumber & metode diff (anti-halu)

1. Sumber satu-satunya untuk *daftar kata target*: hasil B0.5
   (`audit/op-source-n5-diff.json`). Format per item:
   `{word, kana, romaji?, meaningIdDariSumber?, sourceRef, inCurrentVocab,
   inCurrentKanji, decision: 'add'|'skip', skipReason?}`.
   `decision` diisi manusia/supervisor, bukan subagent.
2. Normalisasi pencocokan: cocokkan pada (`kanjiForm` bila ada, else `kana`)
   yang dinormalisasi (trim, NFKC). Varian yang sama kata-nya dengan beda
   kategori TIDAK dibuat entri baru.
3. Urutan authoring: (a) set konkret yang terbukti hilang (§1.3: それ・あれ,
   kata ganti, counters), (b) kategori tipis (pekerjaan, hobi, warna,
   anggota keluarga, mata pelajaran), (c) sisa daftar diff terurut
   frekuensi sumber.
4. Alasan skip dicatat per item (`skipReason`: di luar N5 menurut sumber,
   duplikat varian, kata terlalu spesifik, dst). Item `add` yang belum
   diauthoring pada akhir fase = temuan terbuka, bukan diam-diam hilang.

### 7.2 Spesifikasi entri baru (per field, mengikuti `VocabularyEntrySchema`)

| Field | Aturan authoring |
|---|---|
| `contentKey` | Dari range yang di-assign supervisor (§12), mulai VOC-734 |
| `word` | Bentuk kanji umum bila ada, else kana. Konsisten dengan `kanjiForm` |
| `kanjiForm` | String CJK atau `null` (validator DATA-005). Wajib CJK bila word mengandung kanji |
| `kana` | Bacaan lengkap hiragana |
| `romaji` | Hepburn termodifikasi mengikuti konvensi dataset existing (ō/ū untuk vokal panjang, macron konsisten — ambil 5 contoh existing sebagai acuan gaya sebelum menulis) |
| `meaningId` | Bahasa Indonesia, tanpa kurung penjelasan berlebihan; gaya mengikuti entri existing sekategori |
| `posCode`/`posLabel` | Dari daftar kanonik existing: `n` kata benda, `v` kata kerja, `adj-i`, `adj-na`, `exp` ungkapan, `adv` kata keterangan, `num` angka, `ctr` kata bantu bilangan, `qw` kata tanya, `pn` kata ganti, `conj` kata hubung. Kode baru = keputusan supervisor + dicatat; jangan improvisasi |
| `verbGroup` | `'1'|'2'|'3'` untuk kata kerja (godan/ichidan/irreg — petakan dari konvensi dataset existing, verifikasi dari minimal 3 entri verb existing), `null` untuk non-verb |
| `category` | **Hanya** kategori kanonik hasil B0.4. Kategori baru di luar peta = pelanggaran batch |
| `levelCode` | L1/L2/L3 mengikuti lesson tempat entri di-link (§7.4), bukan tebakan |
| `exampleJp`/`exampleReading`/`exampleRomaji`/`exampleTranslationId` | Kalimat contoh N5 sederhana memakai kosakata yang wajar untuk levelnya; reading per frasa dengan spasi mengikuti konvensi existing; romaji mengikuti `romaji` entri |
| `usageNote` | `null` kecuali ada jebakan nyata (register, kolokasi, kerancuan) — 1 kalimat |
| `reviewNote` | `null` kecuali catatan review internal yang memang perlu disimpan |
| `searchText` | Format mengikuti pola existing: `word  kana  romaji-tanpa-macron?  meaningId  category` — **wajib membaca 3 entri existing utuh** dan meniru pola persisnya sebelum menulis batch pertama |
| `pitchAccent` | Bila D-01/S-2 aktif: wajib terisi untuk entri baru |
| `status` | `published` saat merge (fragment boleh draft, dataset tidak) |

### 7.3 Batch sets (urutan authoring, bukan janji tanggal)

- **B1.1 Set konkret hilang**: それ・あれ・kata ganti lengkap
  （私たち・彼・彼女・みんな, pola だれか/何か/だれも/何も sebagai entri
  atau dekat, sesuai keputusan B1.1 — dicatat), counters lengkap
  （個・本・台・冊・枚・匹・階・名・人 + bacaan tak beraturan utamanya).
- **B1.2 Kategori tipis**: pekerjaan, hobi, warna, keluarga, sekolah —
  isi dari diff list §7.1 kategori terkait.
- **B1.3 Migrasi kategori lama (G-10)**: mass-edit `category` 733 entri
  lama sesuai peta B0.4. Ini batch tersendiri (diff besar, nilai konten
  nol) — re-hash semua yang disentuh, coverage script membuktikan nol
  kategori non-kanonik tersisa.
- **B1.4 Sisa diff list**: authoring sisanya per kategori sampai
  `decision: 'add'` habis atau menyisakan daftar terbuka yang disetujui.
- **B1.5 Pitch backfill** (bila D-01): pilot 100 entri → ukur throughput →
  estimasi total → batch per 150–200 entri sampai ≥95% atau waiver D-01.
- **B1.6 Trainer konjugasi (G-11)**:
  - [ ] Tambah 36 verb vocab yang belum ada ke `verbs-n5.json`
        (VERB-084 dst; format entri meniru yang ada: contentKey, word,
        reading, meaningId, group, status, contentHash).
  - [ ] Dataset kata sifat baru: file & bentuk mengikuti pola
        `verbs-n5.json`, tetapi **file baru wajib** terdaftar di
        manifest (otomatis oleh walk validator) dan importer-nya
        (`ConjugationPage` saat ini mengimpor verbs langsung) — perluasan
        service `VerbConjugation.ts` harus digeneralisasi (mis. tipe
        `ConjugableWord` + fungsi bentuk kata sifat) dengan unit test
        tabel bentuk untuk adj-i & adj-na. Ini batch kode+data, bukan
        data murni; gate: `e2e/conjugation.spec.ts` + `npm test`.
  - [ ] Verifikasi cakupan: coverage script membuktikan
        `verbs-n5.json` ⊇ semua vocab `posCode: v`, dan dataset kata
        sifat ⊇ semua `adj-i`/`adj-na`.

### 7.4 Linking ke lesson (wajib, bukan opsional)

Setiap entri baru wajib, dalam batch yang sama:

1. Muncul di `contentLinks` lesson target (`targetType: 'vocabulary'`).
2. Muncul di blok materi lesson (`main_material` atau blok yang memang
   memuat daftar vocab di lesson itu — baca struktur lesson contoh dulu).
3. Punya 1 soal flashcard di assessment PRAC lesson tsb (ini yang membuat
   `getFlashcardQuestionsForLesson` menampilkannya), dengan `contentKey`
   dari prefix file modulnya (`QST-VOC-…` untuk MOD-002).
4. Meta lesson disinkronkan (S-1), hash lesson diregenerasi.

Lesson baru hanya bila kategori kanonik tidak muat di lesson existing —
keputusan D-09 per lesson, dengan biaya §0.

### 7.5 Kriteria selesai Fase 1

- [ ] `vocabulary_entries ≥ 900` di build-expectations (hasil hitung ulang)
- [ ] 0 entri `decision:'add'` tanpa authoring & tanpa waiver tercatat
- [ ] 0 kategori non-kanonik; 0 entri baru tak ter-link ke lesson
- [ ] 5 vocab baseline tanpa soal (G-08) kini muncul di ≥1 soal scorable
- [ ] Trainer mencakup 119 verb + semua kata sifat (coverage script)
- [ ] `npm run content:validate` PASS; gate §3.4 hijau;
      Playwright: spec kamus/dictionary + conjugation yang relevan

---

## 8. Fase 2 — Grammar (MOD-003)

### 8.1 Spesifikasi pola (mengikuti `GrammarPatternSchema`)

Contoh pola authoring mengikuti pola existing sekategori. Field wajib
ditulis manusia/fragment dengan sumber (§12 memuat `sourceRef` per item):
`name` (Indonesia, format judul mengikuti existing),
`structure` (pola formal, mis. `V-ない + なければならない`),
`functionText` (fungsi 1 kalimat), `levelCode` (L1–L3 mengikuti posisi
lesson), `explanation` (penjelasan Indonesia — panjang mengikuti pola
existing, bukan esai), `usageText` (kapan dipakai / nuansa),
`notes` (nullable), `commonMistakes` (array; minimal 1 untuk pola baru),
`focusParticle` (nullable).

### 8.2 Kandidat pola baru & klasifikasi (keputusan per item, bukan asumsi)

Setiap kandidat melewati tabel klasifikasi di laporan batch Fase 2.0:

| Kandidat | Bukti absen | Klasifikasi yang harus dibuktikan |
|---|---|---|
| 〜とき | 0 hit di §1.3 | Inti N5 di sumber? (cek 2 sumber syllabi) |
| 〜てみる | 0 hit | idem |
| Kata tanya + か / も〜ない（だれか・だれも〜ない) | 0 hit | idem |
| 〜方 | 0 hit | idem |
| 〜てもらう / 〜てくれる / 〜てあげる | belum dicek sebagai pola | Inti (Minna) vs Bridge — buktikan dari sumber |
| 〜てくる / 〜ていく | belum dicek | Umumnya lanjutan — default Bridge kecuali sumber membuktikan inti |
| 〜やすい / 〜にくい, pasif, kausatif | tidak ada di dataset | **Ditolak dari inti**; hanya masuk bila D-03 mengizinkan Bridge |

Hasil klasifikasi (inti/Bridge/tolak + sumber per item) disetujui sebelum
authoring. Target §4 (`≥72 pola inti`) dihitung dari daftar final ini;
bila kandidat inti tidak cukup untuk 72, selisihnya diambil dari split
§8.3 — bukan dengan menurunkan standar klasifikasi.

### 8.3 Split pola gabungan

Pola yang menggabungkan beberapa fungsi dalam satu entri (baseline yang
terbukti dari namanya: GRA-007 partikel の・も・は/が; klaster GRA-019/
GRA-020 bentuk-て) **tidak di-rename diam-diam**. Prosedur:

1. Inventaris semua referensi ke `contentKey` pola tsb:
   `grep -rn "GRA-007" src/data src/content src/pages src/services`
   (lesson contentLinks, contoh, soal via lesson, dst) — output inventaris
   dilampirkan di laporan batch.
2. Pola induk dipertahankan sebagai entri existing (contentKey lama tidak
   mati), sub-pola mendapat contentKey baru (GRA-062 dst) dengan
   `notes` yang merujuk pola induk; lesson ditautkan ulang secara eksplisit
   per referensi. Penghapusan contentKey lama hanya bila inventaris membuktikan
   nol referensi tersisa setelah migrasi — dan itu batch tersendiri.
3. Drill kontras wajib untuk pasangan: は vs が, に vs へ vs で —
   sebagai soal (Fase 3), bukan hanya teks penjelasan.

### 8.4 Pola "pengantar" → penuh / Bridge (G-06)

GRA-028（〜なければなりません), GRA-032（〜ば), GRA-038
（〜ようになります), GRA-039（〜ほうがいい): perlakukan sebagai kandidat
Bridge (§6 S-4) alih-alih inti N5 secara diam-diam.

- [ ] Naikkan menjadi pola penuh: explanation lengkap, ≥4 contoh
      (termasuk bentuk yang benar-benar dipakai ujian), `commonMistakes`
      terisi, ≥4 soal MC (Fase 3).
- [ ] Kata "pengantar" di nama hanya dihapus **setelah** paket lengkap tsb
      merge. Sebelum itu nama tidak diubah.
- [ ] Penanda Bridge mengikuti hasil D-03/S-4; coverage script
      memisahkan hitungan inti vs Bridge.

### 8.5 Pendalaman contoh (G-04) — dikerjakan sebelum pola baru

Urutan di dalam Fase 2: **(1)** tambah contoh untuk 36 pola 1-contoh,
**(2)** pola baru, **(3)** split, **(4)** Bridge. Alasan: contoh adalah
bahan bakar soal generate-deterministik Fase 3.

Spesifikasi `GrammarExample` (schema `:184-193`, tanpa hash):
`contentKey` pola `GRA-<nnn>-EX-<nnn>` dengan nomor urut per pola
(cek maksimum existing per pola sebelum assign), `grammarPatternId`,
`position` (1..n berurutan tanpa lompat — coverage script memeriksa),
`exampleType` (ikuti kosakata nilai existing: baca distinct values dulu;
nilai baru dicatat), `japanese`, `reading` (furigana per frasa mengikuti
konvensi existing), `romaji`, `translationId`.

Komposisi minimum 4 contoh per pola inti:
1 kalimat positif dasar, 1 negatif/lampau/pertanyaan (sesuai relevansi
pola), 1 dengan kosakata tema berbeda dari contoh existing (hindari
pengulangan stimulus yang sama persis), 1 yang "menyerupai soal" (konteks
mini: ada ので/から atau nama orang/waktu — gaya mengikuti contoh existing).
Variasi bentuk per pola didokumentasikan di laporan batch; duplikat
stimulus verbatim antar-contoh dalam satu pola ditolak supervisor.

### 8.6 Kriteria selesai Fase 2

- [ ] Pola inti ≥72; Bridge terpisah jelas hitungannya
- [ ] Setiap pola inti ≥4 contoh; setiap pola Bridge ≥4 contoh
- [ ] 0 pola dengan `commonMistakes` kosong (kecuali pola lama yang
      disetujui tertulis untuk tetap kosong — daftarnya di laporan)
- [ ] Inventaris referensi split (§8.3) terlampir; 0 referensi menggantung
- [ ] Gate §3.4 hijau; Playwright `e2e/reading-gloss.spec.ts` (render
      contoh) + spec grammar/dictionary yang relevan

---

## 9. Fase 3 — Soal format ujian (MOD-001..006)

### 9.0 Inspeksi format dulu (Fase 3.0, tugas terpisah sebelum authoring)

Untuk tiap `questionType`, baca: minimal 3 soal existing **utuh** dari
tipe tsb di dataset + kode presenter/grader yang menanganinya
(`src/components/QuestionPresenter*`, `src/services/GradingService.ts`,
`src/services/AttemptService.ts`) dan catat di `audit/op-question-formats.md`:

- bentuk `options`, `context`, `correctAnswer`, `acceptedAnswers`,
  `acceptedOrders` yang benar per tipe
- perilaku `romajiIsContent`
- cara explanation ditampilkan

Batch authoring yang menyimpang dari catatan ini ditolak — format tidak
pernah ditebak dari nama tipe.

### 9.1 Spesifikasi per tipe (yang ditegakkan validator ditandai ✔)

Umum semua tipe: `contentKey` dari range supervisor per prefix file modul
(§3.5); `lessonId` (nullable hanya bila memang lintas-lesson — default
terisi lesson anchor-nya); `assessmentSectionId` null kecuali soal memang
dibuat untuk section assessment tertentu; `passageId` wajib terisi & valid
untuk tipe berbasis passage (✔ validator `:307-309`); `difficulty` per
rubrik §9.3; `category` mengikuti kosakata kategori existing untuk tipe
tsb; `isScorable` otomatis = bukan flashcard (✔ `:301-303`); `status`
`published` saat merge; `explanation` bahasa Indonesia yang menjelaskan
*kenapa jawaban benar dan kenapa pengecoh salah* — bukan sekadar
mengulang kunci jawaban.

- **multiple_choice** ✔ bentuk options per §9.0: tepat satu jawaban benar;
  3 pengecoh dari kelas kata/semantik yang sama, panjang permukaan mirip,
  posisi kunci tersebar (jangan selalu opsi pertama — preseden QA:
  distribusi posisi kunci pernah timpang 455/455 dan diperbaiki).
- **fill_in_blank**: konteks kalimat dengan satu rumpang yang jawabannya
  tidak ambigu; `acceptedAnswers` memuat varian yang memang benar
  (baca §9.0 untuk formatnya), bukan varian asal.
- **sentence_arrangement** ✔ options & correctAnswer array: stimulus
  adalah kalimat dari `grammar-examples.json` (Fase 2) yang dipecah per
  bunsetsu dari field `reading`; pengecoh adalah token yang sama urutan
  salah. Generate deterministik dengan seed (§9.2).
- **matching** ✔ `options.left/right` array + `correctAnswer` object:
  pasangan kata↔arti atau pola↔fungsi dari dataset; sisi kanan diacak
  deterministik (seed tercatat).
- **true_false**: nilai salah harus falsifikasi makna (antonim/tetangga
  makna/kebalikan kondisi), bukan membalik label pada pernyataan yang
  sama — preseden sesi konten sebelumnya; rasio benar/salah akhir
  40–60% (§4).
- **character_recognition**: stimulus kanji/kana dengan target baca atau
  arti; pengecoh = bacaan kanji lain yang mirip (on/kun tertukar, kanji
  serupa) — untuk drill Fase 6.2 sekaligus.
- **vocabulary_recall / typing_answer**: target produksi; untuk typing,
  `acceptedAnswers` hanya memuat jawaban yang diterima grader nyata
  (verifikasi perilaku `GradingService` di §9.0, termasuk normalisasi
  kana/kanji).
- **reading_comprehension / listening_comprehension**: `passageId` ke
  RDG-/LST- tsb, `prompt` bahasa Indonesia, opsi 3–4 sesuai konvensi
  passage existing (baca contohnya).
- **reading**: tipe pendamping passage yang sudah ada perilakunya di UI;
  tidak dipakai untuk passage baru kecuali §9.0 membuktikan itu pola
  yang benar.
- **flashcard**: hanya untuk kebutuhan PRAC per lesson (§7.4); bukan
  kendaraan soal baru lainnya.

### 9.2 Generate deterministik (arrangement & matching)

- Script authoring disimpan di `scripts/` (bukan temp) bila akan dipakai
  ulang antar-batch; seed ditulis di header laporan batch.
- Setiap item hasil generate **tetap** melewati verifikasi per item oleh
  reviewer terpisah dari generatornya (subagent pemeriksa atau
  supervisor) — token multiset cocok dengan kalimat sumber, kunci unik,
  tidak ada stimulus duplikat verbatim dalam satu modul.
- Output generate adalah fragment (§12), bukan tulis langsung ke dataset.

### 9.3 Rubrik difficulty (agar tag tidak asal)

- `easy`: 1 langkah (kenali/ingat bentuk yang baru diajarkan), konteks
  familiar, pengecoh jauh.
- `medium`: 1 langkah dengan pengecoh dekat (bentuk mirip / arti tetangga),
  atau konteks baru dengan pola lama.
- `hard`: ≥2 langkah (urai kalimat → tentukan bentuk → pilih makna),
  pengecoh sangat dekat, atau konteks ujian (pengumuman/email pendek).
Supervisor men-sampling ≥10% soal per batch untuk memeriksa kesesuaian
rubrik; batch dengan deviasi sistematis dikembalikan.

Retrofit difficulty soal lama: **dilarang melabeli ulang massal** demi
mengejar persentase. Target difficulty §4 dicapai terutama dari soal baru.
Perubahan tag pada soal lama hanya per item dengan alasan tertulis di
laporan batch (dan re-hash item itu).

### 9.4 Batch Fase 3

- **B3.1 MC grammar** (±283 soal): 4 per pola inti baru + penguatan pola
  yang soal MC-nya tipis (coverage script Fase 0 menentukan daftarnya).
- **B3.2 Format kanji/vocab**: character_recognition +77, fill_in_blank
  untuk vocab baru Fase 1 (termasuk 5 vocab G-08), vocabulary_recall +50.
- **B3.3 Generate**: sentence_arrangement +70, matching +60 (§9.2).
- **B3.4 Tipe pelengkap**: typing_answer +50 (dari dataset konjugasi
  Fase 1.6: bentukan kata kerja/kata sifat dalam kalimat), true_false +30
  seimbang.
- **B3.5 Audit keseimbangan**: posisi kunci MC tersebar, rasio TF,
  distribusi difficulty scorable, duplikat stimulus — laporan angka dari
  coverage script dilampirkan; ambang §4 diperiksa di sini.

### 9.5 Kriteria selesai Fase 3

- [ ] Minimum per tipe §4 tercapai (coverage script `--targets`)
- [ ] Difficulty scorable: hard 10–15%, easy ≤45%
- [ ] 0 duplikat stimulus verbatim dalam satu assessment
- [ ] Gate §3.4 hijau; Playwright: `attempt-compact.spec.ts`,
      `conjugation.spec.ts`, `result-actions.spec.ts` + spec per tipe
      yang disentuh

---

## 10. Fase 4 — Reading & Listening (MOD-005)

### 10.1 Reading (RDG-046 dst, `reading-passages.json`)

Spesifikasi: mengikuti `PassageSchema` dan **contoh RDG existing utuh**
(baca minimal 3 passage existing sebelum menulis): `lessonId` ke lesson
reading (LES-RDG-001..006 pada baseline — verifikasi dari meta, jangan
mengarang nomor), `kind: 'reading'`, `passageType` dari nilai existing
(words|sentences|dialogue|paragraph|diary|notice|email|announcement;
nilai baru hanya dengan persetujuan + catatan dampak UI/gloss),
`title`, `levelCode` (string bebas di schema tetapi nilainya mengikuti
konvensi existing), `position` per lesson, `lines[]` dengan
japanese/reading/romaji/translationId per baris, `vocabulary[]` kosakata
pilihan dari teks tsb, `audioPath: null`, `audioStatus` mengikuti
konvensi reading existing (baca contohnya — validator hanya menegakkan
`audioPath null` untuk reading).

Distribusi target 30 teks baru (per tipe, supaya tidak mengulang
ketimpangan notice 14/45): email ≥6, announcement ≥5, notice ≤6 sisanya,
diary ≥4, dialogue ≥4, paragraph ≥5. Teks 3–8 baris, situasi sehari-hari,
kosakata ≥90% dari vocab plan (kata di luar vocab harus masuk daftar
`vocabulary[]` passage atau ditolak).

Soal: 3 `reading_comprehension` per teks baru (§9.1); backfill teks lama
yang <2 soal sampai ≥2 (delta +12 pada baseline).

### 10.2 Listening (LST-028 dst, `listening-scripts.json`)

Spesifikasi: `kind: 'listening'`, `passageType` mengikuti nilai existing,
`lines[]` dengan `speaker` terisi untuk dialog, `ttsScript` dalam bentuk
yang dipahami `scripts/generate-audio.py` (list segmen `{text}` atau
string — baca header script `script_text()`), `vocabulary[]` seperti
reading. `audioStatus: 'available'` dan
`audioPath: '/audio/listening/<contentKey>.mp3'` **hanya** setelah MP3
tergenerate dan masuk `public/audio/manifest.json` (DATA-012, §3.1.5).

Batch audio adalah sub-batch terpisah setelah script merge:

```bash
py -m pip install edge-tts   # sekali per mesin; butuh internet
py scripts/generate-audio.py            # melewati file yang sudah ada
# verifikasi: manifest sha256/bytes cocok (validator yang memeriksa)
npm run content:validate
npx playwright test e2e/audio.spec.ts e2e/dictation.spec.ts
```

Risiko yang dicatat: voice neural Edge TTS untuk distribusi publik —
ketentuan layanan saat batch dieksekusi harus diperiksa ulang dan
dicatat (D-08). Script existing sudah memakai pipeline ini untuk 27 MP3,
jadi plan ini tidak memperkenalkan risiko baru, hanya memperbanyaknya —
keputusan tetap milik owner.

Isi 25 script baru: pengumuman singkat (stasiun/tempat umum), percakapan
telepon sangat sederhana (nomor/jam dicatat — dictation), percakapan
inferensi pendek gaya 聴解 (pilih respons/gambar yang benar), pengumuman
sekolah/perpustakaan. Angka, jam, tanggal, dan harga wajib banyak —
itu bahan dictation yang sekarang tipis.

Soal: 3 `listening_comprehension` per script baru; backfill 15 script
dengan 2 soal → 3 soal (delta total tipe ini +90, §4).

Varian audio lambat (0,8×) **tidak** diasumsikan bisa: `generate-audio.py`
saat ini menghasilkan satu `<contentKey>.mp3` per script dan validator
mengunci path itu. Varian kedua berarti ubah script + manifest +
validator + pemain — keputusan D-04, di luar batch default.

### 10.3 Drill minimal-pair kana (G-13, terpisah sebagai desain)

Belum ada dataset/tipe khusus untuk ini. Urutan pengerjaan:

1. **Jalur tanpa-kode (default plan):** soal `character_recognition` dan
   `listening_comprehension` yang memakai script pendek khusus
   (kata minimal-pair, mis. つ/す, ず/じ, おばさん/おばあさん) sebagai
   passage `listening` biasa. Semua aturan §10.2 berlaku.
2. Jalur dataset/UI khusus hanya bila D-04 (atau keputusan baru di
   decision log) menyetujuinya — speknya ditulis sebagai amendemen plan,
   bukan improvisasi saat authoring.

### 10.4 Kriteria selesai Fase 4

- [ ] Reading ≥75 teks dengan distribusi §10.1 (coverage script)
- [ ] Listening ≥52 script, semua `available`, MP3 + manifest cocok
      (validator), ≥3 soal per script
- [ ] 0 reading passage dengan `audioPath` non-null
- [ ] Gate §3.4 hijau; Playwright: `audio.spec.ts`, `dictation.spec.ts`,
      `reading-gloss.spec.ts`

---

## 11. Fase 5 — Simulasi full-length (MOD-006)

### 11.0 Verifikasi format (prasyarat, dari B0.5)

Blueprint simulasi **hanya** boleh ditulis setelah
`audit/op-jlpt-n5-format.md` memuat (dengan URL + tanggal akses):
nama bagian resmi, jumlah soal per bagian, durasi per bagian/total,
skor total dan batas lulus per bagian bila diterbitkan JLPT, serta
catatan "latihan tidak resmi" yang wajib tampil di UI (samakan dengan
semangat field `disclaimer` existing). Baseline saat ini untuk
perbandingan: 3 simulasi × 40 soal (16/10/7/7), 50 menit, 4 bagian —
validator memang hanya menegakkan "tepat 4 section" (`:356-358`),
sisanya keputusan blueprint.

### 11.1 Blueprint & pool soal

1. **Ukuran rencana kerja** (sementara, diganti hasil §11.0 bila berbeda):
   5 simulasi × ±80 soal. Pool khusus simulasi = 5 × ukuran final, karena
   kebijakan plan ini: **nol reuse antar-simulasi** (G-03) dan soal pool
   simulasi tidak dipakai assessment lain.
2. Matriks blueprint per simulasi (lampiran laporan batch):
   section × modul asal soal (file §3.5) × difficulty (easy/medium/hard
   mengikuti proporsi §4) × topik (grammar pattern / kategori vocab /
   grup kanji). Setiap pola inti dan setiap grup kanji muncul minimal
   1× di seluruh 5 simulasi.
3. `contentKey` soal simulasi baru memakai prefix file modul asalnya
   (mis. soal section 文法 dari MOD-003 tetap `QST-GRA-…` di
   `questions-module-03.json`); assessment-nya sendiri SIM-004, SIM-005
   di `simulations-n5.json` (file existing, tanpa file baru). Section
   keys mengikuti pola existing (`SIM-001-A` dst — baca entri existing
   utuh sebelum menulis).
4. `suggestedMinutes` per section diisi dari format resmi (§11.0),
   bukan dari kebiasaan baseline.

### 11.2 Pembangunan bertahap

- **B5.1** Blueprint disetujui (dokumen di atas) — gate manusia.
- **B5.2** Pool soal: authoring per section sesuai matriks (§9.1/§9.3
  berlaku penuh; soal 聴解 wajib passageId ke LST existing/baru Fase 4,
  soal 読解 wajib passageId ke RDG).
- **B5.3** Rakit SIM-004 & SIM-005; rakit ulang SIM-001..003 dari pool
  yang sama (tanpa reuse) — perubahan questionIds besar: inventaris
  before/after dilampirkan, dan riwayat attempt user lama tidak disentuh
  oleh perubahan data ini selain resolusi soal tampilannya (periksa
  `AttemptService` menyimpan snapshot apa — tugas inspeksi §11.3).
- **B5.4** Skor & instruksi: `scoringNote`, `suggestedPassingRatio`,
  `suggestedMinutes`, `difficulty` pada assessment diisi mengikuti
  format resmi + perilaku `GradingService` existing (baca kode passing
  ratio-nya dulu; jangan menulis angka lulus dari ingatan).
- **B5.5** Timer per section: hanya bila UI existing mendukung dan
  diverifikasi di §11.3; bila belum, scope dicatat sebagai pekerjaan
  kode terpisah (bukan diselundupkan ke batch konten).

### 11.3 Inspeksi kode wajib sebelum B5.3

- [ ] `src/services/GradingService.ts` — bagaimana skor & passing ratio
      dihitung per section?
- [ ] `src/services/AttemptService.ts` — snapshot soal disimpan atau
      di-resolve ulang dari dataset saat resume?
- [ ] Komponen simulator (`SimulatorPage`/`SimulatorDetailPage`) —
      perilaku timer, transisi section, audio 聴解, dan mode review.

### 11.4 Kriteria selesai Fase 5

- [ ] 5 simulasi, masing-masing 4 section, soal & menit sesuai §11.0
- [ ] 0 questionId berulang lintas simulasi (coverage script)
- [ ] 0 teks instruksi usang tersisa (G-02)
- [ ] Gate §3.4 hijau; Playwright: `simulator.spec.ts`, `audio.spec.ts`,
      `attempt-compact.spec.ts`

---

## 12. Fase 6 — Kedalaman & QA penutup

### 6.1 Kanji dalam (G-15)

- **Radikal** (bila D-02/S-3): backfill 135 entri dalam 3 batch ±45,
  sumber radikal dari keputusan D-02 (lisensi diperiksa sebelum data
  masuk repo; KanjiVG yang sudah dipakai untuk stroke-order adalah
  CC BY-SA — data radikal dari sumber lain tidak otomatis berlisensi sama).
- **`usageNote`**: isi 113 yang kosong dengan jebakan nyata per kanji
  (bacaan tak beraturan, kanji serupa, kolokasi khas) — 1 kalimat faktual;
  kanji tanpa jebakan nyata tetap `null` hanya bila coverage script
  mencatat alasannya per item (target §4 tetap 135 terisi kecuali waiver).
- **Drill baca-dalam-kata**: `character_recognition` baru (Fase 3) yang
  stimulusnya adalah kata vocab yang mengandung kanji tsb (`kanjiForm`
  mengandung `kanjiChar`) — tautan ini diverifikasi coverage script,
  bukan diklaim.

### 6.2 Set jebakan (confusables)

Jalur default tanpa dataset/UI baru: set soal `matching` +
`character_recognition` + MC kontras (§8.3) yang sengaja memasangkan:
kana mirip (つ/す, ぬ/ね, わ/れ), kanji mirip （人/入、雨/天、日/目),
pasangan grammar terkontras. Set didaftarkan sebagai daftar questionId
per tema di laporan batch; tema kesalahan dari buku salah
(`MistakeNotebookService`) dipakai untuk memilih pasangan berikutnya —
bukan daftar buatan imajinasi.

### 6.3 Placement test (opsional, D-05)

Analyzer placement = assessment baru. Schema saat ini tidak punya
assessmentType untuk itu. Bila disetujui: assessmentType baru +
schema + registry loader + UI entry + routing rekomendasi
(`PathRecommender`) + soal diagnostik adaptif per modul. Pecah sebagai
sub-plan tersendiri; **tidak** menahan klaim OP bila ditolak.

### 6.4 Review penutur asli (gate rilis "OP")

- [ ] Reviewer sheet per item baru: contentKey, contentHash saat review,
      teks Jepang, bacaan, terjemahan Indonesia, verdict
      (ok / perbaiki / tolak), catatan. Format: satu file per fase di
      `audit/native-review-<fase>.md` (dibuat saat fase jalan).
- [ ] Cakupan: 100% item baru Fase 1–5 + sampel ≥10% item lama
      (stratifikasi per tipe soal & per modul, seed dicatat).
- [ ] Item berverdict "perbaiki" hanya merge setelah revisi + re-hash;
      "tolak" dibuang dari fragment (tidak masuk dataset).
- [ ] Tanpa reviewer yang tersedia, klaim yang boleh dibuat hanyalah
      "lolos validator & review internal" — kata "terverifikasi penutur
      asli" dilarang di README/UI. Ini keputusan D-06.

### 6.5 Kriteria selesai Fase 6 = kriteria klaim OP

Semua §4 terpenuhi (coverage script `--targets` exit 0) **dan** §3.4 hijau
penuh **dan** e2e suite relevan hijau **dan** review §6.4 selesai atau
waiver tertulis D-06. Baru setelah itu README boleh diperbarui
(ingat: README bukan source of truth — angka di README mengikuti
`audit/build-expectations.json`, bukan sebaliknya).

---

## 13. Decision log — keputusan yang harus tercatat sebelum fase terkait jalan

| ID | Keputusan | Opsi | Rekomendasi plan | Memblokir |
|---|---|---|---|---|
| D-01 | Pitch accent: sumber data, lisensi, desain field, ambang backfill | Sumber kamus aksen bereputasi (lisensi diperiksa) vs tunda fitur | Setujui sumber & lisensi dulu; field nullable interim (S-2) | Fase 1 (entri baru) |
| D-02 | Radikal kanji: sumber & lisensi | Dataset radikal berlisensi jelas vs komponen dari KanjiVG turunan | Utamakan sumber yang lisensinya kompatibel tertulis | Fase 6.1 |
| D-03 | Bridge: penanda & gating | S-4 opsi A vs B | Opsi B (field eksplisit) bila UI gating memang dibangun; opsi A bila gating manual diterima | Fase 2.4 |
| D-04 | Audio lambat & minimal-pair khusus | Cukup jalur §10.3(1) vs dataset/UI khusus | Jalur §10.3(1) dulu | Fase 4.3 |
| D-05 | Placement test masuk/tolak | Sub-plan terpisah vs tolak | Tolak dari scope OP inti; opsional setelahnya | Fase 6.3 |
| D-06 | Review penutur asli: orang, biaya, cakupan | Reviewer eksternal vs internal-only dengan waiver | Kejar reviewer; tanpa itu klaim dibatasi (§6.4) | Klaim rilis OP |
| D-07 | Sumber daftar N5 untuk diff (B0.5) | Sumber persisnya + lisensi daftar kata | Pilih & catat di B0.5 sebelum Fase 1 | Fase 1 |
| D-08 | Audio Edge TTS untuk distribusi publik: ketentuan layanan termutakhir | Lanjut voice existing vs ganti | Periksa saat eksekusi Fase 4; catat hasilnya | Fase 4.2 |
| D-09 | Lesson baru: daftar lesson yang diizinkan baru | Tetap 128 vs tambah | Default tetap 128; tambah hanya dengan biaya §0 disetujui per lesson | Fase 1/2/4 |
| D-10 | CI: coverage check blocking | Non-blocking → blocking setelah target tercapai | Bertahap sesuai S-5 | Fase 6.5 |

Format catatan keputusan (ditambah ke tabel ini saat diputuskan):
`D-nn — keputusan — tanggal — oleh — alasan — konsekuensi ke fase`.
Keputusan tanpa baris ini tidak dianggap ada.

### Keputusan eksekusi — 2026-12-14 (supervisor, atas instruksi owner "gas eksekusi end to end")

Rincian + konsekuensi target ada di `audit/op-execution-board.md`. Ringkas:

- **D-01** — Pitch accent **ditunda + waiver**: tidak ada sumber aksen
  terlisensi yang terverifikasi; field tidak ditambah; target pitch §4 gugur.
- **D-02** — Radikal kanji hanya bila bisa diturunkan mekanis dari
  `stroke-order.json` KanjiVG existing (+ field nullable, batch S terpisah);
  bila struktur data tidak memuatnya, radikal ditunda, bukan dikarang.
- **D-03** — Bridge = Opsi A (§6 S-4): tanpa perubahan skema; daftar ID di
  `audit/op-targets.json`; nama pola diberi sufiks "(Bridge N5→N4)"
  setelah paket contoh+soal lengkap.
- **D-04** — Jalur tanpa-kode (§10.3 opsi 1) untuk audio lambat/minimal-pair.
- **D-05** — Placement test **di luar scope** sesi eksekusi ini.
- **D-06** — Review internal (supervisor + pemeriksa independen); tidak ada
  klaim penutur asli.
- **D-07** — Diff kosakata memakai JLPT Sensei N5 Vocabulary List
  (jlptsensei.com, 644 kata, diakses 2026-12-14); format ujian JLPT
  resmi tidak terjangkau (jlpt.jp maintenance) → JEES + sekunder
  bereputasi, dicatat statusnya apa adanya.
- **D-08** — Pipeline Edge TTS existing dipakai apa adanya
  (`edge_tts` terverifikasi terpasang); ketentuan layanan dicatat
  di laporan Fase 4.
- **D-09** — Tidak ada lesson baru; total tetap 128.
- **D-10** — Coverage script lokal saja; CI tidak diubah di sesi ini.

---

## 14. Protokol eksekusi subagent (kontrak fragment)

Pola ini meneruskan praktik batch sebelumnya (fragment temp → supervisor
merge), tetapi diperketat agar tidak ada ruang halu:

### 14.1 Pembagian kerja

- **Supervisor** (sesi utama) adalah satu-satunya yang menulis ke
  `src/data/**`, `public/audio/**`, `audit/build-expectations.json`, dan
  `src/data/manifest.json`. Subagent **tidak** mengedit repo langsung.
- Subagent menulis fragment JSON di folder temp **di luar** `src/data`
  (mis. direktori temp sesi), satu fragment per partisi kerja.
- Partisi harus disjoint: per partisi ditetapkan (a) jenis dataset,
  (b) `contentKey` range eksklusif, (c) lesson/section target,
  (d) file tujuan. Dua subagent tidak pernah memegang range yang sama.
- Supervisor meng-assign `contentKey` range; subagent tidak mengarang ID
  di luar range-nya. Range dihitung dari maksimum existing saat batch
  dimulai (bukan dari angka §1 plan ini).

### 14.2 Kontrak fragment

Setiap fragment adalah file JSON dengan struktur:

```json
{
  "batch": "B1.1",
  "dataset": "vocabulary",
  "items": [ /* entri sesuai schema dataset tsb, TANPA contentHash */ ],
  "sources": {
    "<contentKey>": { "sourceRef": "SRC-005 diff #123 / contoh pola existing VOC-xxx", "notes": "" }
  }
}
```

Aturan fragment:

- `items` **tanpa** `contentHash` — supervisor yang menghitung (§3.1.1).
  Item dengan hash dari subagent ditolak mentah-mentah.
- Setiap item wajib punya entri di `sources` yang menunjuk sumbernya
  (diff list, pola existing yang ditiru, atau passage/contoh existing).
  Item tanpa sumber = tidak di-merge.
- Bentuk field per item mengikuti §7.2/§8.1/§8.5/§9.1/§10 sesuai jenisnya.
  Bila subagent menemukan ketidakjelasan format, ia menulis item tsb ke
  daftar pertanyaan fragment (`"openQuestions": []`), bukan menebak.
- Subagent melaporkan: jumlah item, daftar anomali, dan hal yang tidak
  bisa ia pastikan. Laporan "semua beres" tanpa daftar peringatan
  diperlakukan sebagai laporan tidak lengkap.

### 14.3 Merge checklist supervisor (per fragment)

- [ ] Parse fragment; validasi item terhadap schema dataset tsb
      (Zod schema yang sama dengan validator).
- [ ] Cek duplikat: `contentKey` dalam repo & antar-fragment batch ini;
      normalisasi kata/bacaan untuk deteksi duplikat konten (§7.1.2).
- [ ] Cek referensi: lessonId/passageId/grammarPatternId/targetId semua ada.
- [ ] Cek contoh gaya: bandingkan 3 item fragment dengan 3 item existing
      sejenis (romaji, spasi reading, searchText, explanation).
- [ ] Sisipkan ke file tujuan sesuai §3.5; hitung ulang hash item disentuh.
- [ ] Bila lesson disentuh: sinkron meta (§6 S-1) dalam commit yang sama.
- [ ] `content:manifest` → `content:validate` → gate §3.4 sesuai area.
- [ ] Update `audit/build-expectations.json` bila count berubah;
      update `audit/op-targets.json` statusnya lewat coverage script.
- [ ] Commit per batch. Pesan commit menyebut batch (mis. `B1.1`), jumlah
      item, dan delta count. Batch yang gate-nya merah tidak di-commit
      setengah — fragment dibuang, bukan dipaksakan.

### 14.4 Urutan & dependensi batch

```
B0 (hygiene+coverage+taxonomy+format) ──► S-1..S-5 (tooling/skema)
        │                                      │
        ▼                                      ▼
   Fase 1 (vocab) ──► Fase 3 (soal) ◄── Fase 2 (grammar: contoh dulu)
        │                  ▲                    │
        ├──────────────────┘                    │
   Fase 4 (passage/audio) ──► Fase 5 (simulasi, butuh pool Fase 3+4)
        │                                      │
        └────────────► Fase 6 (kanji dalam, jebakan, native review)
```

Urutan wajib: B0 → S → (Fase 1 ∥ Fase 2-contoh) → Fase 3 → Fase 4 →
Fase 5 → Fase 6. Fase 4 boleh mulai paralel dengan Fase 3 setelah B0.5,
karena passage tidak bergantung pada soal Fase 3 — tetapi soal passage
Fase 4 mengikuti §9.1, jadi authoring soalnya tetap menunggu Fase 3.0.

---

## 15. Verifikasi & definition of done

### 15.1 Checklist anti-halu (dijalankan supervisor tiap batch)

- [ ] Setiap angka di laporan batch bisa direproduksi coverage script /
      validator — tidak ada angka dari ingatan.
- [ ] Setiap klaim "sumber X menyatakan…" menunjuk URL/file + tanggal di
      artefak sumber (B0.5), dan status SRC sesuai bukti.
- [ ] Format data baru dibuktikan dari contoh existing + kode presenter/
      grader (§9.0), bukan dari asumsi nama field.
- [ ] Tidak ada contentKey baru di luar range assign; tidak ada hash dari
      fragment; tidak ada edit `src/data` oleh subagent.
- [ ] `lessons-meta.json` sinkron bila lesson disentuh (S-1 `--check`).
- [ ] Tidak ada count di-update manual tanpa hitung ulang (§3.1.2).
- [ ] Diff review manual supervisor atas minimal sampel item per batch
      (≥5 item atau 10%, mana yang lebih besar) sebelum commit.

### 15.2 Gate angka (coverage script)

`scripts/check-op-coverage.mjs --targets audit/op-targets.json` harus:

- mencetak tabel baseline vs sekarang vs target §4,
- exit non-zero bila minimum mana pun belum tercapai **pada fase yang
  menuntutnya** (targets per fase, bukan hanya target akhir — supaya
  Fase 1 tidak bisa diklaim selesai dengan utang Fase 3).

### 15.3 Matriks gate per fase

| Fase | Unit/Component | Playwright relevan (minimum) |
|---|---|---|
| B0 | — (script S-1 diuji di S) | simulator, audio, reading-gloss |
| S | test baru S-1/S-2 sesuai scope | reading-gloss (S-2), conjugation (bila trainer berubah) |
| 1 | — | conjugation; dictionary/vocab pages via spec yang ada (bila tak ada spec kamus khusus, catat sebagai gap, jangan pura-pura dicover) |
| 2 | — | reading-gloss |
| 3 | — | attempt-compact, result-actions, mistakes, conjugation |
| 4 | — | audio, dictation, reading-gloss |
| 5 | — | simulator, audio, attempt-compact |
| 6 | sesuai scope UI baru | stroke-tracer/writing-progress bila kanji UI berubah |

Catatan jujur: bila tidak ada spec e2e untuk halaman tertentu, batch
tidak mengarang klaim "tercover e2e" — gap dicatat di laporan batch dan
ditutup hanya lewat batch kode terpisah bila owner menyetujuinya.

Suite penuh (`npx playwright test`) hanya wajib sebelum klaim OP final
(§6.5), bukan tiap batch — mengikuti preseden sesi-sesi sebelumnya.

### 15.4 Rollback

Satu batch = satu commit (atau satu rangkaian commit berurutan untuk
sub-batch B0.x). Rollback batch bermasalah = revert commit batch tsb;
fragment temp dibuang. Tidak ada perbaikan diam-diam di commit batch
berikutnya untuk defect batch sebelumnya — defect diperbaiki di commit
perbaikannya sendiri yang menyebut batch asal.

---

## Lampiran A — Tabel baseline lengkap (snapshot 2026-12-14)

Angka resmi: §1.1. Distribusi soal: §1.2. Distribusi konten: §1.3.
Reproduksi: `node scripts/check-op-coverage.mjs` (setelah B0.3 dibuat)
harus menghasilkan angka yang sama persis; selisih = temuan baru.

`manifestHash` baseline: `0f58c4d5f9df6005197ded809f8146e7fcdcd42966799b53b8adbbb013a74396`.

## Lampiran B — Peta file per fase

| Fase | Dibaca (acuan) | Ditulis (data) | Ditulis (kode/tooling) |
|---|---|---|---|
| B0 | semua dataset, validator, registry | `kanji.json` (link saja tidak mengubahnya), lesson kanji terkait, `simulations-n5.json`, `lessons-meta.json`, `manifest.json` | `scripts/check-op-coverage.mjs`, `audit/op-baseline.json`, `audit/op-vocab-taxonomy.md`, `audit/op-source-n5-diff.json`, `audit/op-jlpt-n5-format.md` |
| S | schema, types, registry, validator | — | `scripts/sync-lessons-meta.mjs`, `src/schemas/content.ts`, `src/types/content.ts`, komponen tampilan terkait, `audit/op-targets.json` |
| 1 | diff list, taxonomy, lesson vocab existing | `vocabulary.json`, `verbs-n5.json`, dataset kata sifat baru, lesson vocab, PRAC assessments, `lessons-meta.json`, `build-expectations.json` | `src/services/VerbConjugation.ts`, `src/pages/ConjugationPage.tsx` (hanya B1.6) |
| 2 | pola & contoh existing, lesson grammar | `grammar-patterns.json`, `grammar-examples.json`, lesson grammar, `lessons-meta.json`, `build-expectations.json` | (hanya bila D-03 opsi B: schema+UI) |
| 3 | formats doc (§9.0), grammar-examples, verbs | `questions-module-01..06.json`, assessment terkait (PRAC/EVAL/exam) | `scripts/` generator bila dibuat permanen |
| 4 | passage existing, `generate-audio.py` | `reading-passages.json`, `listening-scripts.json`, `public/audio/listening/*.mp3`, `public/audio/manifest.json`, `questions-module-05.json` | — |
| 5 | format resmi (§11.0), pool soal | `simulations-n5.json`, file soal asal pool, `build-expectations.json` | hanya bila §11.3 menemukan kebutuhan kode (batch terpisah) |
| 6 | dataset kanji, buku salah | `kanji.json`, file soal (set jebakan) | hanya bila D-02/D-05 membuka scope UI |

## Lampiran C — Checklist QC per item (untuk reviewer fragment)

**Vocab:** ☐ kana lengkap & benar ☐ romaji konsisten ☐ arti Indonesia
wajar ☐ contoh N5 & terjemahannya cocok ☐ posCode/verbGroup benar ☐
kategori kanonik ☐ searchText mengikuti pola ☐ pitch (bila aktif) dari
sumber D-01 ☐ tidak duplikat kata/bacaan item lain

**Grammar pattern:** ☐ structure dapat diuji pada contoh ☐ explanation
tidak kontradiksi contoh ☐ commonMistakes realistis ☐ klasifikasi
(inti/Bridge) sesuai §8.2 ☐ levelCode sesuai posisi lesson

**Grammar example:** ☐ pola benar-benar terjadi di kalimat ☐ reading
per frasa benar ☐ romaji cocok ☐ terjemahan cocok ☐ bukan duplikat
stimulus contoh lain dalam pola yang sama

**Soal:** ☐ satu kunci benar, pengecoh masuk akal ☐ explanation
menjelaskan kunci & pengecoh ☐ difficulty sesuai rubrik §9.3 ☐
format options/answer persis §9.0 ☐ tidak ada petunjuk permukaan
(posisi kunci, panjang jawaban, format) yang membocorkan jawaban

**Passage/script:** ☐ Jepang natural untuk level N5 ☐ reading per baris
benar ☐ terjemahan Indonesia per baris ☐ kosakata di luar plan
terdaftar di `vocabulary[]` ☐ (listening) `ttsScript` menghasilkan
audio yang sama dengan teks yang dilihat ☐ soal menanyakan isi,
bukan menebak dari petunjuk luar teks

**Simulasi:** ☐ komposisi sesuai blueprint §11.1 ☐ tidak ada reuse
lintas simulasi ☐ audio menjawab soal 聴解 dapat diputar & didengar
(diprova lewat e2e audio + dengar manual minimal 1 soal per simulasi
oleh supervisor)

---

## 16. Tanda tangan persetujuan eksekusi

Plan ini tidak mengeksekusi apa pun dengan sendirinya. Eksekusi dimulai
setelah owner mencentang:

- [ ] Definisi OP dan non-goal (§0) disetujui
- [ ] Target minimum §4 disetujui (atau diamendemen tertulis)
- [ ] Keputusan D-01, D-02, D-03, D-07 diambil (Fase 0/0.5 boleh jalan
      dengan D-04/D-05/D-06/D-08/D-09/D-10 masih terbuka sesuai kolom
      "Memblokir" di §13)
- [ ] Pola subagent §14 disetujui (supervisor-only writer untuk `src/data`)
