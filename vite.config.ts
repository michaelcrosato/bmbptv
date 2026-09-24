// Vite serves and builds the game; Vitest runs the unit tests beside the code.
// Ports: 27182 to play, 27183 (or BMBP_TEST_PORT) for browser tests. strictPort: a busy port fails loudly.
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import type {Plugin} from 'vite';
import {defineConfig} from 'vitest/config';
import {cloudConfig} from './tools/cloud-config.ts';

// Co-op players must run the same game: a hash of every file the simulation, rooms and the network use.
function buildHash(): string {
  const hash = createHash('sha256');
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith('.ts') && !path.endsWith('.test.ts')) hash.update(path).update(readFileSync(path));
    }
  };
  for (const dir of ['core', 'content', 'tuning', 'sim', 'rooms', 'net']) walk(join('src', dir));
  return hash.digest('hex').slice(0, 16);
}

// cloud-config.json switches online records on where the host supplies the database's public values (Vercel): the
// build writes it and the dev server answers with the same file. Browser tests always run with records offline.
function cloudConfigFile(mode: string): Plugin {
  const text = () => JSON.stringify(mode === 'e2e' ? {enabled: false} : cloudConfig(process.env));
  return {
    name: 'bmbp-cloud-config',
    configureServer: server => {
      server.middlewares.use('/cloud-config.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(text());
      });
    },
    generateBundle() { this.emitFile({type: 'asset', fileName: 'cloud-config.json', source: text()}); },
  };
}

const testPort = Number(process.env.BMBP_TEST_PORT) || 27183;

export default defineConfig(({mode}) => ({
  define: {__BMBP_BUILD__: JSON.stringify(mode === 'test' ? 'test' : buildHash())},
  server: {host: '127.0.0.1', port: mode === 'e2e' ? testPort : 27182, strictPort: true},
  preview: {host: '127.0.0.1', port: 27182, strictPort: true},
  // The main bundle's budget is 320 KB gzipped (docs/CODEBASE-MAP-REWRITE.md 2.8); Vite's default warning is lower.
  build: {outDir: 'dist', target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1200},
  plugins: [{
    // The e2e mode boots the test composition root, which adds the test API.
    name: 'bmbp-test-root',
    transformIndexHtml: html => mode === 'e2e' ? html.replace('/src/main.ts', '/src/main-test.ts') : html,
  }, cloudConfigFile(mode)],
  // Few workers: many agents may run tests at once on one machine.
  test: {include: ['src/**/*.test.ts', 'tools/**/*.test.ts'], environment: 'node', reporters: ['dot'], maxWorkers: 3},
}));
