# Plan Tier 2 — URL Bersih Tanpa Kode Internal

**Status:** PLAN SAJA. Eksekusi **besok**, setelah keputusan di §10 diambil di awal sesi.
**Baseline:** commit `35a2e41` (Tier 1 UI copy sudah bersih total — kode ID tidak lagi tampil di UI).
**Sumber:** laporan audit read-only WS-G (sesi sebelumnya) + `audit/technical-terms-plan.md` §2.4/§6.5.

## 1. Tujuan & definisi selesai

URL kanonik yang dihasilkan aplikasi **tidak lagi mengandung kode internal** (`MOD-001`, `LES-KAN-008`, `PRAC-LES-…`) untuk semua route konten. Syarat bersamaan:

1. **Link lama (bookmark/shared) tetap berfungsi** lewat resolver legacy → redirect kanonik.
2. **Storage TIDAK dimigrasi.** Semua nilai tersimpan (`lessonId`, `assessmentId`, `targetId` = contentKey) tetap persis seperti sekarang; URL hanya lapisan lookup di batas halaman.
3. Pengecualian terdokumentasi (tidak bisa di-slug secara bermakna):
   - `/attempts/att_<uuid>` — attempt tidak punya judul; slug akan butuh nomor urut persisten + migrasi. Tetap opaque id.
   - `/personal-vocabulary/pvoc_<uuid>/edit` — slug dari kata tidak stabil (kata bisa diedit user, duplikat tidak dicegah).
   - `/kana?char=<glyph>` — justru sudah bersih: param glyph kanji/kana asli (fallback dual-format sudah ada, nol kerja resolver).

## 2. Inventaris route berkode (`src/App.tsx`)

| Route | Param = | Isi param sekarang |
|---|---|---|
| `modules/:moduleId` | ModulePage | Module contentKey `MOD-001..006` (punya `position` 1–6) |
| `lessons/:lessonId` (+`/flashcards`, `/practice`, `/evaluation`) | LessonPage / LessonFlashcardsPage / AttemptPage | Lesson contentKey `LES-*` (128 lesson, `pathPosition` unik 1–128) |
| `vocabulary/:vocabId` | VocabularyDetailPage | `VOC-001..1001` |
| `kanji/:kanjiId` | KanjiDetailPage | `KAN-001..179` (glyph unik 179/179) |
| `grammar/:grammarId` | GrammarDetailPage | `GRA-001..074` |
| `simulator/:simulationId` | SimulatorDetailPage | `SIM-001..005` |
| `assessments/:assessmentId/attempt` | AttemptPage | Heterogen: `PRAC-LES-*`/`EVAL-LES-*` (248), `PRC-*` (23 practice sets), `EXM-*` (16 module exams), `SIM-*` (5) |
| `attempts/:attemptId` | AttemptPage | `att_<uuid>` — pengecualian §1 |
| `personal-vocabulary/:id/edit` | PersonalVocabularyFormPage | `pvoc_<uuid>` — pengecualian §1 |
| `kana?char=` | KanaPage | contentKey `CHR-HIR/KAT-*` **atau glyph itu sendiri** (dual-format sudah didukung) |
| `practice?modul=` | PracticePage | Query `modul=MOD-00x` (select value = contentKey, dibandingkan ke `ps.moduleId`) |

Static sibling yang sudah bersih: `grammar/cheat-sheet`, `path`, `dictionary`, `review`, `mistakes`, `conjugation`, `weakness-drill`, `placement`, `dictation`, `practice`, `simulator`, `progress`, `settings`, `writing`.

## 3. Produsen URL (yang harus diubah ke builder kanonik)

Tidak ada path-builder terpusat hari ini — semua situs menulis template literal manual: **51 baris / 52 template** di pages+components + 5 baris di service/helper. Per route (ringkas):

