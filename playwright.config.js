import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/smoke',
  timeout: 60_000,
  retries: 0,
  reporter: 'line',
  use: { baseURL: 'http://127.0.0.1:4317', browserName: 'chromium' },
  webServer: {
    command: 'node scripts/serve.mjs', env: { PORT: '4317' },
    url: 'http://127.0.0.1:4317',
    reuseExistingServer: false,
  },
});
