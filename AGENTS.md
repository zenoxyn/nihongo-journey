# Nihongo Journey — agent notes

Indonesian-language JLPT N5 React SPA (no backend/account; progress is local-only). Trust executable sources (`package.json`, `.github/workflows/ci.yml`, `scripts/validate-content.ts`, `audit/build-expectations.json`, `vercel.json`) over `README.md` (its Scripts table is stale: `lint` is ESLint, not `tsc`) and over `audit/*.md` (historical plans/reports, not spec).

## Commands

Node 22+, npm only (`package-lock.json`; a committed `bun.lock` exists but CI uses `npm ci` — ignore it).

```bash
npm run dev              # Vite on http://localhost:3000
npm run content:validate # Zod schemas + referential integrity + exact counts for src/data/
npm run typecheck        # tsc --noEmit (separate from lint)
npm run lint             # eslint src e2e scripts/validate-content.ts (0 errors, ~21 intentional warnings — see eslint.config.js)
npm test                 # node:test via tsx: src/services/__tests__/ + src/theme/__tests__/ only
npm run test:component   # tsx --test src/components/__tests__/*.test.tsx (jsdom, see Testing)
npm run build            # prebuild runs content:validate first, then vite build -> dist/
npm run bundle:check     # main entry chunk must stay <=200 KB gzip (BUNDLE_GZ_LIMIT_KB env)
npx playwright test e2e/persistence.spec.ts  # single e2e file; config auto-builds + previews on :4173
```

Verify in CI order (`.github/workflows/ci.yml`): `content:validate -> typecheck -> lint -> test -> test:component -> build -> bundle:check`. E2E is a separate job (first run: `npx playwright install chromium`; all projects incl. mobile reuse the Chromium engine — no WebKit needed). Focused unit test: `npx tsx --test src/services/__tests__/GradingService.test.ts`.

## Architecture wiring

- Entry: `index.html` -> `src/main.tsx` -> `src/App.tsx` (all routes `lazy()`, providers `ErrorBoundary > ThemeProvider > AppProvider > RouterProvider`).
- Alias `@` = **repo root**, not `src/` (both `vite.config.ts` and `tsconfig.json`). Imports look like `@/src/components/...` — don't "fix" them to `@/components/...`.
- `src/content/contentRegistry.ts` is the only content access layer. Most datasets are **lazy-loaded into mutable arrays that start empty**: callers must `await` the loader (`loadVocabulary()`, `loadQuestionsForModules()`, `loadQuestionsForAssessment()`, `loadAssessmentById()`, `loadLessonById()`, …) before the synchronous getters (`getQuestionById()`, …) return anything. Registration is in-place/idempotent. Don't replace these with static imports — that defeats the chunk split and breaks the bundle budget. Lesson metadata (`src/data/lessons-meta.json`) is eager; full lesson bodies load on demand and replace the meta entry.
- State: services in `src/services/` are stateless classes over storage, constructed once in `src/context/AppContext.tsx` and exposed as `useApp().services`. They mutate storage directly (no React state), so pages must call `bumpRevision()` after writes and depend on `revision` to re-read/re-render.
- Styling: Tailwind v4 via `@tailwindcss/vite` (no `tailwind.config.*`). Theming is CSS variables in `src/index.css` under `:root[data-theme][data-theme-mode]` (`default|rpg|travel` × `light|dark`) plus `.theme-card`/`.theme-btn-*` primitives — restyle via variables/utilities, not hardcoded colors.

## Editing learning content (`src/data/**/*.json`) — main trap

Any JSON edit under `src/data/` must, in order:

