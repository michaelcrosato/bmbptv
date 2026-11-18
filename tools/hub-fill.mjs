#!/usr/bin/env node
// `npm run hub:fill`: does the game use the whole window? Graded with 52in1's own code (tools/hub/fill-grade.mjs, from
// its scripts/fill.mjs) at the hub's three windows — 1600x900, 2100x900 and 1200x900 — on the title, after the
// hub's own presses (Enter, a click, Space), and in play. "fills" or "panels" passes; "boxed" or bars fail
// (AI Hub Catalogue v1, *In the hub*: no fixed-size box and no bars).
//   npm run hub:fill [-- --shots <dir>]
import {mkdirSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {root} from './files.mjs';
import {gradeView, hasBars, measurePage} from './hub/fill-grade.mjs';

const VIEWS = {wide: {width: 1600, height: 900}, ultra: {width: 2100, height: 900}, square: {width: 1200, height: 900}};
const args = process.argv.slice(2);
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
const {chromium} = createRequire(import.meta.url)('playwright');

// Mean and spread of the outer 4% strips and the middle of a PNG, as 52in1's fill.mjs measures them.
function strips(helper, png, axis) {
  return helper.evaluate(async ({b64, axis}) => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const W = img.width, H = img.height, d = g.getImageData(0, 0, W, H).data;
    const stat = (x0, y0, x1, y1) => {
      let n = 0; const s = [0, 0, 0], s2 = [0, 0, 0];
      for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) {
        const i = (y * W + x) * 4;
        for (let k = 0; k < 3; k++) { s[k] += d[i + k]; s2[k] += d[i + k] * d[i + k]; }
        n++;
      }
      const mean = s.map(v => v / n);
      return {mean, sd: Math.sqrt(s2.reduce((acc, v, k) => acc + v / n - mean[k] * mean[k], 0) / 3)};
    };
    const f = 0.04;
    const [a, b] = axis === 'x' ? [stat(0, 0, Math.floor(W * f), H), stat(Math.floor(W * (1 - f)), 0, W, H)]
      : [stat(0, 0, W, Math.floor(H * f)), stat(0, Math.floor(H * (1 - f)), W, H)];
    return {a, b, mid: stat(Math.floor(W * 0.3), Math.floor(H * 0.3), Math.floor(W * 0.7), Math.floor(H * 0.7))};
  }, {b64: png.toString('base64'), axis});
}

const STATES = {
  title: async () => {},
  presses: async (page, size) => {
    await page.keyboard.press('Enter');
    await page.mouse.click(size.width / 2, size.height / 2);
    await page.keyboard.press('Space');
    await page.waitForTimeout(1500);
  },
  play: async page => {
    await page.click('#startBtn');
    await page.waitForTimeout(600);
    await page.getByRole('button', {name: /veteran/i}).first().click();
    for (let i = 0; i < 5; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(500); }
    await page.keyboard.down('KeyD'); await page.waitForTimeout(1500); await page.keyboard.up('KeyD');
  },
};

const browser = await chromium.launch();
const helper = await (await browser.newContext()).newPage();
let failed = 0;
if (shots) mkdirSync(shots, {recursive: true});
try {
  for (const [view, size] of Object.entries(VIEWS)) {
    for (const [state, reach] of Object.entries(STATES)) {
      const context = await browser.newContext({viewport: size});
      const page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message.split('\n')[0]));
      await page.goto(pathToFileURL(join(root, 'bmbptv.html')).href, {waitUntil: 'load'});
      await page.waitForTimeout(2500);
      await reach(page, size);
      const m = await page.evaluate(measurePage);
      const png = await page.screenshot({type: 'png'});
      const bars = hasBars(await strips(helper, png, 'x')) || hasBars(await strips(helper, png, 'y'));
      const grade = gradeView(m), ok = (grade === 'fills' || grade === 'panels') && !bars && !errors.length;
      if (!ok) failed++;
      if (shots) writeFileSync(join(shots, `${view}-${state}.png`), png);
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${view} ${size.width}x${size.height}  ${state}: ${grade}${bars ? ', bars' : ''}` +
        `${errors.length ? `, errors: ${errors.slice(0, 2).join('; ')}` : ''}`);
      await context.close();
    }
  }
} finally {
  await browser.close();
}
console.log(failed ? `hub:fill: ${failed} view(s) fail` : 'hub:fill: the game fills every window');
process.exit(failed ? 1 : 0);
