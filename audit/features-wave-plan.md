# Rencana Fitur Lanjutan (Pasca-OP) — Eksekusi Semua

Status: **LIVE** — dieksekusi supervisor end-to-end atas instruksi owner "gas semua".
Acuan fitur existing: README + audit/op-execution-board.md (baseline OP selesai).

## Keputusan scope yang dikunci supervisor

- **F-weak (Fokus Kelemahan) + Mastery Map**: satu service agregasi bersama
  (`src/services/MasteryMap.ts`, pure functions + unit test). Sumber data:
  attempt responses tersimpan (snapshot.category) via storage yang sama
  dengan StudyStatsService.
- **Placement test**: sesi sintetik lokal pola ConjugationPage (bukan
  assessment dataset baru — tanpa perubahan schema assessmentType).
  Stratifikasi per modul dari pool soal existing; hasil ≥ ambang menandai
  lesson terkait selesai via ProgressService bila API-nya mendukung,
  selain rekomendasi titik mulai.
- **Timer ketat simulasi**: opt-in per sesi simulasi, default OFF
  (perilaku lama tidak berubah). Countdown per section dari
  `suggestedMinutes` section; habis → lompat ke section berikutnya.
- **Pitch accent**: field opsional + UI badge disiapkan; data diisi hanya
  bila sumber terlisensi terverifikasi ketemu saat eksekusi — selain itu
  waiver D-01 tetap berlaku dan tidak ada angka aksen karangan.
- **Radikal kanji**: dataset dibangun HANYA dari sumber web yang berhasil
  di-fetch dan tercatat (URL+tanggal); bila gagal, explorer ditunda dengan
  waiver tertulis (D-02) — tidak dikarang.
- **Romaji fade**: setting baru `romajiMode` (auto/always/never); auto =
  sembunyikan romaji untuk lesson level L3.
- Semua fitur local-first, tanpa backend/akun, string UI Bahasa Indonesia.

## Urutan eksekusi

| # | Fitur | File utama | Gate |
|---|---|---|---|
| F1 | MasteryMap service + Peta Penguasaan (Progress) | `src/services/MasteryMap.ts`, `ProgressPage.tsx` | unit test agregasi |
| F2 | Sesi Fokus Kelemahan | `WeaknessDrillPage.tsx`, route, Practice hub + Dashboard card | unit (seleksi soal) + e2e drill |
| F3 | Placement test | `PlacementPage.tsx`, route, Dashboard/Settings entry | unit (skor→rekomendasi) + e2e |
| F4 | Timer ketat simulasi | `SimulatorDetailPage.tsx`, `AttemptPage.tsx` | e2e simulator |
| F5 | Speed + hide-transcript listening | `ListeningAudioPlayer`, passage render | e2e audio/dictation |
| F6 | Pacing planner tanggal ujian | helper + Dashboard card | unit hitung |
| F7 | Cloze Anki export | `AnkiExportService`, Settings | unit export |
| F8 | Romaji fade per level | settings + passage render | unit + e2e reading-gloss |
| F9 | Audio per kata + badge pitch accent (opsional) | Dictionary/Vocab/Kanji detail, schema opsional | unit schema |
| F10 | Kalimatku (own sentence personal vocab) | PersonalVocab form/list | unit + e2e bila ada spec |
| F11 | Radical explorer (bila sumber ditemukan) | dataset `radical` + halaman explorer | validate + unit | **WAIVER (2026-12-15)**: daftar kanji JLPT Sensei yang di-fetch tidak memuat kolom radikal; `stroke-order.json` repo tidak punya data komponen (sudah diverifikasi). Tidak ada sumber tunggal terverifikasi dalam sesi ini → explorer tidak dibangun, data tidak dikarang. Rombak dicatat sebagai pekerjaan data terpisah bila sumber lisensi-jelas tersedia. |

Gate per fitur: typecheck + lint + unit terkait; gate akhir sesi: full CI
order + e2e suite penuh. Commit per fitur.

## Status akhir (2026-12-15)

- [x] F1 MasteryMap + Peta Penguasaan (Progress) — commit `34d62ad` (+e2e weakness-drill)
- [x] F2 Sesi Fokus Kelemahan — commit `34d62ad`
- [x] F3 Tes Penempatan — commit `3cefbcc` (+e2e placement)
- [x] F4 Timer ketat simulasi — commit `7172dca` (+e2e simulator strict)
- [x] F5 Speed MP3 + hide-transcript — commit `e2e4b4e`
- [x] F6 Pacing planner — commit `ed41e66`
- [x] F7 Cloze Anki export — commit `2751464`
- [x] F8 Romaji fade — commit `4a0cee4`
- [x] F9 Pitch accent: field opsional + badge UI siap; audio per kata sudah ada
      sebelumnya (SpeechButton). Data aksen tetap waiver D-01 — commit `b41b249`
- [x] F10 Kalimatku — commit `54a8946`
- [x] F11 Radical explorer — **WAIVER** (lihat alasan di tabel F11; tidak dibangun
      tanpa sumber terverifikasi)
