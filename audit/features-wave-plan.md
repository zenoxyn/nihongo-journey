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
| F11 | Radical explorer (bila sumber ditemukan) | dataset `radical` + halaman explorer | validate + unit |

Gate per fitur: typecheck + lint + unit terkait; gate akhir sesi: full CI
order + e2e suite penuh. Commit per fitur.
