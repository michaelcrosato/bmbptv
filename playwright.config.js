import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.BMBP_TEST_PORT || 47317);

export default defineConfig({
  timeout: 60_000,
  retries: 0,
  forbidOnly: true,
  fullyParallel: true,
  workers: process.env.BMBP_WORKERS ? Number(process.env.BMBP_WORKERS) : 8,
  reporter: 'line',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    browserName: 'chromium',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'smoke', testDir: 'tests/smoke' },
    // WHY: no tracing for replays; it snapshots the DOM on every page call and makes lockstep co-op 30x slower.
    { name: 'replay', testDir: 'tests/replay', testMatch: '*.spec.js', use: { trace: 'off' } },
  ],
  webServer: {
    // Builds the page with Vite into dist/site-<port>, then serves that build (BMBP_SITE_DIR serves another build instead).
    // BMBP_SERVE=vite tests the unbundled modules on Vite's dev server instead (npm run test:dev).
    command: process.env.BMBP_SERVE === 'vite' ? `npx vite --port ${PORT} --strictPort --logLevel warn` : 'node scripts/serve.mjs --build',
    env: { PORT: String(PORT), ...(process.env.BMBP_SITE_DIR ? { BMBP_SITE_DIR: process.env.BMBP_SITE_DIR } : {}) },
    timeout: 120_000,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
  },
});
