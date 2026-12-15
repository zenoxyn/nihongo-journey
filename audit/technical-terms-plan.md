# Plan Audit Total — Hapus Istilah Teknis dari UI

**Tanggal:** 2026-12-15  
**Baseline:** commit `db0847c` + batch UI belum-commit (kode ID di eyebrow sudah dibersihkan supervisor sesi sebelumnya)  
**Metode:** audit terstruktur supervisor → plan ini → subagent paralel per workstream (file lock) → gate supervisor

## 1. Kriteria "bersih" (definition of clean)

Tidak ada satu pun istilah teknis berikut yang **terlihat pengguna** (teks JSX, toast, aria-label, title attribute, badge, catatan, pesan error yang ditampilkan):

1. **Kode internal:** `MOD-001`, `LES-*`, `VOC-*`, `KAN-*`, `GRA-*`, `UNIT-*`, `QST-*`, `PRC-*`, `EXM-*`, `SIM-*`, `RDG-*`, `LST-*`, `EVAL-*`, `PRAC-*`, `CHR-*`
2. **Kode level mentah:** `L1`/`L2`/`L3` tampil sebagai teks
3. **Enum mentah Inggris:** `easy`/`medium`/`hard` sebagai label tampil
4. **Jargon Inggris di copy UI:** `attempt`, `lesson`, `flashcard(s)`, `dictation`, `shadowing`, `cheat sheet`, `simulator` (heading/label), `review`/`SRS`, `XP`, `streak`, singkatan `mnt`, `Latihan Lesson`

Di luar kriteria (tetap, karena bukan copy UI): URL/route params, React `key`, `data-testid`, `speechId`, ID internal untuk routing/storage, pencarian diam-diam berbasis kode. URL adalah **Tier 2** — diaudit WS-G, keputusan migrasi slug terpisah (§6).

Diterima sebagai loanword Indonesia (tetap): Modul, Unit, Level, Kamus, Simulasi, Skor, Jalur/Region (label tema).

## 2. Hasil audit total (titik awal eksekusi)

### 2.1 Kode ID di teks render — sudah bersih (batch sebelumnya)
Scan pages+components: tidak ada lagi `{*.contentKey}` / `{*.lessonId}` / `{*.moduleId}` / `{*.assessmentId}` / `{*.questionId}` sebagai teks tampil, aria-label, title, badge, toast, atau pesan error. Sisa hit hanya false-positive (`key=`, URL, `speechId`, hitungan `questionIds.length`, fallback hash internal).

### 2.2 Kode level `L1/L2/L3` masih tampil (11 titik)
`CheatSheetPage:89`, `DashboardPage:309`, `DictionaryPage:179` (bare), `DictionaryPage:235`, `GrammarDetailPage:116`, `GrammarPage:101`, `KanjiDetailPage:143`, `LessonPage:254`, `ModulePage:137`, `PathPage:138`, `VocabularyDetailPage:102`

### 2.3 Jargon Inggris di copy UI (temuan audit scan C)
- **attempt:** `AttemptPage:151,158` ("Riwayat attempt tidak ditemukan.")
- **lesson:** `AttemptPage:583,611,622,945,946`; `DashboardPage:92,99,216,217`; `LessonPage:191,193,212`; `PlacementPage:183,184`; `AppLayout:37`; `SettingsPage:211`; label tema `lessonSingular = "Lesson"` (default theme)
- **flashcard:** `LessonFlashcardsPage:60,92,100,161` + eyebrow `FLASHCARDS`; kemungkinan label CTA di `LessonPage`
- **Review SRS / SRS / review:** `AppLayout:158` (nav), `DashboardPage:132`, `GrammarDetailPage:63,64,138`, `KanaPage:115,116,395,551`, `KanjiDetailPage:106,107,159`, `VocabularyDetailPage:60,61,138`, `LessonFlashcardsPage:160,161`, `LessonPage:212`, `ReviewPage:99,124,223,309`, `ProgressPage:285`, `SettingsPage:143,144,170,211,536,615,710`, `PersonalVocabularyPage:30,41`, `PersonalVocabularyFormPage:49`, `StudyStatsCard:80,115`, label tema `navReview = "Review SRS"`, `reviewTitle = "Review Berkala (SRS)"`
- **dictation/shadowing:** `DictationPage:20,206,371,450` + heading halaman
- **cheat sheet:** `AppLayout:139`, `CheatSheetPage:37`, `GrammarPage:57`
- **simulator:** label tema `simulatorTitle = "Simulator Ujian Format JLPT N5"`; heading lain diperiksa per halaman
- **XP:** `DashboardPage:82`, `ProgressPage:159,162,190,196`, `SettingsPage:536,615,710`, `AppLayout:327`, `StudyStatsCard:63,64,72,115`, toast XP di `LessonPage:191`, `ReviewPage:124`
- **streak:** `ProgressPage:159,162`, `SettingsPage:536,710`
- **mnt:** `SimulatorDetailPage:162`
- **Enum difficulty:** opsi select `Easy/Medium/Hard` + tampilan `Tingkat medium` di `PracticePage:150-152,167`

