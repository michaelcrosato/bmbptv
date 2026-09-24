// `npm run e2e` runs tests/*.spec.ts in Chromium against the e2e build on the Vite dev server.
import {defineConfig} from '@playwright/test';

const port = Number(process.env.BMBP_TEST_PORT) || 27183;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 3,
  forbidOnly: true,
  retries: 0,
  reporter: [['line']],
  timeout: 30_000,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: 'chromium',
    screenshot: 'only-on-failure',
    launchOptions: {args: ['--autoplay-policy=no-user-gesture-required']},
  },
  webServer: {command: `npx vite --mode e2e --port ${port} --strictPort`, url: `http://127.0.0.1:${port}/`, reuseExistingServer: false},
});
