import {describe, expect, it} from 'vitest';
import type {Boss, World} from '../../../sim/sim-api.ts';
import {houseAttacks} from '../house-boss.ts';
import {HOUSE_VIEW} from '../house-view.ts';

// The drawing types, taken from the view itself (room tests don't import the renderer).
type Below = Parameters<NonNullable<typeof HOUSE_VIEW.below>>;
type Ctx = Below[0];
type DrawInfo = Below[2];

// A canvas stand-in that accepts every call and counts them.
function stubCtx(): {g: Ctx; calls: () => number} {
  let n = 0;
  const g = new Proxy({}, {
    get: (_t, key) => (key === 'canvas' ? {width: 960, height: 560} : () => { n++; }),
    set: () => true,
  }) as unknown as Ctx;
  return {g, calls: () => n};
}

const info = {t: 1.3, dt: 1 / 60, effects: true, glow: true, localPid: 0,
  upright: (_g: Ctx, _x: number, _y: number, paint: () => void) => paint(),
  spark: () => undefined, float: () => undefined} as unknown as DrawInfo;

function world(phase: number, extra: Partial<Boss> = {}, attacks: Record<string, number> = {}): World {
  const boss: Boss = {kind: 'house', x: 480, y: 178, r: 56, hp: 400, maxHp: 850, baseHp: 850, hpScale: 1, t: 2.5,
    phase, phaseT: 1, transitionT: 0, hit: 0, dead: false, deathT: 0, deathBoom: 0,
    attacks: {shotT: 1, ringT: 1, addsT: 1, chargeT: 1, charge: 0, tell: 0, volleyTell: 0, sweepAngle: 0.4,
      mortarT: 1, coreTell: 0, gapAngle: 1, recovery: 0, damageFxT: 0, combatT: 3, endX: 480, endY: 397, ...attacks},
    aimLocks: [{x: 432, y: 197, t: 1.2}, {x: 528, y: 197, t: 1.9}], chargeDir: {x: 0, y: 1}, ...extra};
  return {phase: 'boss', boss, hazards: [], players: [{x: 480, y: 445, connected: true, lives: 3, deadT: 0}]} as
    unknown as World;
}

describe('The House view', () => {
  it('draws every phase, its warnings, the phase break and the death flicker', () => {
    const cases: World[] = [
      world(1, {}, {volleyTell: 0.3}), world(2), world(3, {}, {tell: 0.3, coreTell: 0.2}),
      world(2, {transitionT: 1}), world(3, {dead: true, hit: 0.05}),
    ];
    for (const w of cases) {
      const {g, calls} = stubCtx();
      HOUSE_VIEW.below?.(g, w, info);
      if (w.boss) expect(HOUSE_VIEW.boss?.(g, w.boss, w, info)).toBe(true);
      expect(calls()).toBeGreaterThan(20);
    }
  });
  it('adds a gold "!" to its marked strikes only', () => {
    const drawn = (type: string) => {
      const {g, calls} = stubCtx();
      HOUSE_VIEW.below?.(g, {...world(1), hazards: [{type, x: 400, y: 300, r: 36}]} as World, info);
      return calls();
    };
    expect(drawn('bossMark')).toBeGreaterThan(drawn('mark'));
  });
  it('keeps the warning data it reads in the boss attacks', () => {
    const w = world(3, {}, {tell: 0.3});
    expect(w.boss && houseAttacks(w.boss).endY).toBe(397);
  });
});
