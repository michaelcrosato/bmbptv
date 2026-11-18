// Scenario tests for each Wars of Geometry enemy and rule: the arrival mix, weavers dodging, snake tails, repulsor
// shields, black holes (wake, swallow, collapse, chain blast), splitters, gems, contact and the HUD.
import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, quantizeAim, type LineRef} from '../../../core/core-api.ts';
import {lineText, upper} from '../../../lang/lang-api.ts';
import {buildTuningTable} from '../../../tuning/tuning-api.ts';
import {
  damageEnemy, makeRoomRegistry, makeSim, newRunWorld, practiceConfig, resetWeaponInventory, step,
} from '../../../sim/sim-api.ts';
import type {Bullet, SimEvent, Sim, StepContext, World} from '../../../sim/sim-api.ts';
import {GEOMETRY_ROOM} from '../geometry-room.ts';
import {geoPart, type GeoEnemy, type GeoRoom} from '../geometry-state.ts';
import {geoBulletStep, geoCollect, geoRayTargets, geoRayWall} from './geo-combat.ts';
import {updateGeoEnemy} from './geo-enemies.ts';
import {geoHud} from './geo-show.ts';
import {chooseGeoType, spawnGeoAt} from './geo-waves.ts';

const ctx = (): StepContext =>
  ({tuning: buildTuningTable(GEOMETRY_ROOM.tuning), rooms: makeRoomRegistry([GEOMETRY_ROOM])});

// The room entered and its rule card over, arrivals and supplies held back, the floor empty, the player parked.
function arena(seed = 7): {w: World; s: Sim; c: StepContext} {
  const c = ctx(), w = newRunWorld(practiceConfig('geometry', 'P1'), seed);
  step(w, [NEUTRAL_INPUT], [], c);
  const r = w.room as GeoRoom;
  r.spawnT = 1e9; r.supplyT = 1e9;
  for (let i = 0; i < 330; i++) step(w, [NEUTRAL_INPUT], [], c); // past the rule card
  w.enemies.length = 0; w.pickups.length = 0; r.marks = [];
  const p = w.players[0];
  if (p) { p.x = 480; p.y = 500; }
  return {w, s: makeSim(w, c.tuning, c.rooms), c};
}
const part = (e: {room: unknown}) => e.room as GeoEnemy;

function bullet(over: Partial<Bullet>): Bullet {
  return {id: 999, owner: 0, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, angle: 0, type: 'normal', weapon: 'blaster',
    t: 1, r: 4, damage: 1, level: 1, pierce: 0, bounce: 0, hitIds: [], blastScale: 1, dead: false, ...over};
}

describe('the arrival mix', () => {
  const sample = (age: number, n = 400) => {
    const {w, s} = arena();
    (w.room as GeoRoom).age = age;
    const seen = new Set<string>();
    for (let i = 0; i < n; i++) seen.add(chooseGeoType(s, i * 37 + 1));
    return seen;
  };
  it('starts with diamonds and wanderers only', () => {
    expect([...sample(5)].sort()).toEqual(['geoDiamond', 'geoWander']);
  });
  it('keeps wanderers after 9 seconds (the legacy mix lost them)', () => {
    const later = sample(30);
    for (const t of ['geoDiamond', 'geoWander', 'geoWeaver', 'geoSpinner']) expect(later.has(t)).toBe(true);
    expect(sample(12).has('geoSpinner')).toBe(false);
  });
  it('brings specials at their arrival numbers once their time has come', () => {
    const {w, s} = arena();
    (w.room as GeoRoom).age = 50;
    expect(chooseGeoType(s, 19)).toBe('geoBlackhole');
    expect(chooseGeoType(s, 20)).toBe('geoSnake');
    expect(chooseGeoType(s, 22)).toBe('geoRepulsor');
    (w.room as GeoRoom).age = 20;
    expect(chooseGeoType(s, 19)).not.toBe('geoBlackhole');
  });
});

