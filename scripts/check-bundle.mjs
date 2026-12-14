// Bundle budget guard: fail when the main entry chunk (the one referenced
// by dist/index.html) exceeds the gzip budget. Limit via
// BUNDLE_GZ_LIMIT_KB (default 200, set after Batch L landed at ~173 KB).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const dist = path.join(process.cwd(), 'dist');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const match = html.match(/src="(\/assets\/index-[^"]+\.js)"/);
if (!match) {
  console.error('check-bundle: main entry script not found in dist/index.html');
  process.exit(1);
}
const file = path.join(dist, match[1]);
const gz = zlib.gzipSync(fs.readFileSync(file)).length;
const kb = gz / 1024;
const limit = Number(process.env.BUNDLE_GZ_LIMIT_KB || 200);
console.log(`main chunk ${match[1]}: ${kb.toFixed(1)} KB gzip (budget ${limit} KB)`);
if (kb > limit) {
  console.error(`check-bundle: OVER BUDGET by ${(kb - limit).toFixed(1)} KB`);
  process.exit(1);
}
