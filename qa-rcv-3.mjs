import {open, devTest, devAct, steps, shot, api, world} from './qa-rcv-lib.mjs';
const {browser, page, errors} = await open();
for (const r of ['powder', 'haunted', 'paint', 'drift', 'train']) {
  await devTest(page, r);
  await steps(page, 240);
  await devAct(page, 'finishRoom');
  await steps(page, 60 * 4);
  const w = await world(page);
  console.log(r, w.phase, JSON.stringify(w.circuit.portals), 'player', Math.round(w.players[0].x), Math.round(w.players[0].y), 'stats', JSON.stringify(w.room?.stats));
  await page.waitForTimeout(500);
  await shot(page, `exits-${r}`);
}
console.log('errors', errors);
await browser.close();
