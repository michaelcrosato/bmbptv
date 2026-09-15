import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 2,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:3108',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', testMatch: /(?:smoke|menu-layout|room-editor-ui)\.spec\.mjs/, use: { ...devices['Pixel 7'] } },
    // Linux WebKit's cold page startup can consume ~20s of the total test budget.
    { name: 'webkit', timeout: 60_000, testMatch: /(?:smoke|menu-layout|room-editor-ui)\.spec\.mjs/, use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'node scripts/serve.mjs',
    // Keep ordinary browser checks offline even when .env.local connects the game.
    // Cloud tests provide their own isolated transport and database.
    env: { PORT: '3108', PUBLIC_SUPABASE_URL: '', PUBLIC_SUPABASE_PUBLISHABLE_KEY: '', PUBLIC_SUPABASE_ANON_KEY: '' },
    url: 'http://127.0.0.1:3108',
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
  },
});
