# Papan Eksekusi OP Material — Pembagian Tugas Subagent

Status: **LIVE BOARD** — diperbarui supervisor tiap wave selesai merge.
Plan induk: `audit/op-material-plan.md` (section dirujuk sebagai §n).
Fragment subagent: folder temp sesi `op-fragments/` (di luar repo),
kontrak di plan §14. Supervisor satu-satunya yang menulis `src/data/**`.

## Keputusan yang dikunci supervisor untuk eksekusi ini (plan §13)

- **D-01 Pitch accent: DITUNDA + waiver.** Tidak ada sumber aksen
  terlisensi yang bisa diverifikasi dalam sesi ini; mengisi 733+ aksen
  dari ingatan = halu. Field tidak ditambah. Target pitch di plan §4
  gugur dengan waiver ini; klaim OP tidak bergantung padanya.
- **D-02 Radikal kanji: DITUNDA + waiver (diperiksa 2026-12-14).**
  `stroke-order.json` hanya memuat path goresan + nomor untuk 277 glyph —
  tidak ada data elemen/radikal KanjiVG di repo. Mengisi 135 radikal dari
  ingatan tanpa sumber verifikasi melanggar prinsip "MAKE NO MISTAKE",
  jadi field radikal tidak ditambah di sesi ini. Kedalaman kanji sesi ini
  = `usageNote` 135/135 + drill baca-dalam-kata.
- **D-03 Bridge: Opsi A plan §6 S-4.** Tanpa field/skema baru. Pola
  Bridge = GRA-028, GRA-032, GRA-038, GRA-039 (ditambah kandidat Bridge
  lain dari klasifikasi Fase 2), ditandai teks "(Bridge N5→N4)" pada
  `name` setelah paket lengkap, dihitung terpisah oleh coverage script
  dari daftar ID di `audit/op-targets.json`. Tidak ada gating UI baru.
- **D-04 Audio lambat & drill minimal-pair khusus: jalur tanpa-kode
  plan §10.3(1).** Tidak ada file audio kedua, tidak ada dataset baru.
- **D-05 Placement test: DITOLAK dari scope sesi ini.** Sub-plan terpisah
  bila owner mau nanti.
- **D-06 Native review: waiver.** Review = supervisor + subagent pemeriksa
  (independen dari penulis fragment). Tidak ada klaim "terverifikasi
  penutur asli" di mana pun.
- **D-07 Sumber diff vocab: JLPT Sensei N5 Vocabulary List (644 kata,
  7 halaman)** — di-fetch utuh via webfetch, dicatat URL+tanggal.
  Situs resmi JLPT (jlpt.jp) terkonfirmasi maintenance saat baseline;
  format ujian diverifikasi dari JEES + sumber sekunder bereputasi oleh
  subagent SOURCE, dicatat sebagai sekunder bila resmi tak terjangkau.
- **D-08 Edge TTS:** `edge_tts` 7.4.2 terbukti terpasang. Pipeline existing
  (`generate-audio.py`, voice `ja-JP-NanamiNeural`, rate `-5%`) dipakai
  apa adanya; ketentuan layanan dicatat di laporan Fase 4, bukan
  diasumsikan.
- **D-09 Lesson baru: TIDAK ADA.** Total lesson tetap 128; semua konten
  baru menempel ke lesson existing (path/curriculum tidak disentuh).
- **D-10 CI coverage blocking: TIDAK di sesi ini.** Coverage script lokal
  saja; workflow CI tidak diubah.

Konsekuensi target yang berubah dari plan §4 karena keputusan di atas:
pitch accent gugur (D-01), placement test gugur (D-05). Target lain tetap.

## Wave 0 — Supervisor (tanpa subagent)

| Batch | Tugas | Output | Gate |
|---|---|---|---|
| B0.1 | Link grup "Sekolah dan bahasa" (KAN-080,081,082,083,084,085,104) ke LES-KAN-008 | lesson + meta + hash | validate |
| B0.2 | Ganti instruksi simulasi usang SIM-001..003 | `simulations-n5.json` | validate + simulator/audio spec |
| S-1 | `scripts/sync-lessons-meta.mjs` (+ `--check`) | script + meta sinkron | `--check` baseline dilaporkan apa adanya |
| B0.3 | `scripts/check-op-coverage.mjs` + `audit/op-baseline.json` + `audit/op-targets.json` | script + artefak audit | angka reproduksi §1 plan |
| B0.4 | `audit/op-vocab-taxonomy.md` (peta 35 → kanonik) | dokumen | disetujui supervisor (D-09 style) |
| B0.5a | Board ini + decision log di plan | dokumen | — |

