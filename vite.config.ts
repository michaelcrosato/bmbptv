// Vite serves and builds the game; Vitest runs the unit tests beside the code.
// Ports: 27182 to play, 27183 (or BMBP_TEST_PORT) for browser tests. strictPort: a busy port fails loudly.
import {defineConfig} from 'vitest/config';

const testPort = Number(process.env.BMBP_TEST_PORT) || 27183;

export default defineConfig(({mode}) => ({
  server: {host: '127.0.0.1', port: mode === 'e2e' ? testPort : 27182, strictPort: true},
  preview: {host: '127.0.0.1', port: 27182, strictPort: true},
  build: {outDir: 'dist', target: 'es2022', assetsInlineLimit: 0},
  plugins: [{
    // The e2e mode boots the test composition root, which adds the test API.
    name: 'bmbp-test-root',
    transformIndexHtml: html => mode === 'e2e' ? html.replace('/src/main.ts', '/src/main-test.ts') : html,
  }],
  // Few workers: many agents may run tests at once on one machine.
  test: {include: ['src/**/*.test.ts', 'tools/**/*.test.ts'], environment: 'node', reporters: ['dot'], maxWorkers: 3},
}));
