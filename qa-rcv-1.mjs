import {open, practice, steps, shot, api} from './qa-rcv-lib.mjs';
const {browser, page, errors} = await open();
for (const r of ['powder', 'haunted', 'paint', 'drift', 'train']) {
  await practice(page, r);
  await page.waitForTimeout(400);
  await shot(page, `start-${r}`);
  const s = await api(page, t => t.summary());
  console.log(r, JSON.stringify(s), await api(page, t => t.mode()));
}
console.log('errors', errors);
await browser.close();
