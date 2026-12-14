import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." still resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Injects CACHE_NAME into dist/sw.js from a hash of the built asset
      // filenames, so a new deploy always gets a fresh cache namespace
      // without anyone hand-bumping a version string in sw.js.
      {
        name: 'sw-cache-version',
        apply: 'build',
        closeBundle(): void {
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const swPath = path.join(distDir, 'sw.js');
          if (!fs.existsSync(swPath)) return;
          const assetsDir = path.join(distDir, 'assets');
          const names = fs.existsSync(assetsDir)
            ? fs.readdirSync(assetsDir).sort()
            : [];
          const hash = crypto
            .createHash('sha256')
            .update(names.join('\n'))
            .update(fs.readFileSync(swPath, 'utf8'))
            .digest('hex')
            .slice(0, 8);
          const sw = fs.readFileSync(swPath, 'utf8');
          fs.writeFileSync(swPath, sw.replaceAll('__CACHE_VERSION__', `nihongo-${hash}`));
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {},
  };
});
