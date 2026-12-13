// Recompute src/data/manifest.json fileHashes + manifestHash after editing
// any JSON under src/data. Mirrors the hashing logic in validate-content.ts.
// Run: npm run content:manifest
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'src/data');
const MANIFEST_PATH = path.join(DATA_DIR, 'manifest.json');

function sha256(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input);
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

const fileHashes = {};
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.json') && entry.name !== 'manifest.json') {
      const rel = path.relative(DATA_DIR, full).replace(/\\/g, '/');
      fileHashes[rel] = sha256(fs.readFileSync(full, 'utf8'));
    }
  }
};
walk(DATA_DIR);

const sorted = Object.fromEntries(
  Object.entries(fileHashes).sort(([a], [b]) => a.localeCompare(b)),
);

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
manifest.generatedAt = new Date().toISOString();
manifest.fileHashes = sorted;
manifest.manifestHash = sha256(sorted);
fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Updated manifest: ${Object.keys(sorted).length} files, hash ${manifest.manifestHash}`);