- lessons (14): Dashboard ×2, Path, Module, LessonPage (ctaHref ×4 + prasyarat + flashcards/practice/evaluation), LessonFlashcards, AttemptPage; tersembunyi: `ProgressService.getRecentActivity()` href, `StudySessionHelpers.resolveAttemptBackHref()`
- modules (8): Dashboard, LessonPage (breadcrumb), Placement, Progress, AttemptPage (hardcoded `MOD-002/003/005` untuk drill), ThemeVisuals ×3; tersembunyi: StudySessionHelpers
- vocabulary (3) / kanji (4) / grammar (5): DictionaryPage, LessonPage (contentLinks), LessonBlocksRenderer (payload `vocab_id`/`kanji_id`/`grammar_id`)
- simulator (2) + assessments/attempt (6): SimulatorPage, SimulatorDetailPage, ModulePage, PracticePage ×2, LessonBlocksRenderer (payload `assessmentId`)
- attempts (3) & personal-vocabulary/:id/edit (2) & kana?char= (2): **tidak berubah** (kecuali kana glyph producer — lihat WS-U5)
- `state={{ from }}`: string pass-through slug-agnostic (dikonsumsi `resolveAttemptBackHref`, menerima string `/` apa pun) — hanya perlu ikut konsisten setelah producer berubah; tidak ada perubahan logika.

## 4. Konsumen yang mengasumsikan format contentKey (migration surface)

- `contentRegistry.ts`: `loadAssessmentById` dispatch prefix (`PRAC-/EVAL-/PRC-/SIM-/EXM-` → satu file; slug jatuh ke `loadAllAssessments()` — aman tapi memuat semua file), `PRAC-${lessonId}`/`EVAL-${lessonId}` synthesis, `loadLessonById` map-get + nama file `${id}.json`, switch `MOD-001..006` / `EXM_KIND_BY_MODULE`
- Halaman detail: `getModuleById`, `getLessonById` + `loadLessonById`, `getVocabularyById` (setelah `loadVocabulary()`), `getKanjiById` (setelah `loadKanji()`), `getGrammarById` (setelah `loadGrammar()`), `loadAssessmentById` + cek tipe simulasi, `PRAC-/EVAL-` synthesis di AttemptPage
- `LessonBlocksRenderer`: `params.lessonId ?? pathname.match(/\/lessons\/([^/]+)/)` lalu lookup judul untuk notes — slug harus di-resolve dulu atau lookup judul hilang (degrade aman ke fallback, tapi harus diperbaiki)
- Prefix-check yang slug-safe apa adanya: `from.startsWith('/lessons/')`, title-by-pathname di AppLayout, scroll-key by pathname
- `PracticePage`: `ps.moduleId !== moduleFilter` — query `?modul=` harus diterjemahkan ke contentKey atau dibandingkan via position

Karena dataset vocab/kanji/grammar/kana/assessments **lazy-loaded** (array kosong sampai loader jalan), peta nomor→contentKey untuk slug **belum ada sebelum loader resolve** — konsumen wajib resolve param SETELAH `ready` gate yang sudah ada di tiap halaman detail. Ini kendala sequencing utama (§7 WS-U1 harus selesai dulu).

## 5. Dampak e2e & unit test

- **14 file** memakai URL berkode via `goto` (`a11y`, `attempt-compact`, `audio`, `device-smoke`, `lesson-trace-nav`, `mistakes`, `mobile-simplicity`, `persistence`, `reading-gloss`, `save-sentence`, `scroll`, `simulator`, `stroke-tracer`, `writing-level`). **Lolos semua jika legacy resolver aktif** (param format lama tetap resolve).
- **5 file, ~13 assertion bentuk URL** patah bahkan dengan resolver legacy: `simulator.spec.ts` (`toHaveURL /assessments/SIM-001/attempt`, `href='/modules/MOD-002'`), `audio.spec.ts`, `lesson-trace-nav.spec.ts`, `scroll.spec.ts`, `mobile-simplicity.spec.ts`. Supervisor memperbarui ini di akhir (§7).
- Unit test: `StudySessionHelpers.test.ts` mengharapkan href `/modules/MOD-006`, `/lessons/LES-WS-001` — harus diperbarui ke bentuk kanonik baru.
- `result-actions.spec.ts` memakai `/attempts/att-test-result` — tidak terdampak (attempts pengecualian).

## 6. Storage — tidak ada perubahan