### 2.4 Route/URL (Tier 2, audit WS-G)
`src/App.tsx`: `modules/:moduleId`, `lessons/:lessonId` (+`/flashcards|practice|evaluation`), `vocabulary/:vocabId`, `kanji/:kanjiId`, `grammar/cheat-sheet`, `grammar/:grammarId`, `personal-vocabulary/:id/edit`, `review`, `simulator/:simulationId`, `assessments/:assessmentId/attempt`, `attempts/:attemptId`, `dictation`, `weakness-drill`, `placement`, `kana?char=CHR-*` (deep-link dari lesson).

### 2.5 Sudah bersih (tidak disentuh)
`index.html` (title/meta Indonesia), `posLabel` kosakata (semua Indonesia), pesan error service ber-ID (sudah dihumanisasi batch sebelumnya; scan ulang wajib), label status pelajaran.

## 3. Glosarium pengganti (wajib dipakai semua subagent)

| Istilah teknis | Pengganti tampil | Cara |
|---|---|---|
| `L1` / `L2` / `L3` | `Dasar` / `Menengah` / `Lanjutan` | `levelLabel()` dari `@/src/components/displayLabels` |
| `easy`/`medium`/`hard` | `Mudah`/`Sedang`/`Sulit` | `difficultyLabel()` |
| Tipe asesmen (`Latihan Lesson`, dst.) | `Latihan Pelajaran`, `Evaluasi Pelajaran`, `Evaluasi Modul`, `Set Latihan`, `Simulasi N5` | `assessmentTypeLabel()`; hapus fungsi lokal `formatAssessmentType` di AttemptPage |
| lesson (copy) | pelajaran | Literal; `labels.lessonSingular` default theme diubah WS-F |
| attempt | pengerjaan | "Riwayat attempt…" → "Riwayat pengerjaan…" |
| flashcard / FLASHCARDS | kartu belajar / KARTU BELAJAR | Literal |
| Review SRS / SRS / kartu review | Pengulangan / kartu pengulangan | Literal; tombol terstandar: `Tambahkan ke Pengulangan`, `Sudah di Pengulangan` (pertahankan makna kalimat per titik) |
| dictation | latihan mendengar dan menulis | Judul/aria/toast sesuai konteks |
| shadowing | meniru pengucapan | Literal |
| cheat sheet | ringkasan — "Ringkasan Tata Bahasa" | Nav/heading/button |
| simulator (heading/label) | simulasi | Literal |
| XP | poin | Semua string tampil (`+10 XP` → `+10 poin`, `Total XP` → `Total poin`) |
| streak | rentetan hari belajar | Frasa per konteks kalimat |
| mnt | menit | Literal |

## 4. Wave 0 — supervisor (sebelum subagent jalan)
- [x] `src/components/displayLabels.ts`: `levelLabel`, `difficultyLabel`, `assessmentTypeLabel`
- [x] Plan doc ini

## 5. Workstream paralel (file lock ketat)

