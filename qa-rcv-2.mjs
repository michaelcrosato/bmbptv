import {open, practice, steps, shot, api} from './qa-rcv-lib.mjs';
const {browser, page, errors} = await open({width: 430, height: 860});
for (const r of ['powder', 'haunted', 'paint', 'drift', 'train']) {
  await practice(page, r);
  await api(page, t => t.bot(true));
  await steps(page, 60 * 9);
  await page.waitForTimeout(300);
  const v = await page.locator('#arenaView').getAttribute('data-view');
  await shot(page, `portrait-${r}-${v}`);
  if (v !== 'all') { await page.locator('#arenaView').click(); await page.waitForTimeout(300); }
  else { await page.locator('#arenaView').click(); await page.waitForTimeout(300); }
  const v2 = await page.locator('#arenaView').getAttribute('data-view');
  await shot(page, `portrait-${r}-${v2}`);
  await api(page, t => t.bot(false));
  console.log(r, JSON.stringify(await api(page, t => t.summary())));
}
console.log('errors', errors);
await browser.close();