## Wave 1 — Subagent paralel (fragment di temp, supervisor merge)

Semua subagent: **tidak mengedit repo**, tidak menghitung `contentHash`,
wajib `sources` per item, wajib daftar `openQuestions`. Schema per item
mengikuti plan §7.2/§8.5/§10. Range ID di-assign supervisor di prompt.

| Kode | Partisi | Hasil fragment | Range ID |
|---|---|---|---|
| SA-SOURCE | Fetch JLPTSensei vocab 7 halaman + grammar list; fetch format JLPT N5 (JEES/sekunder); diff vs dataset existing | temp `source-diff.json`, `source-grammar.json`, `jlpt-format.md` | — |
| SB-GEX-A | Contoh grammar tambahan pola 1-contoh: GRA-003, GRA-005..GRA-020 (17 pola × +3) | temp `grammar-examples-A.json` | per pola EX-002..004 (pola 1-contoh) |
| SC-GEX-B | Contoh grammar tambahan: GRA-021..GRA-039 (19 pola × +3) | temp `grammar-examples-B.json` | per pola EX-002..004 |
| SD-READ-A | 15 reading baru: email ×6, announcement ×5, diary ×4 | temp `reading-A.json` | RDG-046..060 |
| SE-LIST-A | 13 listening baru: pengumuman ×5, telepon/dictation angka ×4, inferensi percakapan ×4 | temp `listening-A.json` | LST-028..040 |
| SF-VOC-A | Set konkret hilang: それ・あれ + demonstrativa lengkap, kata ganti, counters lengkap | temp `vocab-A.json` | VOC-734.. (assign di prompt) |

## Wave 2 — Subagent paralel (setelah Wave 1 merge + validate)

| Kode | Partisi | Range ID |
|---|---|---|
| SG-GEX-C | Contoh grammar: 25 pola 2-contoh × +2 (→4/pola) | per pola EX-003..004 |
| SH-GRAMMAR-NEW | Pola inti baru hasil klasifikasi SA (〜とき, 〜てみる, kata tanya+か/も〜ない, 〜方, dst) + paket Bridge 4 pola pengantar | GRA-062.. |
| SI-READ-B | 15 reading baru: dialogue ×6, paragraph ×5, notice ×4 | RDG-061..075 |
| SJ-LIST-B | 12 listening baru lanjutan | LST-041..052 |
| SK-VOC-B | Vocab tematik dari diff SA (per kategori tipis) | VOC lanjutan |
| SL-KANJI-NOTE | `usageNote` kanji yang kosong (113 entri, minus yang supervisor isi) | update by KAN id |
| SM-VOCAB-VERB | 36 verb vocab yang belum di trainer + rancangan dataset kata sifat (data saja; kode trainer oleh supervisor) | VERB-084..119, ADJ-001.. |

## Wave 3 — Soal (setelah konten Wave 1–2 merge)

| Kode | Partisi | Range ID (prefix file modul) |
|---|---|---|
| SN-Q-GRA | MC grammar +283 (4/pola inti + penguatan), sentence_arrangement generate dari contoh baru | QST-GRA-211.. |
| SO-Q-VOC | fill_in_blank & vocabulary_recall & typing vocab/verb baru, backfill 5 vocab G-08 | QST-VOC-910.. |
| SP-Q-KAN | character_recognition +77 (baca kanji dalam kata vocab) | QST-KAN-167.. |
| SQ-Q-RL | reading_comprehension untuk 30 teks baru + backfill; listening_comprehension untuk 25 script baru + backfill | QST-RL-196.. |
| SR-Q-GEN | matching +60 & sentence_arrangement lanjutan (generate deterministik + verifikasi silang) | QST-GRA lanjutan / sesuai modul |
| SS-Q-SIM | Pool simulasi: soal section per blueprint §11 (setelah format SA) | QST-JLP-112.. |

