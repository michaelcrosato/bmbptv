import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type LineRef} from '../../../core/core-api.ts';
import {lineText, upper} from '../../../lang/lang-api.ts';
import {buildTuningTable} from '../../../tuning/tuning-api.ts';
import {damageEnemy, makeRoomRegistry, makeSim, newRunWorld, practiceConfig, roomRecord, SIM_TUNING, spawnEnemy,
  step, type Enemy, type Sim, type StepContext, type World} from '../../../sim/sim-api.ts';
import {RINGFALL_ROOM} from '../ringfall-room.ts';
import type {RingFoe, RingPlayer, RingRoom, RingShot} from '../ringfall-state.ts';
import {ringDamage} from '../squads/ring-damage.ts';

const ctx = (values: Record<string, unknown> = {}): StepContext => ({
  tuning: buildTuningTable([...SIM_TUNING, ...RINGFALL_ROOM.tuning], values),
  rooms: makeRoomRegistry([RINGFALL_ROOM])});
const room = (w: World): RingRoom => w.room as RingRoom;
const me = (w: World): RingPlayer => w.players[0]?.room as RingPlayer;
const foe = (e: Enemy): RingFoe => e.room as RingFoe;
const sim = (w: World, c: StepContext): Sim => makeSim(w, c.tuning, c.rooms);
const alive = (w: World, type?: string): Enemy[] => w.enemies.filter(e => !e.dead && (!type || e.type === type));
const run = (w: World, c: StepContext, n: number): void => {
  for (let i = 0; i < n; i++) step(w, [NEUTRAL_INPUT], [], c);
};
const act = (w: World, c: StepContext, id: string, arg = ''): void =>
  RINGFALL_ROOM.devActions.find(a => a.id === id)?.run(sim(w, c), arg);

// A practice run past its rule card; `banners` collects every banner's line id shown after the card closed.
function start(c: StepContext, banners: string[] = []): World {
  const w = newRunWorld(practiceConfig('ringfall', 'P1', 5, 'blaster', 'assault+plasmaPistol'), 3);
  for (let i = 0; i < 2000 && (w.phase !== 'combat' || w.broadcast.briefing || w.broadcast.lock > 0); i++) {
    step(w, [NEUTRAL_INPUT], [], c);
    if (!w.broadcast.briefing && w.broadcast.banner) banners.push(w.broadcast.banner.text.id);
  }
  const p = w.players[0];
  if (p) { p.invuln = 0; p.invulnerabilityT = 0; }
  return w;
}

// An enemy shot fired straight at player 0 from 20 units to its left.
function boltAt(w: World): RingShot {
  const p = w.players[0] as World['players'][number];
  const b: RingShot = {id: 999, x: p.x - 20, y: p.y, px: p.x - 20, py: p.y, vx: 600, vy: 0, t: 4, r: 4, damage: 15,
    kind: 'ePlasma', gun: 'none', owner: -1, hits: [], dead: false};
  room(w).bolts.push(b);
  return b;
}

