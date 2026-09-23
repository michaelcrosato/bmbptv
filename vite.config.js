// Vite: `npm run dev` serves the modules directly (edits show up on reload); `npm run build` bundles the page into
// dist/site (the tests serve that build; Vercel publishes it). Sound files are referenced by path at run time, so the
// build copies them, with the privacy page and the cloud records files (scripts/cloud.mjs).
import { defineConfig } from 'vite';
import { cp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cloudFiles } from './scripts/cloud.mjs';
import { legacyMiddleware, recordingMiddleware } from './scripts/dev-endpoints.mjs';

export default defineConfig(({ mode }) => ({
  root: '.',
  publicDir: false,
  appType: 'mpa',
  server: {
    port: Number(process.env.PORT) || 3000,
    strictPort: !!process.env.PORT,
    host: process.argv.includes('--lan') || process.argv.includes('--host') ? true : '127.0.0.1',
    fs: { strict: true, deny: ['.git/**', '.agent/**', 'docs/**', 'tests/**', 'recordings/**', 'dist/**', '.legacy/**'] },
    // WHY: test output and recordings land inside the project; watching them would reload the page mid-test.
    watch: { ignored: ['**/dist/**', '**/tests/**', '**/recordings/**', '**/docs/**', '**/.legacy/**', '**/test-results/**'] },
  },
  build: {
    outDir: process.env.BMBP_OUT_DIR || 'dist/site',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: true,
    // WHY: snapshots hash function names (stableCanon) and the styling is checked computed-property by computed-property;
    // unminified output keeps both exactly as in development.
    minify: false,
    cssMinify: false,
    reportCompressedSize: false,
  },
  plugins: [
    {
      name: 'bmbp-dev-endpoints',
      configureServer(server) {
        server.middlewares.use(recordingMiddleware);
        server.middlewares.use(legacyMiddleware);
      },
    },
    {
      name: 'bmbp-copy-runtime-assets',
      apply: 'build',
      // WHY: writeBundle (not closeBundle, which can run more than once per build); cp merges into what exists.
      async writeBundle(options) {
        await cp('assets/audio', join(options.dir, 'assets/audio'), { recursive: true, force: true });
        await cp('privacy.html', join(options.dir, 'privacy.html'), { force: true });
        for (const [name, text] of await cloudFiles()) await writeFile(join(options.dir, name), text);
      },
    },
  ],
  logLevel: mode === 'test' ? 'warn' : 'info',
}));
