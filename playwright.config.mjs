// `npm test` runs every file in tests/ against the real game, served by serve.mjs.
import {defineConfig} from '@playwright/test';

const port = 8790;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  retries: 1,                 // absorbs a rare timing blip; a real break fails twice
  reporter: [['line']],
  timeout: 30_000,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: 'chromium',
    screenshot: 'only-on-failure',
    launchOptions: {args: ['--autoplay-policy=no-user-gesture-required']},
  },
  webServer: {command: `node serve.mjs ${port}`, url: `http://127.0.0.1:${port}/`, reuseExistingServer: false},
});
