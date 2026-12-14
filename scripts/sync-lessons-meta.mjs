// Sync src/data/lessons-meta.json from src/data/lessons/<area>/*.json.
// lessons-meta.json is exactly the full lesson minus `blocks` and
// `contentHash` (per AGENTS.md). There was no generator for it; this script
// is that generator. Entries are ordered by pathPosition to match the
// existing file order.
//
// Usage:
//   node scripts/sync-lessons-meta.mjs          # rewrite lessons-meta.json
//   node scripts/sync-lessons-meta.mjs --check  # report only, exit 1 on drift
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'src/data');
const META_PATH = path.join(DATA_DIR, 'lessons-meta.json');
const checkOnly = process.argv.includes('--check');

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.json')) out.push(full);
  }
  return out;
}

const lessonFiles = walk(path.join(DATA_DIR, 'lessons')).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const metas = lessonFiles.map((file) => {
  const lesson = JSON.parse(fs.readFileSync(file, 'utf8'));
  const { blocks: _blocks, contentHash: _hash, ...meta } = lesson;
  return meta;
});
metas.sort((a, b) => a.pathPosition - b.pathPosition);

const generated = JSON.stringify(metas, null, 2) + '\n';

if (checkOnly) {
  const existing = fs.readFileSync(META_PATH, 'utf8');
  const existingMetas = JSON.parse(existing);
  // Semantic compare (parsed content), not raw text: line endings in the
  // working tree may differ (CRLF vs LF) without any content drift.
  if (JSON.stringify(existingMetas) === JSON.stringify(metas)) {
    console.log(`lessons-meta.json in sync (${metas.length} lessons)`);
    process.exit(0);
  }
  const byId = new Map(existingMetas.map((m) => [m.contentKey, m]));
  const drift = [];
  for (const meta of metas) {
    const cur = byId.get(meta.contentKey);
    if (!cur) drift.push(`${meta.contentKey}: missing from lessons-meta.json`);
    else if (JSON.stringify(cur) !== JSON.stringify(meta)) drift.push(`${meta.contentKey}: content differs`);
  }
  for (const m of existingMetas) {
    if (!metas.some((g) => g.contentKey === m.contentKey)) drift.push(`${m.contentKey}: present in meta but no lesson file`);
  }
  console.error(`lessons-meta.json DRIFT (${drift.length} problem(s)):`);
  for (const line of drift.slice(0, 50)) console.error(`  ${line}`);
  process.exit(1);
}

fs.writeFileSync(META_PATH, generated);
console.log(`lessons-meta.json rewritten (${metas.length} lessons)`);
