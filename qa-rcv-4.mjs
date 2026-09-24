import {open, devTest, devAct, steps, shot, api, world} from './qa-rcv-lib.mjs';
const {browser, page, errors} = await open();
for (const r of ['powder', 'haunted', 'paint', 'drift', 'train']) {
  await devTest(page, r);
  await steps(page, 240);
  await devAct(page, 'finishRoom');
  await devAct(page, 'unlock');
  let w;
  for (let i = 0; i < 40; i++) { await steps(page, 60); w = await world(page); if (w.phase === 'exit') break; }
  console.log(r, w.phase, JSON.stringify(w.circuit.portals.map(p => [p.side, p.to, p.kind])), 'player', Math.round(w.players[0].x), Math.round(w.players[0].y));
  await page.waitForTimeout(600);
  await shot(page, `exits-${r}`);
}
console.log('errors', errors);
await browser.close();
