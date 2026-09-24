import {open, devTest, devAct, steps, shot, world, walkTo, hold} from './qa-rcv-lib.mjs';
const {browser, page, errors} = await open();
async function toExit(r) {
  await devTest(page, r);
  await steps(page, 240);
  await devAct(page, 'finishRoom');
  await devAct(page, 'unlock');
  let w;
  for (let i = 0; i < 40; i++) { await steps(page, 60); w = await world(page); if (w.phase === 'exit') break; }
}
await toExit('train');
console.log('walk ring', JSON.stringify(await walkTo(page, 60, 236)));
await shot(page, 'train-at-west-ring');
await hold(page, ['left'], 60);
let w = await world(page);
console.log('after left from ring:', Math.round(w.players[0].x), Math.round(w.players[0].y), w.circuit.current, w.phase);
await shot(page, 'train-west-push');
console.log('errors', errors);
await browser.close();
