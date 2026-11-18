// Vite serves and builds the game; Vitest runs the unit tests beside the code.
// Ports: 27182 to play, 27183 (or BMBP_TEST_PORT) for browser tests. strictPort: a busy port fails loudly.
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {defineConfig} from 'vitest/config';
import {iconDataUri} from './tools/hub-icon.mjs';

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

const testPort = Number(process.env.BMBP_TEST_PORT) || 27183;

export default defineConfig(({mode}) => ({
  define: {__BMBP_BUILD__: JSON.stringify(mode === 'test' ? 'test' : buildHash())},
  server: {host: '127.0.0.1', port: mode === 'e2e' ? testPort : 27182, strictPort: true},
  preview: {host: '127.0.0.1', port: 27182, strictPort: true},
  // The main bundle's budget is 320 KB gzipped (design 2.8, see AGENTS.md); Vite's default warning is lower.
  // One script and one stylesheet (Dev Mode and the editor included): tools/one-file.mjs puts them inside bmbptv.html.
  build: {outDir: 'dist', target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1200, cssCodeSplit: false,
    rolldownOptions: {output: {codeSplitting: false}}},
  plugins: [{
    // The e2e mode boots the test composition root, which adds the test API.
    name: 'bmbp-test-root',
    transformIndexHtml: html => mode === 'e2e' ? html.replace('/src/main.ts', '/src/main-test.ts') : html,
  }, {
    // 52in1 (AI Hub Session Protocol v1): the session client is the page's first script, pasted unmodified, and the
    // catalogue's icon is the game's own emblem, drawn in code (tools/hub-icon.mjs).
    name: 'bmbp-hub-head',
    transformIndexHtml: html => html
      .replace('<!-- aihub-session -->', () => `<script>\n${readFileSync('tools/hub/session.js', 'utf8')}</script>`)
      .replace('<link rel="icon" href="hub:icon">', () => `<link rel="icon" href="${iconDataUri()}">`),
  }],
  // Few workers: many agents may run tests at once on one machine.
  test: {include: ['src/**/*.test.ts', 'tools/**/*.test.ts'], setupFiles: ['tools/test-setup.ts'],
    environment: 'node', reporters: ['dot'], maxWorkers: 3},
}));