describe('enemy behaviour', () => {
  it('a weaver steps across an incoming shot', () => {
    const {w, s} = arena(), e = spawnGeoAt(s, 'geoWeaver', 480, 280, 0, 0);
    if (!e) throw new Error('no weaver');
    w.bullets.push(bullet({x: 400, y: 282, vx: 680}));
    for (let i = 0; i < 10; i++) updateGeoEnemy(s, e);
    expect(Math.abs(e.y - 280)).toBeGreaterThan(8);
  });

  it('a snake tail stops shots but the head can be hit', () => {
    const {s} = arena(), e = spawnGeoAt(s, 'geoSnake', 480, 200, 0, 0);
    if (!e) throw new Error('no snake');
    const g = part(e);
    for (let i = 0; i < g.tail.length; i += 2) { g.tail[i] = 480 - (i / 2 + 1) * 9; g.tail[i + 1] = 200; }
    const atTail = bullet({x: 480 - 6 * 9, y: 188, vy: 680});
    expect(geoBulletStep(s, atTail)).toBe(true);
    expect(atTail.dead).toBe(true);
    expect(s.events.some(ev => ev.k === 'fx' && ev.fx === 'room' && ev.name === 'tail')).toBe(true);
    const atHead = bullet({x: 480, y: 185, vy: 680});
    expect(geoBulletStep(s, atHead)).toBe(false);
    const rocket = bullet({x: 480 - 6 * 9, y: 188, vy: 680, weapon: 'rocket', damage: 5.5});
    expect(geoBulletStep(s, rocket)).toBe(false);
    expect(geoRayWall(s, 480 - 6 * 9, 150, Math.PI / 2, 400)).toBeLessThan(60);
  });

  it('a repulsor shield blocks small shots from the front only, and never while charging', () => {
    const {s} = arena(), e = spawnGeoAt(s, 'geoRepulsor', 480, 280, 0, 0);
    if (!e) throw new Error('no repulsor');
    e.heading = 0;
    expect(geoBulletStep(s, bullet({x: 500, y: 280, vx: -680}))).toBe(true);
    expect(geoBulletStep(s, bullet({x: 480, y: 262, vy: 680}))).toBe(false);
    expect(geoBulletStep(s, bullet({x: 500, y: 280, vx: -680, weapon: 'rocket', damage: 5.5}))).toBe(false);
    e.tell = 0.3;
    expect(geoBulletStep(s, bullet({x: 500, y: 280, vx: -680}))).toBe(false);
  });

  it('a repulsor shield stops a minigun ray from the front on every pierce, not from the side, nor a flame', () => {
    const {s} = arena(), e = spawnGeoAt(s, 'geoRepulsor', 480, 280, 0, 0), back = spawnGeoAt(s, 'geoRepulsor', 400,
      280, 0, 0);
    if (!e || !back) throw new Error('no repulsor');
    e.heading = 0; back.heading = 0; e.hp = e.maxHp = 10;
    geoRayTargets(s, 0, 600, 280, Math.PI, 120 - e.r - 2, 1.12);
    damageEnemy(s, e, 1.12, {owner: 0});
    damageEnemy(s, back, 1.12, {owner: 0});   // the ray's second pierce
    expect(e.hp).toBe(e.maxHp);
    expect(back.hp).toBe(back.maxHp);
    damageEnemy(s, e, 3, {owner: 0});         // the shield-break pulse in the same step is not the ray
    expect(e.hp).toBeCloseTo(e.maxHp - 3, 5);
    geoRayTargets(s, 0, 480, 160, Math.PI / 2, 120 - e.r - 2, 1.12);
    damageEnemy(s, e, 1.12, {owner: 0});
    expect(e.hp).toBeCloseTo(e.maxHp - 4.12, 5);
    damageEnemy(s, back, 0.62, {owner: 0, kind: 'fire'});
    expect(back.hp).toBeCloseTo(back.maxHp - 0.62, 5);
  });

  it('the real minigun is stopped by a facing shield and gets through while it charges', () => {
    const {w, s, c} = arena(), p = w.players[0], e = spawnGeoAt(s, 'geoRepulsor', 480, 330, 0, 0);
    if (!p || !e) throw new Error('no repulsor');
    resetWeaponInventory(s, p, 'minigun');
    part(e).turn = 1e9; e.heading = Math.PI / 2;   // facing the player below it
    const fire = {...NEUTRAL_INPUT, aim: quantizeAim(-Math.PI / 2), fire: true};
    const seen: SimEvent[] = [];
    for (let i = 0; i < 30; i++) { seen.push(...step(w, [fire], [], c)); e.x = 480; e.y = 330; }
    expect(e.hp).toBe(e.maxHp);
    expect(seen.some(ev => ev.k === 'fx' && ev.fx === 'room' && ev.name === 'shield')).toBe(true);
    e.tell = 0.6;
    for (let i = 0; i < 20; i++) { step(w, [fire], [], c); e.x = 480; e.y = 330; }
    expect(e.dead || e.hp < e.maxHp).toBe(true);
  });

  it('a black hole wakes on its first hit, swallows, grows and collapses into a chain blast', () => {
    const {w, s} = arena(), hole = spawnGeoAt(s, 'geoBlackhole', 480, 280, 0, 0);
    if (!hole) throw new Error('no hole');
    damageEnemy(s, hole, 1, {owner: 0});
    const g = part(hole);
    expect(g.active).toBe(true);
    const snack = spawnGeoAt(s, 'geoDiamond', 490, 280, 0, 0), far = spawnGeoAt(s, 'geoDiamond', 480, 420, 0, 0);
    updateGeoEnemy(s, hole);
    expect(snack?.dead).toBe(true);
    expect(g.eat).toBe(1);
    expect(far?.dead).toBe(false);
    g.eat = 13;
    const last = spawnGeoAt(s, 'geoDiamond', 485, 280, 0, 0);
    updateGeoEnemy(s, hole);
    expect(last?.dead).toBe(true);
    expect(hole.dead).toBe(true);
    expect(far?.dead).toBe(true);
    expect(w.team.score).toBeGreaterThan(1000);
  });

  it('a splitter breaks into three flying shards, but not when swallowed', () => {
    const {w, s} = arena(), e = spawnGeoAt(s, 'geoSpinner', 480, 280, 0, 0);
    if (!e) throw new Error('no splitter');
    damageEnemy(s, e, 5, {owner: 0});
    const shards = w.enemies.filter(q => q.type === 'geoShard');
    expect(shards).toHaveLength(3);
    for (const q of shards) {
      const g = geoPart(q) as GeoEnemy;
      expect(Math.hypot(g.gvx, g.gvy)).toBeCloseTo(180, 5);
      expect(g.grace).toBeGreaterThan(0);
    }
    const eaten = spawnGeoAt(s, 'geoSpinner', 300, 280, 0, 0);
    if (eaten) damageEnemy(s, eaten, 99, {kind: 'gravity', noDrop: true});
    expect(w.enemies.filter(q => q.type === 'geoShard')).toHaveLength(3);
  });

  it('touching an enemy costs a life; gems pay $65', () => {
    const {w, s} = arena(), p = w.players[0];
    if (!p) throw new Error('no player');
    p.invuln = 0; p.invulnerabilityT = 0;
    const e = spawnGeoAt(s, 'geoDiamond', p.x + 5, p.y, 0, 0);
    if (e) updateGeoEnemy(s, e);
    expect(p.hp).toBe(4);
    const before = w.team.score;
    expect(geoCollect(s, p, {id: 1, type: 'geom', x: 1, y: 1, t: 5, max: 10, bob: 0, collected: false, owner: -1}))
      .toBe(true);
    expect(w.team.score - before).toBe(65);
    expect(w.circuit.records.geometry?.prizes).toBe(1);
    expect(p.stats.pickups).toBe(1);
  });

  it('a landed hit makes neon sparks in place of the shared ones', () => {
    const {s} = arena(), e = spawnGeoAt(s, 'geoSpinner', 480, 280, 0, 0);
    if (!e) throw new Error('no splitter');
    s.events.length = 0;
    damageEnemy(s, e, 1, {owner: 0});
    expect(s.events.some(ev => ev.k === 'fx' && ev.fx === 'room' && ev.name === 'hit')).toBe(true);
    expect(s.events.some(ev => ev.k === 'fx' && ev.fx === 'spark')).toBe(false);
  });
});