describe('the Ringfall mission', () => {
  it('shows a later starting stage\'s banner once the rule card closes', () => {
    const banners: string[] = [];
    start(ctx({'ringfall.startStage': 'zealot'}), banners);
    expect(banners).toContain('room.ringfall.zealot.title');
    const opening: string[] = [];
    start(ctx(), opening);
    expect(opening).toContain('room.ringfall.start.title');
  });

  it('lets nothing land during a stage pause, so a stray bolt costs no secret hit', () => {
    const c = ctx({'sim.freezeAI': true}), w = start(c), rec = roomRecord(sim(w, c));
    const hits = rec.damageHits;
    room(w).ready = 1;
    const b = boltAt(w);
    run(w, c, 1);
    expect(b.dead).toBe(true);
    expect(me(w).shield).toBe(75);
    expect(rec.damageHits).toBe(hits);
    room(w).ready = 0;
    boltAt(w);
    run(w, c, 1);
    expect(me(w).shield).toBe(60);
    expect(rec.damageHits).toBe(hits + 1);
  });

  it('captures the ARMORY relay: $2,000, the rocket rack unlocked, guns refilled and a dropship called', () => {
    const c = ctx({'sim.freezeAI': true}), w = start(c), p = w.players[0], relay = room(w).relays[1];
    if (!p || !relay) throw new Error('no relay');
    for (const e of w.enemies) e.dead = true;
    const score = w.team.score, gun = me(w).guns[0];
    if (gun) gun.ammo = 1;
    p.x = relay.x; p.y = relay.y + 20;
    run(w, c, 250);
    expect(relay.captured).toBe(true);
    expect(w.team.score - score).toBeGreaterThanOrEqual(2000);
    expect(room(w).racks.find(k => k.gun === 'rocket')?.locked).toBe(false);
    expect(me(w).guns[0]?.ammo).toBe(32);
    expect(room(w).drops.map(d => d.kind)).toEqual(['shield']);
  });

  it('pauses extraction while an enemy stands on the pad', () => {
    const c = ctx({'sim.freezeAI': true}), w = start(c), p = w.players[0];
    if (!p) throw new Error('no player');
    act(w, c, 'ringfall.extract');
    room(w).drops.length = 0;
    p.x = 480; p.y = 300;
    run(w, c, 150);
    const held = room(w).extraction;
    expect(held).toBeGreaterThan(0);
    const e = spawnEnemy(sim(w, c), 'rfGrunt', 0, {x: 520, y: 320, facing: 0}) as Enemy;
    e.spawn = 0;
    run(w, c, 60);
    expect(room(w).contested).toBe(true);
    expect(room(w).extraction).toBe(held);
    e.dead = true;
    run(w, c, 60);
    expect(room(w).extraction).toBeGreaterThan(held);
  });

  it('says to clear the guards once every relay is taken, instead of "capture the relays"', () => {
    const c = ctx({'sim.freezeAI': true}), w = start(c), p = w.players[0];
    if (!p) throw new Error('no player');
    p.x = 480; p.y = 470;                          // clear of every rack, so no "take" prompt
    // What the HUD shows, in capitals; T names the room action on a keyboard.
    const hud = () => RINGFALL_ROOM.hud?.(sim(w, c), p), shown = (v?: LineRef | null) => (v ? upper(lineText(v)) : '');
    expect(shown(hud()?.prompt)).toBe('T: GRENADE · CAPTURE THE 3 RELAYS');
    act(w, c, 'ringfall.relays');
    const n = alive(w).length;
    expect(n).toBeGreaterThan(0);
    expect(shown(hud()?.objective)).toBe(`RELAYS 3/3 / CLEAR ${n} GUARDS`);
    expect(shown(hud()?.prompt)).toBe('T: GRENADE · CLEAR THE REMAINING GUARDS');
  });

  it('marks the Hunters, hides a cloaked Silent Judgment, and keeps him through a continue', () => {
    const c = ctx({'sim.freezeAI': true}), w = start(c), p = w.players[0];
    if (!p) throw new Error('no player');
    act(w, c, 'ringfall.hunters');
    run(w, c, 130);
    const hud = () => RINGFALL_ROOM.hud?.(sim(w, c), p);
    expect(hud()?.markers.filter(m => m.label.values?.symbols === '!').length).toBe(2);
    act(w, c, 'ringfall.zealot');
    run(w, c, 130);
    act(w, c, 'phase', '2');
    const zealot = alive(w, 'rfZealot')[0] as Enemy;
    foe(zealot).reveal = 0;
    room(w).time = 2;   // between radar sweeps
    expect(hud()?.markers.some(m => m.label.values?.symbols === '!')).toBe(false);
    expect(RINGFALL_ROOM.keepOnContinue?.(sim(w, c), zealot)).toBe(true);
  });
});

describe('the Ringfall damage model', () => {
  const setup = () => { // the three squads, landed
    const c = ctx({'sim.freezeAI': true}), w = start(c);
    run(w, c, 100);
    return {c, w, s: sim(w, c)};
  };

  it('lets the death blast press through an Elite\'s shield, and drops nothing', () => {
    const {w, s} = setup(), elite = alive(w, 'rfElite')[0] as Enemy, racks = room(w).racks.length;
    damageEnemy(s, elite, 20, {noDrop: true, owner: 0}); // the shared death blast
    expect(foe(elite).shield).toBe(0);
    expect(elite.hp).toBeCloseTo(12);
    damageEnemy(s, elite, 20, {noDrop: true, owner: 0});
    expect(elite.dead).toBe(true);
    expect(room(w).racks.length).toBe(racks);
  });

  it('armours Hunters in front and punishes their backs', () => {
    const {c, w} = setup();
    act(w, c, 'ringfall.hunters');
    run(w, c, 130);
    const s = sim(w, c), h = alive(w, 'rfHunter')[0] as Enemy;
    h.aim = 0;
    ringDamage(s, h, 10, 'kinetic', 0, {x: h.x + 60, y: h.y});
    expect(h.hp).toBeCloseTo(90 - 1.2);
    ringDamage(s, h, 10, 'kinetic', 0, {x: h.x - 60, y: h.y});
    expect(h.hp).toBeCloseTo(90 - 1.2 - 34);
    expect(room(w).stats.flanks).toBe(1);
  });

  it('shields a Jackal only from the front', () => {
    const {w, s} = setup(), j = alive(w, 'rfJackal')[0] as Enemy;
    j.aim = 0;
    ringDamage(s, j, 10, 'kinetic', 0, {x: j.x + 60, y: j.y});
    expect(foe(j).shield).toBeCloseTo(28 - 7);
    expect(j.hp).toBe(9);
    ringDamage(s, j, 2, 'kinetic', 0, {x: j.x - 60, y: j.y});
    expect(j.hp).toBeCloseTo(9 - 3.4);
  });

  it('detonates seven needles as a supercombine', () => {
    const {w, s} = setup(), elite = alive(w, 'rfElite')[0] as Enemy;
    foe(elite).shield = 0;
    for (let i = 0; i < 6; i++) ringDamage(s, elite, 1, 'needle', 0);
    expect(foe(elite).nails).toBe(6);
    expect(elite.hp).toBeCloseTo(12);
    ringDamage(s, elite, 1, 'needle', 0);
    expect(room(w).stats.supercombines).toBe(1);
    expect(elite.dead).toBe(true);
  });
});
