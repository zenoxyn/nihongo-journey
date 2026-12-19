# Nihongo Journey

**A structured, self-paced Japanese learning platform in Indonesian, from absolute beginner to JLPT N5 readiness.**

<div align="center">

[![Live Demo](https://img.shields.io/badge/Live%20Demo-nihongo--journey--n5.vercel.app-000000?logo=vercel&logoColor=white)](https://nihongo-journey-n5.vercel.app/)
![React](https://img.shields.io/badge/React%2019-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3E67B1?logo=zod&logoColor=white)

</div>

**🔗 Live demo: [nihongo-journey-n5.vercel.app](https://nihongo-journey-n5.vercel.app/)**

## Why This Project

I built this because I wanted to learn Japanese myself, and most good learning material online is written in English. Nihongo Journey is a personal study space in Indonesian that is:

- **Structured**: lessons run in order from hiragana and katakana to a JLPT N5 simulation, so there is always a clear next step.
- **All in one place**: writing systems, vocabulary, grammar, kanji, reading, listening, and practice questions live in a single app.
- **Self-contained**: progress is saved on your device (offline-friendly), with no account or server required.
- **Free and open**: anyone learning Japanese can use, study, and modify it.

## Features

- **6 structured modules**: Japanese Writing Systems, Vocabulary, Grammar, Kanji, Reading & Listening, and JLPT N5 Preparation
- **Kana practice** (hiragana and katakana) including dakuten, handakuten, yōon, sokuon, and chōon
- **Dictionary and vocabulary** with search, entry details, and user-created personal vocabulary
- **Grammar** with sentence patterns, particles, and example sentences
- **Kanji** with onyomi, kunyomi, stroke count, and usage examples
- **Reading and listening** based on scripts, with a built-in speech player
- **Exercises and quizzes**, plus JLPT N5-style simulations
- **Scheduled review and spaced repetition** to reinforce memorization
- **Mistake notebook** that collects wrong answers and drills them back to correct
- **Progressive writing practice** (guided tracing that fades to writing from memory) for kana and kanji
- **Grammar SRS and verb/adjective conjugation trainer**, plus **dictation and shadowing** listening practice
- **Placement test** that can skip whole modules you already know, a **weakness drill / mastery map** that targets your mistakes, and a **study planner** that paces lessons toward a target exam date
- **Strict single-section timer mode** (opt-in) for JLPT N5 simulations, plus playback-speed and hide-transcript controls in listening practice
- **Installable PWA** with offline shell, plus a printable grammar cheat sheet
- **Gamification**: XP, streaks, and achievements to stay motivated
- **Visual themes**: `default`, `rpg`, and `travel`, each with light and dark modes
- **Local-first progress**: study data stays on-device via a hybrid LocalStorage + IndexedDB (`idb`) backend — LocalStorage is the synchronous source of truth and IndexedDB mirrors it / takes per-key overflow on quota — plus data export and import (including Anki-friendly CSV)

## Tech Stack

| Layer | Technology |
| ----- | ---------- |
| UI | React 19, TypeScript |
| Build | Vite 8 |
| Styling | Tailwind CSS v4 |
| Routing | React Router v8 (single-page app) |
| Validation | Zod (content schema validation) |
| Persistence | LocalStorage + IndexedDB (`idb`) hybrid backend |
| Icons and motion | lucide-react, motion |
| Deployment | Vercel |

## Learning Content

All content is stored as structured JSON in `src/data/`.

| Category | Count |
| -------- | ----- |
| Modules | 6 |
| Units | 50 |
| Lessons | 128 |
| Kana characters | 220 |
| Vocabulary entries | 1001 |
| Kanji entries | 179 |
| Grammar patterns | 74 |
| Grammar examples | 444 |
| Questions | 4200 |
| Assessments | 292 |
| Reading passages | 75 |
| Listening scripts | 56 |

Content is validated automatically on `prebuild` and in the CI workflow (`.github/workflows/ci.yml`). Expected counts are stored in `audit/build-expectations.json`.

## Getting Started

**Prerequisite:** Node.js 22+

```bash
git clone https://github.com/zenoxyn/nihongo-journey.git
cd nihongo-journey
npm install
npm run dev
```

The app runs at `http://localhost:3000`.

### Scripts

| Script | Description |
| ------ | ----------- |
| `npm run dev` | Start the Vite dev server on port 3000 |
| `npm run content:validate` | Validate schemas, reference integrity, and data counts in `src/data/` |
| `npm run content:manifest` | Regenerate `src/data/manifest.json` (file list + hashes) after editing content JSON |
| `npm run typecheck` | Type check with `tsc --noEmit` |
| `npm run lint` | Lint with ESLint (`src/`, `e2e/`, `scripts/validate-content.ts`) |
| `npm test` | Run unit tests (`node:test` via `tsx`) in `src/services/__tests__/` and `src/theme/__tests__/` |
| `npm run test:component` | Run jsdom component tests in `src/components/__tests__/` |
| `npm run build` | Production build to `dist/` (runs `content:validate` first via `prebuild`) |
| `npm run bundle:check` | Fail if the main entry chunk exceeds the 200 KB gzip budget |
| `npm run preview` | Preview the production build |
| `npm run clean` | Remove `dist/` and `server.js` |

## Project Structure

```text
src/
├── components/     # Shared UI (layout, renderers, speech player, etc.)
├── config/         # App configuration (gamification, review)
├── content/        # Learning content registry and access
├── context/        # React context (app state)
├── data/           # Learning content (JSON)
│   ├── curriculum/ # Modules, units, and learning path order
│   ├── datasets/   # Kana, vocabulary, kanji, grammar, questions, examinations, verbs
│   ├── lessons/    # Lessons per area/module
│   └── references/ # Source catalog
├── hooks/          # React hooks (e.g. PWA install)
├── pages/          # App pages (dashboard, dictionary, kana, practice, etc.)
├── persistence/    # LocalStorage/IndexedDB hybrid backend + migrations
├── schemas/        # Zod schemas for content validation
├── services/       # Business logic (grading, progress, review, XP, export/import)
├── theme/          # Theme system and tests
└── types/          # Shared TypeScript types
```

Outside `src/`: `e2e/` (Playwright specs), `public/` (PWA manifest, service worker, audio), `scripts/` (content validation, manifest/bundle checks, audio & stroke-order generators), and `audit/build-expectations.json` (exact content counts enforced by the validator).

## Testing and CI

- Unit tests (`node:test` via `tsx`, no Jest/Vitest) live in `src/services/__tests__/` and `src/theme/__tests__/`; jsdom component tests live in `src/components/__tests__/` and run separately via `npm run test:component`.
- E2E tests are Playwright specs in `e2e/` (all projects reuse Chromium). First run: `npx playwright install chromium`, then e.g. `npx playwright test e2e/persistence.spec.ts`.
- The main CI job runs, in order: `content:validate` → `typecheck` → `lint` → `test` → `test:component` → `build` → `bundle:check`, on every push and pull request to `main`.
- A separate CI `e2e` job runs the smoke-critical subset (device-smoke, reading-gloss, persistence, pwa) on pull requests, and the full suite on pushes to `main`.

## Deployment

Deployed on **Vercel**. `vercel.json` provides an SPA rewrite to `index.html`, security headers (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`), immutable caching for `/assets/*`, and no-cache headers for `sw.js` / `manifest.webmanifest`.

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

Note: the stroke-order dataset (`src/data/datasets/writing-system/stroke-order.json`) is derived from [KanjiVG](https://kanjivg.tagaini.net) and remains under CC BY-SA 3.0; attribution is shown in the app wherever the diagrams appear.

## Author

**Novanda Ega Arenta** ([@zenoxyn](https://github.com/zenoxyn))
Informatics Engineering student, Universitas Negeri Surabaya (UNESA)
