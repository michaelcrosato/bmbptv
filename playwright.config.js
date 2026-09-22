import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.BMBP_TEST_PORT || 47317);

export default defineConfig({
  testDir: 'tests/smoke',
  timeout: 60_000,
  retries: 0,
  forbidOnly: true,
  reporter: 'line',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: String(PORT) },
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
  },
});