`STORAGE_KEYS` (`nihongo:*`) dan semua nilai tersimpan (`LessonProgress.lessonId`, `QuizAttempt.assessmentId`, `ReviewCard.targetId`, dll.) tetap contentKey/glyph apa adanya. Schema user `z.string().min(1)` tanpa regex format. **Migrasi URL tidak menyentuh storage, export/import, atau `src/data/` sama sekali** (contentHash tidak berubah).

## 7. Desain B-lite (yang akan dieksekusi besok bila disetujui)

Format kanonik: `{n}[-{slug}]` — `n` = nomor intrinsik stabil, **slug suffix kosmetik dan diabaikan resolver** (edit judul & tabrakan slug tidak akan pernah merusak/merampas link):

- `/modules/{position}-{slug}` → `/modules/2-kosakata`
- `/lessons/{pathPosition}-{slug}` (+ `/flashcards|practice|evaluation`) → `/lessons/2-hiragana-baris-a-i-u-e-o`
- `/vocabulary/{angka-akhir-contentKey}-{romaji}` → `/vocabulary/825-ichinichi`
- `/kanji/{n}-{meaning-slug}`, `/grammar/{n}-{slug}` → `/grammar/8-partikel-dan`
- `/simulator/sim-{n}-{slug}`; `/assessments/{kind}-{n}[-{slug}]/attempt` dengan `kind ∈ prac|eval` (n = pathPosition lesson), `exm{posisiModul}` (menjaga lazy-load satu file), `prc` (n = indeks di practice-sets.json), `sim`
- `/kana?char={glyph}` — tanpa kerja resolver
- `/practice?modul={posisiModul}` (opsional, §10)
- `/attempts/att_<uuid>`, `/personal-vocabulary/pvoc_<uuid>/edit` — tidak berubah

Resolver tinggal di `src/content/contentRegistry.ts` (satu-satunya lapisan akses konten):
- Builder murni dari contentKey saja (ekstrak angka akhir/tipe — tidak butuh lookup dataset; situs payload-only di LessonBlocksRenderer jadi trivial)
- Reverse map eager untuk modules/lessons (`position`/`pathPosition` → contentKey; lessons-meta eager)
- Reverse map lazy untuk vocab/kanji/grammar/assessments dibangun setelah loader masing-masing resolve; konsumen resolve di belakang `ready` gate yang sudah ada
- Legacy detect: param cocok `^(MOD|LES|VOC|KAN|GRA|SIM|EXM|PRC|PRAC|EVAL)-` → resolve sebagai contentKey, lalu `<Navigate replace>` ke URL kanonik (pertahankan subroute + search)

**Fixtures tabrakan wajib ada di unit test resolver:** slug `partikel-dan` ×4 (LES-GRA-005/007/008/009 — partikel Jepang hilang saat slugifikasi), grammar `kata-kerja-bentuk` ×2, vocab kata `一日` dua reading, kanji meaning `langit` ×2, romaji kana duplikat lintas script (`a`,`i`,`u`,… — tidak relevan karena kana pakai glyph).

## 8. Workstream eksekusi (besok, 2 wave)

**Wave 1 — supervisor/WS-U1 (harus pertama, jadi fondasi):**
- WS-U1: resolver + builder + reverse maps di `contentRegistry.ts` + unit test baru `src/content/__tests__/routeResolver.test.ts` (perlu cek pola test yang ada: `npm test` hanya menjalankan `src/services/__tests__/` + `src/theme/__tests__/` — tambahkan glob test baru ke script `test` di `package.json` atau taruh test di `src/services/__tests__/`… keputusan di awal eksekusi, jangan ubah script diam-diam)