describe('the room', () => {
  it('touch aim assist leaves a sleeping black hole alone until nothing else is left', () => {
    const {w, s} = arena(), p = w.players[0], hole = spawnGeoAt(s, 'geoBlackhole', 480, 280, 0, 0);
    const other = spawnGeoAt(s, 'geoDiamond', 700, 400, 0, 0);
    if (!p || !hole || !other) throw new Error('no enemies');
    expect(GEOMETRY_ROOM.canTarget?.(s, p, hole)).toBe(false);
    expect(GEOMETRY_ROOM.canTarget?.(s, p, other)).toBe(true);
    other.dead = true;
    expect(GEOMETRY_ROOM.canTarget?.(s, p, hole)).toBe(true);
    other.dead = false; part(hole).active = true;
    expect(GEOMETRY_ROOM.canTarget?.(s, p, hole)).toBe(true);
  });

  it('a cleared room visited again stays done and leaves its phase and exits to the circuit', () => {
    const {w, s} = arena();
    w.phase = 'exit';
    GEOMETRY_ROOM.enter?.(s, 2, true);
    expect(w.phase).toBe('exit');
    expect((w.room as GeoRoom).done).toBe(true);
  });

  it('Dev Mode can name one of its shapes as the whole mix and pick the arrival walls', () => {
    const c: StepContext = {rooms: makeRoomRegistry([GEOMETRY_ROOM]), tuning: buildTuningTable(GEOMETRY_ROOM.tuning,
      {'room.geometry.mix': 'geoSnake', 'room.geometry.doors': 'north'})};
    const w = newRunWorld(practiceConfig('geometry', 'P1'), 4), sides = new Set<number>();
    for (let i = 0; i < 900; i++) {
      step(w, [NEUTRAL_INPUT], [], c);
      for (const m of (w.room as GeoRoom).marks) sides.add(m.side);
      if (w.players[0]) w.players[0].invulnerabilityT = 99;
    }
    expect(w.enemies.length).toBeGreaterThan(0);
    expect(w.enemies.every(e => e.type === 'geoSnake')).toBe(true);
    expect([...sides]).toEqual([0]);
  });

  it('Dev Mode ends the arrivals at once, and completing the room clears it', () => {
    const {w, s} = arena(), r = w.room as GeoRoom;
    spawnGeoAt(s, 'geoDiamond', 300, 300, 0, 0);
    GEOMETRY_ROOM.devActions.find(a => a.id === 'endArrivals')?.run(s, '');
    expect(r.closed).toBe(true);
    GEOMETRY_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(s, '');
    expect(r.done).toBe(true);
    expect(w.enemies).toHaveLength(0);
    expect(w.circuit.records.geometry?.cleared).toBe(true);
  });
});

describe('the HUD', () => {
  it('counts down the arrivals, then counts what is left, and points at sleeping black holes', () => {
    const {w, s} = arena();
    // What the HUD shows: the line in English, in capitals.
    const shown = (v: LineRef | null): string => (v ? upper(lineText(v)) : '');
    expect(shown(geoHud(s).objective)).toContain('SURVIVE');
    spawnGeoAt(s, 'geoBlackhole', 300, 300, 0, 0);
    const hud = geoHud(s);
    expect(shown(hud.prompt)).toContain('BLACK HOLE');
    expect(hud.markers).toHaveLength(1);
    (w.room as GeoRoom).closed = true;
    expect(shown(geoHud(s).objective)).toContain('1 LEFT');
  });
});
