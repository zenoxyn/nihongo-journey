# Format Soal & Perilaku Grader/Simulator — Hasil Inspeksi Supervisor (Fase 3.0 + §11.3)

Tanggal: 2026-12-14 · Commit baseline: `84217fa` (+ Wave 0 `4a1e62a`, tidak mengubah format).
Sumber: contoh soal nyata per tipe dari `src/data/datasets/questions/questions-module-01..06.json`,
`src/components/QuestionPresenter.tsx`, `src/services/GradingService.ts`,
`src/services/AttemptService.ts`, `src/pages/SimulatorDetailPage.tsx`, `src/pages/AttemptPage.tsx`.
Bagian ini adalah acuan authoring Wave 3 — format tidak boleh ditebak di luar dokumen ini.

## 1. Bentuk data per questionType (semua field dari QuestionSchema)

Pola umum terverifikasi: untuk tipe pilihan, `options` = array string dan
`correctAnswer` = **string persis sama dengan salah satu opsi** (bukan indeks).
`isScorable === (questionType !== 'flashcard')` ditegakkan validator.

| Tipe | options | correctAnswer | acceptedAnswers | acceptedOrders | romajiIsContent |
|---|---|---|---|---|---|
| multiple_choice | string[4] | string (salah satu opsi) | null | null | false (kecuali soal memang tentang romaji) |
| fill_in_blank | string[4] | string (salah satu opsi) | null pada contoh baseline | null | false |
| true_false | `["true","false"]` | `"true"` / `"false"` (string) | null | null | false |
| reading | string[4] | string (salah satu opsi) | null | null | false |
| reading_comprehension | string[3..4] | string (salah satu opsi) | null | null | false |
| listening_comprehension | string[3..4]; prompt berprefix naskah pada baseline lama, mis. `[LST-001 · Naskah] ...` | string (salah satu opsi) | null | null | false |
| vocabulary_recall | string[4] | string (salah satu opsi) | null | null | false |
| character_recognition | string[4] | string (salah satu opsi) | null | null | **true** bila opsi adalah romaji |
| matching | `{left: string[], right: string[]}` | object map `left → right` | null | null | true bila pasangan romaji |
| sentence_arrangement | string[] potongan kata (urutan tampil **sudah diacak**) | string[] urutan benar | null | `[urutan benar]` (array berisi urutan yang diterima) | false |
| typing_answer | null | string jawaban kanonis | string[] jawaban yang diterima grader | null | true bila jawaban romaji |
| flashcard | null | string deskriptif (kartu, bukan pilihan) | null | null | false |

Contoh kunci per tipe (dari dataset baseline, untuk verifikasi cepat):

- `multiple_choice` QST-WS-0007: options `['え','い','お','か']`, correctAnswer `'い'`
- `fill_in_blank` QST-VOC-0006: options kata sapaan, correctAnswer `'おはよう'`
- `matching` QST-WS-0010: options `{left:['あ','い','う'], right:['u','i','a']}`,
  correctAnswer `{'あ':'a','い':'i','う':'u'}`
- `sentence_arrangement` QST-GRA-0005: options `['図書館で','します。','勉強','友達は']`
  (tampil teracak), correctAnswer `['友達は','図書館で','勉強','します。']`,
  acceptedOrders berisi urutan benar itu.
- `typing_answer` QST-WS-0009: correctAnswer `'e'`, acceptedAnswers `['e']`.
- `true_false` QST-WS-0008: correctAnswer `'false'` (string, bukan boolean).

Konvensi `category` teramati per modul file (ikuti persis untuk soal baru):

- MOD-001 (WS): `Sistem Tulisan`
- MOD-002 (VOC): `Vocabulary - <kategori vocab>` (label lama; untuk entri baru
  memakai kategori kanonik hasil migrasi B1.3 bila sudah termigrasi)
- MOD-003 (GRA): `Grammar - <nama pola>`
- MOD-004 (KAN): `Kanji - <grup kanji>`
- MOD-005 (RL): `Listening (Naskah)` / `Reading - ...` (ikuti contoh sejenis)
- MOD-006 (JLP): ikuti contoh QST-JLP existing per section