**Wave 2 — paralel setelah U1 merge bersih (file lock):**
- WS-U2 (producers, services): `ProgressService.ts`, `StudySessionHelpers.ts`
- WS-U3 (producers, lesson core): `LessonBlocksRenderer.tsx`, `LessonPage.tsx`
- WS-U4 (producers, pages): `DashboardPage.tsx`, `PathPage.tsx`, `ModulePage.tsx`, `DictionaryPage.tsx`, `GrammarPage.tsx`, `CheatSheetPage.tsx`, `SimulatorPage.tsx`, `SimulatorDetailPage.tsx`, `PracticePage.tsx` (+ `?modul=`), `PlacementPage.tsx`, `ThemeVisuals.tsx`, `PersonalVocabularyPage.tsx`, `VocabularyDetailPage.tsx` (navigate edit), `LessonFlashcardsPage.tsx`, `ProgressPage.tsx`, `AttemptPage.tsx` (hanya producer `/attempts/…` tidak berubah — pastikan tidak tersentuh)
- WS-U5 (consumers): `ModulePage.tsx`, `LessonPage.tsx`, `LessonFlashcardsPage.tsx`, `AttemptPage.tsx` (mode practice/evaluation/assessment), `VocabularyDetailPage.tsx`, `KanjiDetailPage.tsx`, `GrammarDetailPage.tsx`, `SimulatorDetailPage.tsx`, `KanaPage.tsx` (glyph sudah dual-format; producer glyph di `LessonPage` + `LessonBlocksRenderer`)
- Catatan lock: `LessonPage.tsx`, `LessonBlocksRenderer.tsx`, `ModulePage.tsx`, `SimulatorDetailPage.tsx`, `DashboardPage.tsx` muncul di lebih dari satu workstream (producer + consumer) — **gabungkan per file ke satu pemilik** saat briefing besok (disarankan: file yang producer+consumer dikerjakan satu subagent utuh, jangan dipecah).

**Supervisor (setelah Wave 2):**
- Legacy redirect di `App.tsx` (atau per-halaman `<Navigate replace>` — putuskan saat implementasi; per-halaman lebih lokal)
- Update 5 file e2e assertion URL + `StudySessionHelpers.test.ts`; tambah e2e legacy-redirect (URL kode lama → kanonik)
- Gates: `content:validate` (tetap wajib hijau; tidak ada perubahan data) → `typecheck` → `lint` → `test` → `test:component` → `build` → `bundle:check`; jalankan e2e terdampak bila browser tersedia (`simulator`, `lesson-trace-nav`, `scroll`, `audio`, `mobile-simplicity`, `device-smoke`)

## 9. Risiko & rollback

- Risiko utama: urutan lazy-load (resolve sebelum loader = not-found palsu) → mitigasi: resolve di belakang `ready` gate yang sudah ada di tiap halaman detail.
- Risiko: tabrakan slug → mitigasi desain: resolver hanya membaca `n` (+ segmen kind), suffix diabaikan total.
- Risiko: regresi lazy-load asesmen → mitigasi: segmen `exm{posisiModul}` mempertahankan dispatch satu file.
- Rollback: revert commit producer (resolver tanpa pemakai tidak berbahaya); legacy dual-accept membuat kedua bentuk URL hidup berdampingan selama transisi.

## 10. Keputusan yang dibutuhkan di awal sesi besok

1. **Gas B-lite atau tetap A (URL kode dipertahankan)?** Rekomendasi audit WS-G: A untuk keamanan, B-lite bila targetnya "benar-benar nol istilah teknis di mana pun terlihat termasuk address bar". Plan ini disiapkan untuk B-lite.
2. `?modul=` ikut dinumerikkan, atau query practice dibiarkan?
3. Legacy: redirect kanonik (`<Navigate replace>`) atau dual-accept tanpa redirect (URL lama tetap tampil apa adanya di address bar)?
4. Prefix `att_`/`pvoc_` pada id opaque dibuang untuk record baru? Rekomendasi: tidak (kosmetik, nol manfaat, menyentuh generateId + test).

## 11. Definition of Done (Tier 2)

- Semua Link/navigate yang dihasilkan aplikasi memakai URL kanonik B-lite; tidak ada template literal berkode tersisa di `src/pages`, `src/components`, `src/services` (grep `/(lessons|modules|kanji|grammar|vocabulary|simulator|assessments)/\$\{[^}]*contentKey` = 0)
- URL kode lama (`/lessons/LES-KAN-008` dst.) tetap membuka halaman yang benar (redirect/resolve), dibuktikan e2e legacy
- `src/data/` dan storage user tidak berubah; `content:validate` tetap PASSED
- Gate CI penuh hijau + e2e terdampak hijau
