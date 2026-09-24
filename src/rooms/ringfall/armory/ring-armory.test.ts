import {describe, expect, it} from 'vitest';
import {aimFromVector, NEUTRAL_INPUT, type InputFrame} from '../../../core/core-api.ts';
import {buildTuningTable} from '../../../tuning/tuning-api.ts';
import {hitPlayer, makeRoomRegistry, makeSim, newRunWorld, practiceConfig, SIM_TUNING, step, type StepContext,
  type World} from '../../../sim/sim-api.ts';
import {RINGFALL_ROOM} from '../ringfall-room.ts';
import type {RingPlayer, RingRoom} from '../ringfall-state.ts';
import {ringThrowAt} from './ring-blast.ts';

const ctx = (values: Record<string, unknown> = {}): StepContext => ({
  tuning: buildTuningTable([...SIM_TUNING, ...RINGFALL_ROOM.tuning], values),
  rooms: makeRoomRegistry([RINGFALL_ROOM])});
const room = (w: World): RingRoom => w.room as RingRoom;
const me = (w: World): RingPlayer => w.players[0]?.room as RingPlayer;

// Past the rule card, with the three squads frozen and every enemy removed: a quiet ring to test the armoury in.
function quiet(c: StepContext, loadout = 'assault+plasmaPistol'): World {
  const w = newRunWorld(practiceConfig('ringfall', 'P1', 5, 'blaster', loadout), 5);
  for (let i = 0; i < 2000 && (w.phase !== 'combat' || w.broadcast.briefing || w.broadcast.lock > 0); i++) {
    step(w, [NEUTRAL_INPUT], [], c);
  }
  for (const e of w.enemies) e.dead = true;
  room(w).drops.length = 0;
  const p = w.players[0];
  if (p) { p.x = 480; p.y = 450; p.invuln = 0; }
  return w;
}
const run = (w: World, c: StepContext, n: number, f: InputFrame = NEUTRAL_INPUT) => {
  for (let i = 0; i < n; i++) step(w, [f], [], c);
};

describe('the Ringfall armoury', () => {
  it('lobs enemy plasma grenades onto the target\'s spot, not short of it', () => {
    const c = ctx({'sim.freezeAI': true}), w = quiet(c), p = w.players[0];
    if (!p) throw new Error('no player');
    const s = makeSim(w, c.tuning, c.rooms), thrower = {...w.players[0], x: 380, y: 300, r: 13};
    p.x = 480; p.y = 480;
    p.invulnerabilityT = 5;
    ringThrowAt(s, thrower as never, {...p, x: 160, y: 300}); // a clear lane under the west cover
    const g = room(w).grenades[0];
    expect(g?.tx).toBeCloseTo(160);
    run(w, c, 118);
    expect(Math.abs((g?.x ?? 0) - 160)).toBeLessThan(12);
  });

  it('lets player bullets pass the Marines, while blasts still hurt them', () => {
    const c = ctx(), w = quiet(c), p = w.players[0], m = room(w).marines[1];
    if (!p || !m) throw new Error('no player');
    p.x = m.x; p.y = m.y + 80;
    run(w, c, 30, {...NEUTRAL_INPUT, fire: true, aim: aimFromVector(0, -1)});
    expect(room(w).stats.kills).toBe(0);
    expect(m.hp).toBe(100);
    RINGFALL_ROOM.splash?.(makeSim(w, c.tuning, c.rooms), m.x, m.y, 40, 10, 0);
    expect(m.hp).toBe(99);
  });

  it('refills a matching gun from a rack once, then the rack recharges', () => {
    const c = ctx(), w = quiet(c), p = w.players[0], rp = me(w);
    const rack = room(w).racks.find(k => k.gun === 'assault');
    if (!p || !rack || !rp.guns[0]) throw new Error('no rack');
    rp.guns[0].ammo = 3;
    p.x = rack.x + 60; p.y = rack.y;
    run(w, c, 1);
    p.x = rack.x + 30;
    run(w, c, 1, {...NEUTRAL_INPUT, extra: 16});
    expect(rp.guns[0].ammo).toBe(32);
    expect(rack.cool).toBeGreaterThan(10);
    rp.guns[0].ammo = 3;
    run(w, c, 1, {...NEUTRAL_INPUT, extra: 16});
    expect(rp.guns[0].ammo).toBe(3);
  });

  it('spends the energy shield before health, and a lost life brings full armour back', () => {
    const c = ctx(), w = quiet(c), p = w.players[0], rp = me(w);
    if (!p) throw new Error('no player');
    const s = makeSim(w, c.tuning, c.rooms);
    hitPlayer(s, p, 30);
    expect(rp.shield).toBe(45);
    expect(rp.hp).toBe(100);
    p.invuln = 0;
    hitPlayer(s, p, 60);
    expect(rp.shield).toBe(0);
    expect(rp.hp).toBe(85);
    p.invuln = 0;
    const lives = p.lives;
    hitPlayer(s, p, 200);
    expect(p.lives).toBe(lives - 1);
    expect(rp.hp).toBe(100);
    expect(rp.shield).toBe(75);
  });

  it('fires the plasma pistol on release of a short press, and overcharges when held', () => {
    const c = ctx(), w = quiet(c, 'plasmaPistol+assault'), aim = aimFromVector(0, -1);
    run(w, c, 4, {...NEUTRAL_INPUT, fire: true, aim});
    expect(room(w).shots.length).toBe(0);
    run(w, c, 1, {...NEUTRAL_INPUT, aim});
    expect(room(w).shots.map(b => b.kind)).toEqual(['plasma']);
    run(w, c, 30);
    run(w, c, 90, {...NEUTRAL_INPUT, fire: true, aim});
    expect(room(w).shots.some(b => b.kind === 'overcharge')).toBe(true);
  });
});