| ID | Area | File yang boleh disentuh | Fokus |
|---|---|---|---|
| WS-A | Alur ujian | `AttemptPage.tsx`, `PracticePage.tsx`, `PlacementPage.tsx`, `SimulatorPage.tsx`, `SimulatorDetailPage.tsx` | attempt/lesson copy, `assessmentTypeLabel`, difficulty select+label, `mnt`→`menit`, heading Simulator |
| WS-B | Alur belajar | `DashboardPage.tsx`, `LessonPage.tsx`, `LessonFlashcardsPage.tsx`, `ModulePage.tsx`, `PathPage.tsx` | lesson copy agresif, flashcard→kartu belajar, XP toast/chip, levelLabel di 4 titik |
| WS-C | Referensi/detail | `GrammarPage.tsx`, `GrammarDetailPage.tsx`, `CheatSheetPage.tsx`, `KanjiDetailPage.tsx`, `VocabularyDetailPage.tsx`, `DictionaryPage.tsx`, `KanaPage.tsx` | Cheat Sheet→Ringkasan, levelLabel 7 titik, wording Pengulangan (toast+button) |
| WS-D | Komponen/layout | `src/components/AppLayout.tsx`, `StudyStatsCard.tsx`, `LessonBlocksRenderer.tsx`, `ThemeVisuals.tsx`, `SpeechPlayer.tsx`, `StatusText.tsx`, `ErrorBoundary.tsx`, komponen lain di `src/components/` | Nav/copy layout, XP/review→poin/pengulangan, streak, verifikasi komponen lain |
| WS-E | Halaman pendukung | `ReviewPage.tsx`, `DictationPage.tsx`, `MistakesPage.tsx`, `ProgressPage.tsx`, `PersonalVocabularyPage.tsx`, `PersonalVocabularyFormPage.tsx`, `SettingsPage.tsx`, `WeaknessDrillPage.tsx`, `WritingSessionPage.tsx`, `ConjugationPage.tsx`, `NotFoundPage.tsx` | dictation/shadowing, Review/SRS→Pengulangan, XP/streak di Progress/Settings, sanitasi tampilan catatan lama di PersonalVocabularyPage |
| WS-F | Tema + service strings | `src/theme/themes.ts`, `src/services/*.ts` (hanya string yang tampil ke user: error/toast/message), `src/services/storageErrorToast.ts` bila ada | `lessonSingular`, `navReview`, `reviewTitle`, `simulatorTitle` di semua tema yang mendefinisikannya; sapu sisa jargon di pesan service |
| WS-G | Audit route (read-only, tanpa edit) | — (tidak boleh edit file apa pun) | Laporan dampak migrasi URL slug: route, target `Link`/`navigate`, assertion e2e ber-URL kode, opsi + rekomendasi |

Aturan main semua subagent:
1. Hanya file dalam lock; file lain dilarang disentuh (termasuk `e2e/`, `src/data/`, `audit/build-expectations.json`, helper Wave 0).
2. Jangan jalankan `build`/`test`/gate penuh (paralel bisa konflik `dist/`); cukup pastikan tidak ada sisa referensi ke nama lama di file-nya sendiri. Gate dilakukan supervisor setelah merge.
3. Perubahan hanya teks tampil/label; jangan ubah logika, routing, data, key React, `data-testid`, atau nilai enum internal (`difficulty` value di `<option value>` tetap `easy|medium|hard`, hanya teksnya berubah).
4. Laporkan: daftar perubahan per file (sebelum→sesudah), assertion e2e yang kemungkinan patah karena teks berubah, dan sisa jargon yang ditemukan di luar daftar audit.

## 6. Gate supervisor setelah merge
1. `git diff` per file — pastikan tidak ada file di luar lock berubah
2. Ulangi scan audit A/B/C — target: 0 kode ID tampil, 0 `Level L{1,2,3}` mentah, 0 jargon glosarium di string tampil
3. `npm run typecheck` → `npm run lint` → `npm test` → `npm run test:component` → `npm run build` → `npm run bundle:check`
4. Perbaiki assertion e2e yang patah karena perubahan teks (`grep e2e` untuk string lama), tanpa mengubah perilaku yang diuji
5. Putuskan Tier 2 (URL slug) dari laporan WS-G bersama user sebelum ada migrasi route

## 7. Definition of Done
- Semua metrik §1 = 0 di scan ulang supervisor
- Gate §6 hijau; tidak ada file di luar lock tersentuh subagent
- Laporan WS-G (route) tersedia; keputusan URL dicatat sebagai tindak lanjut eksplisit
