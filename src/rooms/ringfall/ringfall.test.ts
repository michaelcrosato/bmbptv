import {describe, expect, it} from 'vitest';
import {aimFromVector, hashValue, NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import {damageEnemy, makeRoomRegistry, makeSim, newRunWorld, practiceConfig, roomRecord, SIM_TUNING, step,
  type Enemy, type Sim, type StepContext, type World} from '../../sim/sim-api.ts';
import {RINGFALL_ROOM} from './ringfall-room.ts';
import {RING_GUNS} from './ringfall.data.ts';
import type {RingFoe, RingPlayer, RingRoom} from './ringfall-state.ts';

const ctx = (values: Record<string, unknown> = {}): StepContext => ({
  tuning: buildTuningTable([...SIM_TUNING, ...RINGFALL_ROOM.tuning], values),
  rooms: makeRoomRegistry([RINGFALL_ROOM])});
const room = (w: World): RingRoom => w.room as RingRoom;
const me = (w: World): RingPlayer => w.players[0]?.room as RingPlayer;
const foe = (e: Enemy): RingFoe => e.room as RingFoe;
const sim = (w: World, c: StepContext): Sim => makeSim(w, c.tuning, c.rooms);
const alive = (w: World): Enemy[] => w.enemies.filter(e => !e.dead);

// A practice run past its rule card, fighting.
function start(c: StepContext, seed = 7, loadout = 'assault+plasmaPistol'): World {
  const w = newRunWorld(practiceConfig('ringfall', 'P1', 5, 'blaster', loadout), seed);
  for (let i = 0; i < 2000 && (w.phase !== 'combat' || w.broadcast.briefing || w.broadcast.lock > 0); i++) {
    step(w, [NEUTRAL_INPUT], [], c);
  }
  return w;
}
function run(w: World, c: StepContext, n: number, input: (w: World) => InputFrame = () => NEUTRAL_INPUT): void {
  for (let i = 0; i < n && !w.team.ended; i++) step(w, [input(w)], [], c);
}

// A simple bot: walk the relay line (ARMORY, COMMS, SHIELD), shoot the nearest enemy in sight, throw now and then.
function bot(w: World): InputFrame {
  const p = w.players[0], r = room(w);
  if (!p) return NEUTRAL_INPUT;
  const goal = r.relays.find(x => !x.captured) ?? {x: 480, y: 300};
  const axis = (d: number) => Math.max(-127, Math.min(127, Math.round(d * 2)));
  const target = alive(w).filter(e => e.spawn <= 0).sort((a, b) =>
    (a.x - p.x) ** 2 + (a.y - p.y) ** 2 - ((b.x - p.x) ** 2 + (b.y - p.y) ** 2))[0];
  return {...NEUTRAL_INPUT, mx: axis(goal.x - p.x), my: axis(goal.y - p.y), fire: !!target,
    aim: target ? aimFromVector(target.x - p.x, target.y - p.y) : 0, room: w.tick % 240 === 0 ? 1 : 0,
    extra: w.tick % 400 === 200 ? 2 : 0};
}

describe('Ringfall', () => {
  it('starts the mission: three squads drop in around the relays and the loadout is armed', () => {
    const c = ctx(), w = start(c);
    expect(w.circuit.current).toBe('ringfall');
    expect(room(w).stage).toBe('relays');
    expect(alive(w).length).toBe(14);
    expect(me(w).guns.map(g => g.id)).toEqual(['assault', 'plasmaPistol']);
    expect(me(w).hp).toBe(100);
    expect(me(w).shield).toBe(75);
  });

  it('offers every gun in some practice loadout, and each loadout arms its two guns', () => {
    const c = ctx(), guns = RINGFALL_ROOM.practice.map(l => l.id.split('+'));
    expect([...new Set(guns.flat())].sort()).toEqual(Object.keys(RING_GUNS).sort());
    for (const pair of guns) {
      const w = newRunWorld(practiceConfig('ringfall', 'P1', 5, 'blaster', pair.join('+')), 7);
      step(w, [NEUTRAL_INPUT], [], c);
      expect(me(w).guns.map(g => g.id)).toEqual(pair);
    }
  });

  it('shields soak bullets, plasma breaks them, and health goes after', () => {
    const c = ctx(), w = start(c);
    run(w, c, 120);
    const s = sim(w, c), elite = alive(w).find(e => e.type === 'rfElite') as Enemy, f = foe(elite);
    expect(f.shield).toBe(20);
    damageEnemy(s, elite, 1.4, {kind: 'kinetic', owner: 0});
    expect(f.shield).toBeCloseTo(20 - 1.4 * 0.7);
    expect(elite.hp).toBe(18);
    damageEnemy(s, elite, 10, {kind: 'plasma', owner: 0});
    expect(f.shield).toBe(0);
    expect(elite.hp).toBe(18);
    damageEnemy(s, elite, 3, {kind: 'kinetic', owner: 0});
    expect(elite.hp).toBeLessThan(18);
    expect(room(w).stats.shieldBreaks).toBe(1);
  });

  it('hurts the player through the energy shield first', () => {
    const c = ctx(), w = start(c);
    run(w, c, 700);
    const rp = me(w);
    expect(room(w).bolts.length + rp.hitT + (75 - rp.shield)).toBeGreaterThan(0);
  });

  it('plays with a bot: enemies fight back and die, relays fill, and it stays deterministic', () => {
    const c = ctx({'ringfall.incomingDamage': 0}), a = start(c, 11), b = start(ctx({'ringfall.incomingDamage': 0}), 11);
    run(a, c, 4000, bot);
    run(b, ctx({'ringfall.incomingDamage': 0}), 4000, bot);
    const r = room(a);
    expect(r.stats.kills).toBeGreaterThan(3);
    expect(a.players[0]?.stats.shots).toBeGreaterThan(50);
    expect(r.relays.some(x => x.progress > 0)).toBe(true);
    expect(hashValue(a)).toBe(hashValue(b));
    const copy = JSON.parse(JSON.stringify(a)) as World, c1 = ctx({'ringfall.incomingDamage': 0}),
      c2 = ctx({'ringfall.incomingDamage': 0});
    run(a, c1, 300, bot);
    run(copy, c2, 300, bot);
    expect(hashValue(copy)).toBe(hashValue(a));
  });

  it('clears the whole mission on a scripted path, and the secret needs the Marines', () => {
    const c = ctx({'ringfall.incomingDamage': 0}), w = start(c), s = () => sim(w, c);
    const act = (id: string, arg = '') => RINGFALL_ROOM.devActions.find(a => a.id === id)?.run(s(), arg);
    const killAll = () => { // everyone here now (the next stage's arrivals are left alone)
      const now = alive(w);
      for (let tries = 0; tries < 40 && now.some(e => !e.dead); tries++) {
        for (const e of now) if (!e.dead) damageEnemy(s(), e, 500, {kind: 'rocket', owner: 0});
        if (now.some(e => !e.dead)) run(w, c, 20);
      }
    };
    act('ringfall.relays');
    act('ringfall.rally');
    run(w, c, 100);
    killAll();
    run(w, c, 30);
    expect(room(w).stage).toBe('hunters');
    run(w, c, 260);
    expect(alive(w).filter(e => e.type === 'rfHunter').length).toBe(2);
    killAll();
    run(w, c, 30);
    expect(room(w).stage).toBe('zealot');
    run(w, c, 260);
    const zealot = alive(w).find(e => e.type === 'rfZealot') as Enemy;
    damageEnemy(s(), zealot, 9999, {kind: 'rocket', owner: 0});
    expect(zealot.dead).toBe(false);
    expect(foe(zealot).phase).toBe(2);
    killAll();
    expect(room(w).bossDead).toBe(true);
    for (let i = 0; i < 40 && room(w).stage === 'zealot'; i++) { killAll(); run(w, c, 30); } // reinforcements
    run(w, c, 30);
    expect(room(w).stage).toBe('extract');
    for (let i = 0; i < 1600 && room(w).stage === 'extract'; i++) {
      const p = w.players[0];
      if (p) { p.x = 480; p.y = 300; }
      if (i % 60 === 0) for (const e of alive(w)) if (e.spawn <= 0) damageEnemy(s(), e, 500, {kind: 'rocket'});
      run(w, c, 1);
    }
    expect(room(w).stage).toBe('clear');
    expect(w.phase).toBe('intermission');
    expect(roomRecord(s()).cleared).toBe(true);
    expect(RINGFALL_ROOM.secretMet?.(s())).toBe(true);
  });

  it('stands the sponsor gifts across the pad, where the notice and the bonus panel leave them in view', () => {
    const c = ctx(), w = start(c);
    RINGFALL_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(sim(w, c), '');
    expect(w.phase).toBe('intermission');
    // Legacy's row at y 365 put the gifts under the on-screen notice and their labels under the bonus panel.
    expect(w.team.gifts.map(g => [g.x, g.y])).toEqual([[329, 265], [480, 265], [631, 265]]);
  });

  it('turns shared weapon pickups into field weapons and swaps guns at a rack with E', () => {
    const c = ctx({'ringfall.incomingDamage': 0}), w = start(c), p = w.players[0];
    if (!p) throw new Error('no player');
    p.x = 480; p.y = 300;
    expect(RINGFALL_ROOM.spawnPickup?.(sim(w, c), 'spread', p.x + 10, p.y, 14)).toBe(true);
    const rack = room(w).racks.find(k => k.dropped);
    expect(rack?.gun).toBe('shotgun');
    run(w, c, 1, () => ({...NEUTRAL_INPUT, extra: 16}));
    expect(me(w).guns[0]?.id).toBe('shotgun');
    expect(room(w).racks.find(k => k.dropped)?.gun).toBe('assault');
  });
});