`prompt` berbahasa Indonesia. Untuk `sentence_arrangement`, prompt baseline
menyebutkan terjemahan target dalam tanda kutip — pola itu diikuti untuk soal
generate baru agar tingkat kesulitan tidak berubah diam-diam.

`explanation` wajib ada (schema) dan pada baseline berisi penjelasan kunci
jawaban. Soal baru Wave 3 wajib menjelaskan kunci **dan** alasan pengecoh salah.

## 2. Grader (GradingService.ts)

- Skor = jawaban benar / soal scorable; flashcard dikeluarkan dari penyebutan
  (`GradingService.ts:191`).
- `sectionScores` = persen benar per section untuk assessment simulation,
  dibulatkan 1 desimal (`:209-225`). Section dicocokkan via
  `assessmentSectionId` snapshot **atau** keanggotaan `questionIds` section.
- `suggestedPassingRatio` ada di schema/tipe (`src/schemas/content.ts:234`,
  `src/types/content.ts:230`) tetapi **tidak dipakai di mana pun** di
  pages/services pada baseline — field data inert. Wave 5 tidak boleh
  mengklaim ada logika lulus-gagal otomatis; yang tampil adalah persen
  per section dan diagnosis §11.

## 3. Snapshot attempt (AttemptService.ts)

- Saat attempt dibuat, tiap respons menyimpan `questionSnapshot`
  (`createQuestionSnapshot(q)`, `AttemptService.ts:169`) — salinan soal
  pada saat mulai.
- Grading & tampilan hasil membaca snapshot (`:341`, MistakeNotebook juga
  dari snapshot). Konsekuensi: **membangun ulang `questionIds` simulasi
  aman untuk attempt yang sedang berjalan**; attempt lama tetap dinilai
  dari snapshotnya.
- Instant feedback memakai grader yang sama atas snapshot (`:210-211`).

## 4. Simulator UI (SimulatorDetailPage.tsx, AttemptPage.tsx)

- Tidak ada countdown timer/section-lock pada baseline: `suggestedMinutes`
  hanya ditampilkan sebagai teks (`SimulatorDetailPage.tsx:114,150`).
- Daftar simulasi menampilkan persen section terakhir dari
  `sectionScores` (`:183`); AttemptPage menampilkan diagnosis per section
  dari `sectionScores` (`AttemptPage.tsx:503-507`).
- Wave 5 dengan demikian murni pekerjaan data (assessment + pool soal +
  audio), tanpa perubahan kode — kecuali bila temuan format resmi SA
  menuntut perilaku baru (keputusan terpisah).

## 5. Bentuk lesson payload untuk linking Wave 4 (dari file existing)

- **Vocabulary lesson** `main_material`: item
  `{vocab_id, word, reading, romaji, meaning_id, pos}` +
  `contentLinks` `{targetType:'vocabulary', targetId}`.
- **Grammar lesson** `main_material`: item
  `{grammar_id, name, structure, function}` + `contentLinks` grammar.
- **Kanji lesson** `main_material`: item
  `{kanji_id, char, meaning_id, onyomi[], kunyomi[], stroke_count}` +
  `contentLinks` kanji.
- **Reading lesson** `main_material` (bisa 2 blok): item passage tertanam
  `{id, title, type, level, lines, vocabulary}` — **salinan** dari dataset
  reading-passages dengan nama field berbeda (`id` bukan contentKey,
  `type` bukan passageType, `level` bukan levelCode). `contentLinks` kosong.
- **Listening lesson** `main_material`: item tertanam
  `{id, title, type, level, audio_status, lines, vocabulary, tts_script, audio_path}`
  (snake_case untuk tiga field audio).
- Validator **tidak** menyeberangkan payload lesson vs dataset; sinkronisasi
  salinan tertanam adalah tugas merge supervisor Wave 4, diverifikasi
  coverage script lanjutan/manual diff per passage baru.