1. Recompute each touched entry's `contentHash` = `sha256(JSON.stringify(entry without contentHash))` (validator `scripts/validate-content.ts:53-67`). Recompute in Node/JS to match exactly (key order matters; don't use Python `json.dumps` defaults).
2. If an entity count changed, update `audit/build-expectations.json` (`expected_build_counts`) to match — the validator enforces exact counts, plus unique `contentKey`s, referential integrity, `curriculum/path.json` 1:1 with `pathPosition`, all 12 question types, `isScorable === (questionType !== 'flashcard')`, `PRAC-`/`EVAL-` assessments with >=5 scorable questions for every `hasEvaluation` lesson, 104 hiragana + 116 katakana.
3. If a lesson under `src/data/lessons/<area>/` changed, keep `src/data/lessons-meta.json` in sync: it is exactly the full lesson minus `blocks` and `contentHash` (verified for all 128). There is **no generator script** for it — sync it manually/by script yourself. Stale meta silently shows wrong titles/metadata (validator doesn't cross-check it).
4. Run `npm run content:manifest` (regenerates `src/data/manifest.json` file + manifest hashes; CRLF normalized to LF, code-point sort — keep files LF per `.gitattributes`), then `npm run content:validate`. Skipping step 4 fails the build via `prebuild`.
5. Listening scripts additionally require a generated MP3 at `public/audio/listening/<contentKey>.mp3` plus a matching entry in `public/audio/manifest.json`: `py scripts/generate-audio.py` (needs `edge_tts` + internet). Reading passages must have `audioPath: null`.
6. Stroke-order data (`datasets/writing-system/stroke-order.json`, KanjiVG CC BY-SA) is regenerated only via `py scripts/generate-stroke-order.py` (internet; KanjiVG pin is SHA-locked in the script — don't float it).

Schemas live in `src/schemas/content.ts`; types in `src/types/content.ts`. `datasets/verbs/verbs-n5.json` is imported directly by `ConjugationPage` and is not schema-validated, but it is still manifest-hashed.

## Persistence (local-first) quirks

- Storage keys and `CURRENT_SCHEMA_VERSION` (currently 1) are in `src/types/user.ts` (`STORAGE_KEYS`); migrations go in `src/persistence/migration.ts`.
- `LocalStorageAdapter` is the synchronous source of truth; the browser path wraps it in `HybridStorageBackend` (LocalStorage + IndexedDB mirror, with per-key overflow to IndexedDB on quota). Overflowed keys are **not** in LocalStorage — don't read user data keys directly from `localStorage`. `AppProvider` blocks rendering until `storage.ready` (overflow hydration + migrations + import-journal recovery) resolves.
- Corrupt stored JSON is quarantined to `<key>:corrupt` and dropped (per-item `safeParse` filtering) rather than crashing boot — preserve that behavior when touching the adapter.
- Theme keys (`nihongo-journey-theme`, `nihongo-journey-theme-mode`, in `src/theme/themes.ts`) are separate from the `nihongo:*` data keys and are read by both the inline script in `index.html` and `src/theme/themeStorage.ts`.

## PWA / deploy gotchas

- `public/sw.js` is hand-written. `CACHE_NAME = '__CACHE_VERSION__'` is replaced at build time by the `sw-cache-version` plugin in `vite.config.ts` — never hardcode/bump a version there. A new worker does **not** `skipWaiting` on its own: `src/main.tsx` (prod-only registration) dispatches `nihongo:update-available`, and the app prompts the user before posting `SKIP_WAITING`.
- Another `vite.config.ts` build plugin copies `src/assets/` -> `dist/src/assets/` (currently a no-op; the directory doesn't exist) so root-relative `/src/assets/...` URLs resolve in prod.
- The inline pre-paint theme script in `index.html` is pinned by hash in the CSP `script-src` in `vercel.json` (`'sha256-wIME4v…='`, currently matching). Editing that script without recomputing the hash silently breaks it **in production only**. Recompute: `sha256-` + base64(sha256(exact script body)).
- `vercel.json` provides the SPA rewrite and security headers; `/assets/*` is immutable-cached.

## Testing quirks

- No Vitest/Jest: unit tests use `node:test` + `node:assert/strict` run through `tsx`. `npm test` deliberately excludes component tests.
- Component tests must `import './setup-dom'` first (`src/components/__tests__/setup-dom.ts` installs jsdom globals incl. `IS_REACT_ACT_ENVIRONMENT`) and wrap renders in `AppProvider`, flushing the storage-ready gate with `await act(async () => {})` before asserting.
- ESLint downgrades `react-hooks/purity`, `react-hooks/set-state-in-effect`, and two `jsx-a11y` click rules to `warn` on purpose (see `eslint.config.js` comments); ~21 warnings + exit 0 is the healthy baseline. Don't "fix" them by removing load-once effects.

## Language convention

UI copy, toasts, and user-facing errors are **Indonesian** (`<html lang="id">`); identifiers and most comments are English. Keep new UI strings in Indonesian.
