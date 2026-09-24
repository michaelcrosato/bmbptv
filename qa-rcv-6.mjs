import {open, devTest, devAct, steps, shot, world, walkTo, hold} from './qa-rcv-lib.mjs';
const {browser, page, errors} = await open();
await devTest(page, 'drift');
await steps(page, 240);
for (let i = 0; i < 3; i++) { await devAct(page, 'drift.salvage'); await steps(page, 30); }
let w = await world(page);
console.log('stats before finish', JSON.stringify(w.room.stats), w.room.stage);
await steps(page, 120);
w = await world(page);
console.log('stage', w.room.stage, 'enemies', w.enemies.map(e => e.type).join(','));
await devAct(page, 'finishRoom');
await devAct(page, 'unlock');
for (let i = 0; i < 40; i++) { await steps(page, 60); w = await world(page); if (w.phase === 'exit') break; }
console.log('phase', w.phase, 'stats', JSON.stringify(w.room.stats), 'record', JSON.stringify(w.circuit.records.drift?.extra));
await page.waitForTimeout(400);
await shot(page, 'drift-cleared');
console.log('walk', JSON.stringify(await walkTo(page, 40, 280, 1500, 10)));
await hold(page, ['left'], 90);
for (let i = 0; i < 10; i++) { await steps(page, 60); w = await world(page); if (w.circuit.current !== 'drift' && w.phase !== 'travel') break; }
console.log('now in', w.circuit.current, w.phase);
await page.waitForTimeout(400);
await shot(page, 'drift-secret');
// collect a bit and wait until the timer ends
for (let i = 0; i < 30; i++) { await steps(page, 60); w = await world(page); if (w.circuit.portals.length) break; }
console.log('secret phase', w.phase, JSON.stringify(w.circuit.portals));
const p = w.players[0];
console.log('walk S', JSON.stringify(await walkTo(page, 480, 520, 1500, 10)));
await hold(page, ['down'], 90);
for (let i = 0; i < 10; i++) { await steps(page, 60); w = await world(page); if (w.circuit.current === 'drift' && w.phase !== 'travel') break; }
console.log('back in', w.circuit.current, w.phase, 'stats', JSON.stringify(w.room?.stats), w.room?.stage);
await page.waitForTimeout(400);
await shot(page, 'drift-returned');
console.log('errors', errors);
await browser.close();
