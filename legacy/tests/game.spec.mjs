// Smoke tests in headless Chromium: what a player would notice first if something broke.
import {test, expect} from '@playwright/test';

// Anything a player could hit: script errors, console errors, missing files.
function watchForProblems(page) {
  const problems = [];
  page.on('pageerror', error => problems.push(`page error: ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') problems.push(`console error: ${message.text()}`); });
  page.on('response', response => { if (response.status() >= 400) problems.push(`HTTP ${response.status()} ${response.url()}`); });
  page.on('requestfailed', request => problems.push(`request failed: ${request.url()} ${request.failure()?.errorText}`));
  return problems;
}

test('title screen shows the drawn show art', async ({page}) => {
  const problems = watchForProblems(page);
  await page.goto('/');
  await expect(page.locator('#showEnter')).toBeVisible();
  for (const selector of ['.show-stage', '.show-splash-logo']) {
    const width = await page.locator(selector).evaluate(img => img.complete ? img.naturalWidth : 0);
    expect(width, `${selector} should be drawn`).toBeGreaterThan(0);
  }
  expect(problems).toEqual([]);
});

test('a run starts from the menu and the arena draws', async ({page}) => {
  const problems = watchForProblems(page);
  await page.goto('/');
  await page.locator('#showEnter').click();
  await page.locator('#startBtn').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'perk');
  await page.keyboard.press('KeyA');
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'play');
  await page.waitForTimeout(500);
  const colors = await page.locator('#game').evaluate(canvas => {
    const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const seen = new Set();
    for (let i = 0; i < data.length; i += 4 * 97) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    return seen.size;
  });
  expect(colors, 'the arena canvas should show a drawn scene').toBeGreaterThan(8);
  expect(problems).toEqual([]);
});

test('every voice clip decodes and the music loads', async ({page}) => {
  const problems = watchForProblems(page);
  const clips = new Set();
  page.on('response', response => { if (response.url().includes('/assets/audio/')) clips.add(response.url()); });
  await page.addInitScript(() => {
    window.__decode = {ok: 0, failed: 0};
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = function (...args) {
      return decode.apply(this, args).then(buffer => { window.__decode.ok++; return buffer; }, error => { window.__decode.failed++; throw error; });
    };
  });
  await page.goto('/');
  await page.locator('#showEnter').click();
  await page.locator('#startBtn').click();            // audio starts when a run begins
  await expect.poll(() => page.evaluate(() => window.__decode.ok + window.__decode.failed), {timeout: 15_000}).toBe(clips.size);
  expect(clips.size, 'voice clips requested').toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__decode.failed), 'clips that failed to decode').toBe(0);
  await expect.poll(() => page.locator('#gameMusic').evaluate(music => music.error ? -1 : music.duration || 0)).toBeGreaterThan(60);
  expect(problems).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});

  test('the menu opens with a tap', async ({page}) => {
    const problems = watchForProblems(page);
    await page.goto('/');
    await page.locator('#showEnter').tap();
    await expect(page.locator('#startBtn')).toBeVisible();
    await expect(page.locator('.show-logo')).toBeVisible();
    expect(problems).toEqual([]);
  });
});