Soal flashcard PRAC untuk vocab baru: supervisor generate deterministik
dari entri vocab (pola existing dibaca dulu) — bukan tugas subagent.

## Wave 4 — Supervisor merge & rakit

- Linking massal: `contentLinks` + blok lesson + `lessons-meta` sync
  (script merge supervisor per dataset).
- Migrasi kategori vocab B1.3 (mass-edit sesuai taxonomy B0.4).
- Audio: `py scripts/generate-audio.py` untuk script baru (LST-028..052),
  verifikasi manifest + DATA-012.
- Simulasi: rakit SIM-001..003 ulang dari pool (0 reuse) + SIM-004, SIM-005
  baru di `simulations-n5.json`; perbaiki `suggestedMinutes`/skor mengikuti
  format terverifikasi SA.
- `build-expectations.json` dihitung ulang tiap merge; `content:manifest`
  tiap batch; gate penuh §3.4 plan per wave; Playwright per area.
- Native-review waiver (D-06): sampel QC supervisor + subagent pemeriksa
  independen atas fragment naskah (ditunjuk per wave bila perlu).

## Status wave

- [x] Wave 0 — board + keputusan (file ini)
- [x] Wave 0 — B0.1/B0.2/S-1/B0.3/B0.4 merge + validate (commit `4a1e62a`; gate penuh hijau). Artefak inspeksi: `audit/op-question-formats.md`.
- [x] Wave 1 — semua fragment SA..SF diterima & merge (SB/SC grammar examples, SF vocab 34, SE listening 13 + audio, SD reading 15, SA source artifacts)
- [x] Wave 2 — SG (contoh grammar 25 pola terakhir → semua pola lama 4 contoh), SH (13 pola GRA-062..074 + 52 contoh), SK1/SK2 (vocab diff 234 entri), SI (reading 15), SJ (listening 12 + audio), SL (113 usageNote kanji → 135/135), SM (verbs 119 + adjectives 83, trainer engine/UI + tests)
- [x] Wave 3 — SN (208 soal grammar), SO (240 vocab), SP (117 kanji), SQ (186 passage), SR (95 generate matching/SA), SS (350 pool simulasi) — semua merge, ter-attach ke PRAC/practice-sets (749 + 208 attachment), 0 unreferenced kecuali 48 orphan baseline module-05 (pre-existing, akses via halaman reading)
- [x] Wave 4 — linking lesson (58 lesson; vocab grammar reading listening), 268 flashcard PRAC, trainer extension deterministik (verbs 142, adjectives 106), linking 40 kanji yatim + backfill lessonId SP, assembly 5 simulasi 70 soal/90 menit (350 unik), bridge rename GRA-028/032/038/039, migrasi kategori B1.3

## Hasil akhir (coverage `--targets` exit 0, `audit/op-final.json`)

| Aspek | Baseline | Akhir |
|---|---:|---:|
| Kosakata | 733 | **1.001** |
| Grammar pola / contoh | 61 / 86 | **74 / 296** (min 4 contoh/pola) |
| Soal | 1.809 | **3.273** (MC 542, hard scorable 10,0%) |
| Reading / Listening | 45 / 27 | **75 / 52** (semua audio `available`) |
| Simulasi | 3 × 40 reuse | **5 × 70, 350 unik, 90 menit** |
| Kanji usageNote | 22/135 | **135/135** |
| Trainer verb / kata sifat | 83 / 0 | **142 / 106** |
| Gate akhir | — | validate ✓ typecheck ✓ lint 0err ✓ unit 182 ✓ component ✓ build ✓ bundle 175/200KB ✓ e2e penuh **74/74** ✓ |

Waiver tercatat: pitch accent (D-01), radikal kanji (D-02, data sumber tidak ada di repo), placement test (D-05), native review (D-06, review internal saja), jumlah soal resmi per bagian JLPT tidak terverifikasi dari sumber terjangkau (format durasi JEES terverifikasi; jumlah soal simulasi adalah desain latihan app — lihat `audit/op-jlpt-n5-format.md`).
