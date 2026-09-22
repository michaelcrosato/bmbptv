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
    { name: 'replay', testDir: 'tests/replay', testMatch: '*.spec.js' },
  ],
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: String(PORT) },
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
  },
});
