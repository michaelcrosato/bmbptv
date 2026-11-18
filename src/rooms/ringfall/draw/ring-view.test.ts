import {describe, expect, it} from 'vitest';
import {aimFromVector, NEUTRAL_INPUT, type InputFrame} from '../../../core/core-api.ts';
import {upper} from '../../../lang/lang-api.ts';
import {buildTuningTable} from '../../../tuning/tuning-api.ts';
import {makeRoomRegistry, newRunWorld, practiceConfig, SIM_TUNING, step, type World} from '../../../sim/sim-api.ts';
import {RINGFALL_ROOM} from '../ringfall-room.ts';
import {RINGFALL_VIEW} from '../ringfall-view.ts';
import type {RingRoom} from '../ringfall-state.ts';

// The drawing types, taken from the view itself (room tests don't import the renderer).
type Below = Parameters<NonNullable<typeof RINGFALL_VIEW.below>>;
type Ctx = Below[0];
type DrawInfo = Below[2];

// A canvas stand-in that accepts every call and counts them.
function stubCtx(): {g: Ctx; calls: () => number} {
  let n = 0;
  const gradient = {addColorStop: () => { n++; }};
  const g = new Proxy({}, {
    get: (_t, key) => key === 'createLinearGradient' ? () => gradient : () => { n++; },
    set: () => true,
  }) as unknown as Ctx;
  return {g, calls: () => n};
}

// `texts` collects every label drawn, as "TEXT@x,y", in capitals as the pixel font shows it.
function info(rotation: number, texts: string[] = []): DrawInfo {
  const text = (_g: Ctx, t: string, x: number, y: number) => {
    texts.push(`${upper(t)}@${Math.round(x)},${Math.round(y)}`);
  };
  return {t: 1.3, dt: 1 / 60, effects: true, glow: true, localPid: 0, coop: false,
    view: {w: 960, h: 560, rotation, scale: 1},
    kit: {text, shots: () => undefined, protection: () => undefined},
    upright: (_g: Ctx, _x: number, _y: number, paint: () => void) => paint(),
    spark: () => undefined, float: () => undefined} as unknown as DrawInfo;
}

// A few seconds of a real fight: enemies, shots, bolts, grenades, drops and bodies.
function fight(): World {
  const c = {tuning: buildTuningTable([...SIM_TUNING, ...RINGFALL_ROOM.tuning], {'ringfall.incomingDamage': 0}),
    rooms: makeRoomRegistry([RINGFALL_ROOM])};
  const w = newRunWorld(practiceConfig('ringfall', 'P1', 5, 'blaster', 'needler+plasmaPistol'), 21);
  const bot = (): InputFrame => {
    const p = w.players[0], e = w.enemies.find(q => !q.dead && q.spawn <= 0);
    if (!p || !e) return {...NEUTRAL_INPUT, my: -80};
    return {...NEUTRAL_INPUT, my: -60, fire: true, aim: aimFromVector(e.x - p.x, e.y - p.y),
      room: w.tick % 90 === 0 ? 1 : 0};
  };
  for (let i = 0; i < 900; i++) step(w, [bot()], [], c);
  return w;
}

describe('the Ringfall view', () => {
  it('draws every layer of a live fight, upright or turned', () => {
    const w = fight(), r = w.room as RingRoom;
    expect(r.shots.length + r.bolts.length + w.enemies.length).toBeGreaterThan(0);
    for (const rotation of [0, Math.PI / 2]) {
      const {g, calls} = stubCtx(), d = info(rotation);
      expect(RINGFALL_VIEW.surround?.(g, w, d)).toBe(true);
      expect(RINGFALL_VIEW.floor?.(g, w, d)).toBe(true);
      RINGFALL_VIEW.below?.(g, w, d);
      for (const e of w.enemies) expect(RINGFALL_VIEW.enemy?.(g, e, w, d)).toBe(true);
      for (const p of w.players) expect(RINGFALL_VIEW.player?.(g, p, w, d)).toBe(true);
      expect(RINGFALL_VIEW.shots?.(g, w, d)).toBe(true);
      RINGFALL_VIEW.fx?.({k: 'fx', fx: 'room', name: 'burst', x: 480, y: 300, seed: 9, a: 1.5, b: 0, color: '#fff'}, d);
      RINGFALL_VIEW.fx?.({k: 'fx', fx: 'room', name: 'ring', x: 480, y: 300, seed: 9, a: 40, b: 0.4, color: '#fff'}, d);
      RINGFALL_VIEW.above?.(g, w, d);
      expect(calls()).toBeGreaterThan(500);
    }
  });
  it('labels each landing squad once, and drops the relay names for the exit markers after the mission', () => {
    const c = {tuning: buildTuningTable([...SIM_TUNING, ...RINGFALL_ROOM.tuning]),
      rooms: makeRoomRegistry([RINGFALL_ROOM])};
    const w = newRunWorld(practiceConfig('ringfall', 'P1', 5, 'blaster', 'assault+plasmaPistol'), 4);
    step(w, [NEUTRAL_INPUT], [], c);
    expect(w.enemies.filter(e => e.spawn > 0).length).toBe(14);
    const texts: string[] = [], {g} = stubCtx(), d = info(0, texts);
    for (const e of w.enemies) RINGFALL_VIEW.enemy?.(g, e, w, d);
    expect(texts.filter(t => t.startsWith('DROP@')).length).toBe(3);
    texts.length = 0;
    RINGFALL_VIEW.floor?.(g, w, d);
    expect(texts).toContain('ARMORY@480,80');
    expect(texts).toContain('STAND HERE@480,66');   // above the name: the rocket rack stands below ARMORY
    expect(texts).toContain('STAND HERE@157,203');
    (w.room as RingRoom).stage = 'clear';
    texts.length = 0;
    RINGFALL_VIEW.floor?.(g, w, d);
    expect(texts.some(t => t.startsWith('ARMORY'))).toBe(false);
  });
  it('calls un-rallied Marines to RALLY only while the mission can still rally them', () => {
    const c = {tuning: buildTuningTable([...SIM_TUNING, ...RINGFALL_ROOM.tuning]),
      rooms: makeRoomRegistry([RINGFALL_ROOM])};
    const w = newRunWorld(practiceConfig('ringfall', 'P1', 5, 'blaster', 'assault+plasmaPistol'), 4);
    step(w, [NEUTRAL_INPUT], [], c);
    const texts: string[] = [], {g} = stubCtx(), d = info(0, texts), marines = () => texts.filter(t => / \/ 100\/100@/
      .test(t)).map(t => t.split(' ')[0]);
    RINGFALL_VIEW.below?.(g, w, d);
    expect(marines()).toEqual(['RALLY', 'RALLY', 'RALLY']);
    (w.room as RingRoom).stage = 'clear';
    texts.length = 0;
    RINGFALL_VIEW.below?.(g, w, d);
    expect(marines()).toEqual(['M1', 'M2', 'M3']);
  });
  it('leaves other rooms alone', () => {
    const w = {circuit: {current: 'money'}, room: null} as unknown as World, {g} = stubCtx();
    expect(RINGFALL_VIEW.floor?.(g, w, info(0))).toBe(false);
  });
});
