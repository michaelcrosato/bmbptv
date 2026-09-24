import {describe, expect, it} from 'vitest';
import {newRunWorld, practiceConfig} from '../../sim/sim-api.ts';
import {actorFrame, drawContestant, drawHuman, type KitCtx, type KitDrawInfo} from './kit-view.ts';

// A canvas that ignores every call, and draw info that counts upright turns (the renderer's actor pass already stands
// each actor upright; a second turn laid kit actors on their side in the turned portrait view).
function fakes(): {g: KitCtx; d: KitDrawInfo; turns: () => number} {
  let turns = 0;
  const g = new Proxy({}, {get: () => () => undefined, set: () => true}) as unknown as KitCtx;
  const d = {t: 0, dt: 0, effects: true, glow: false, localPid: 0, coop: false,
    view: {rotation: Math.PI / 2}, upright: (_g: KitCtx, _x: number, _y: number, paint: () => void) => {
      turns++;
      paint();
    }} as unknown as KitDrawInfo;
  return {g, d, turns: () => turns};
}

describe('kit actor drawings', () => {
  it('never add a second upright turn to the renderer\'s actor frame', () => {
    const {g, d, turns} = fakes(), w = newRunWorld(practiceConfig('powder', 'P1'), 1);
    const p = w.players[0];
    if (!p) throw new Error('no player');
    const e = {x: 100, y: 100, r: 12, spawn: 0, hit: 0, aim: 0} as unknown as Parameters<typeof actorFrame>[1];
    let painted = 0;
    actorFrame(g, e, d, () => { painted++; });
    drawHuman(g, e, d, {suit: '#000', skin: '#111', brim: '#222', crown: '#333', pack: true});
    drawContestant(g, p, w, d, '#444', 0, () => { painted++; });
    expect(painted).toBe(2);
    expect(turns()).toBe(0);
  });
});
