import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../../core/core-api.ts';
import {addBullet, roomRecord, spawnEnemy, spawnPickup, type RoomSim} from '../../sim/sim-api.ts';
import {
  KIT_FLAGS, kitDevActions, kitHooks, kitPracticeRun, kitSim, kitSteps, kitTuning, type Box, type KitDef, type KitRun,
  type KitState, type Prop,
} from './kit-api.ts';
import {moveBody, rayToBox, rayToCircle, raySurface, spotClear, visible} from './engine/kit-geom.ts';

// A tiny kit room: one wall in the middle, one prop, a boss that appears when `goal` reaches 1. Its words borrow
// Powder Keg's lines.
const WALL: Box = {x: 480, y: 280, w: 40, h: 120};
const PROP: Prop = {x: 300, y: 200, r: 10};
const T = kitTuning('kittest', 'Kit test', 'spread');
const hitsOnProp: number[] = [];
const DEF: KitDef = {
  id: 'kittest', color: '#fff', boss: 'kBoss', bossName: {id: 'room.powder.boss_name'}, bossSpot: {x: 700, y: 140},
  bossPath: [0.5, 0.5, 1], waves: ['kGrunt', 'kHeavy'], ghosts: [], strafers: [], volley: {}, reload: {},
  gun: 'spread', gunSpot: {x: 480, y: 440}, keys: T.keys, stats: {goal: 0},
  secret: {met: sum => (sum.goal ?? 0) >= 1, progress: sum => ({id: 'room.powder.secret_progress',
    values: {n: sum.goal ?? 0}})},
  text: {controls: {id: 'room.powder.card.tip'}, action: {id: 'room.powder.action'},
    prompt: {id: 'room.powder.prompt'}},
  newState: (_s, base) => base, newPlayer: (_s, _p, base) => base, rescue: () => ({x: 200, y: 400}),
  objectiveMet: (_s, st) => (st.stats.goal ?? 0) >= 1,
  objective: (_s, st) => ({id: 'room.powder.objective', values: {n: st.stats.goal ?? 0, max: 1, chain: 0}}),
  walls: () => [WALL], props: () => [PROP], hitProp: (_s, _p, dmg) => { hitsOnProp.push(dmg); },
  action: (_s, _p, ready) => (ready ? 2 : null), hint: () => ({id: 'room.powder.hint'}),
};
const ROOM: RoomSim<KitState> = {
  id: 'kittest', secretRoom: null, flags: KIT_FLAGS, tuning: T.decls, guide: null, ruleCard: null, practice: [],
  devActions: kitDevActions(DEF), keys: [],
  enemyTypes: {kGrunt: [3, 60, 11, 100], kHeavy: [9, 40, 16, 300], kBoss: [60, 30, 30, 5000]},
  enemyNames: {kGrunt: {id: 'enemy.grunt.name'}, kHeavy: {id: 'enemy.zbrute.name'},
    kBoss: {id: 'room.powder.boss_name'}},
  entry: {id: 'kittest', tier: 1, theme: 'kittest', kind: 'themed', color: '#fff', map: [0, 0], links: [], parent: null,
    secret: null, gun: 'spread', doors: [], count: 0, vehicles: {}, hazard: null, rule: null},
  ...kitHooks(DEF),
};

function started(): KitRun {
  const run = kitPracticeRun(ROOM);
  for (let i = 0; i < 1200 && (run.w.broadcast.briefing || (run.w.room as KitState).ready > 0); i++) {
    kitSteps(run, 1, () => NEUTRAL_INPUT);
  }
  (run.w.players[0] as {invuln: number}).invuln = 9999;
  return run;
}

describe('kit geometry', () => {
  it('finds rays against circles and boxes', () => {
    expect(rayToCircle(0, 0, 1, 0, 10, 0, 2)).toBeCloseTo(8);
    expect(rayToCircle(0, 0, 1, 0, 10, 5, 2)).toBeNull();
    expect(rayToBox(0, 0, 1, 0, {x: 10, y: 0, w: 4, h: 4})).toBeCloseTo(8);
    expect(rayToBox(0, 10, 1, 0, {x: 10, y: 0, w: 4, h: 4})).toBeNull();
    expect(rayToBox(10, 0, 1, 0, {x: 10, y: 0, w: 4, h: 4})).toBe(0);
  });

  it('reports the nearest wall or prop, and line of sight through neither', () => {
    const s = kitSim(kitPracticeRun(ROOM));
    const hit = raySurface(s, DEF, 300, 280, 1, 0, 500);
    expect(hit.box).toBe(WALL);
    expect(hit.t).toBeCloseTo(160);
    expect(raySurface(s, DEF, 250, 200, 1, 0, 500).prop).toBe(PROP);
    expect(visible(s, DEF, {x: 400, y: 280}, {x: 560, y: 280})).toBe(false);
    expect(visible(s, DEF, {x: 400, y: 100}, {x: 560, y: 100})).toBe(true);
  });

  it('slides bodies along walls and never pushes one through (N14)', () => {
    const s = kitSim(kitPracticeRun(ROOM));
    const body = {x: 440, y: 250, r: 10};
    moveBody(s, DEF, body, 20, 5);
    expect(body.x).toBeCloseTo(450);
    expect(body.y).toBeCloseTo(255);
    const inside = {x: 492, y: 280, r: 10};  // teleported inside, right of centre: out to the right side
    moveBody(s, DEF, inside, 0, 0);
    expect(inside.x).toBeCloseTo(510);
  });
});

describe('kit shots and flow', () => {
  it('stops bullets at walls, and a shot prop takes the hit', () => {
    const run = started(), s = kitSim(run);
    const spec = {owner: 0, vx: 600, vy: 0, angle: 0, type: 'normal', weapon: 'blaster' as const, t: 2, r: 4,
      damage: 1};
    addBullet(s, {...spec, x: 380, y: 280});
    addBullet(s, {...spec, x: 250, y: 200});
    kitSteps(run, 30, () => NEUTRAL_INPUT);
    expect(run.w.bullets.length).toBe(0);
    expect(hitsOnProp).toContain(1);
  });

  it('rockets blast when they time out (N8)', () => {
    const run = started(), s = kitSim(run);
    addBullet(s, {owner: 0, x: 200, y: 120, vx: 300, vy: 0, angle: 0, type: 'rocket', weapon: 'rocket', t: 0.1, r: 5,
      damage: 5});
    kitSteps(run, 10, () => NEUTRAL_INPUT);
    expect(run.events.some(e => e.k === 'fx' && e.fx === 'explode')).toBe(true);
  });

  it('runs waves, the action cooldown, the boss and the clear', () => {
    const run = started();
    kitSteps(run, 600, () => NEUTRAL_INPUT);
    expect(run.w.enemies.length).toBeGreaterThan(0);
    kitSteps(run, 1, () => ({...NEUTRAL_INPUT, room: 1}));
    expect((run.w.players[0]?.room as {cd: number}).cd).toBeGreaterThan(1.9);
    (run.w.room as KitState).stats.goal = 1;
    kitSteps(run, 2, () => NEUTRAL_INPUT);
    expect((run.w.room as KitState).stage).toBe('boss');
    const s = kitSim(run);
    ROOM.devActions.find(a => a.id === 'clearEnemies')?.run(s);
    kitSteps(run, 1, () => NEUTRAL_INPUT);
    expect(run.w.enemies.map(e => e.type)).toEqual(['kBoss']);
    ROOM.devActions.find(a => a.id === 'finishRoom')?.run(s);
    expect(roomRecord(s).cleared).toBe(true);
    expect(roomRecord(s).extra).toMatchObject({goal: 1, bossDead: 1});
    expect(ROOM.secretMet?.(s)).toBe(true);
    const back = ROOM.initRoom(s, true); // a return visit shows the counters as they were left
    expect(back).toMatchObject({stage: 'clear', stats: {goal: 1}});
  });
});

describe('kit fixes', () => {
  it('V1: an item that would land in a wall or a prop moves to the nearest clear spot', () => {
    const run = started(), s = kitSim(run);
    spawnPickup(s, 'gold', 480, 280, 14);
    spawnPickup(s, 'cash', 300, 200, 14);
    spawnPickup(s, 'tv', 200, 300, 14);
    const [gold, cash, tv] = ['gold', 'cash', 'tv'].map(type => run.w.pickups.find(p => p.type === type));
    for (const item of [gold, cash]) expect(item && spotClear(s, DEF, item.x, item.y, 12, true)).toBe(true);
    expect(tv).toMatchObject({x: 200, y: 300});
  });

  it("N5: the boss's banner carries its real hint, not the phase-change warning", () => {
    const run = started();
    (run.w.room as KitState).stats.goal = 1;
    kitSteps(run, 2, () => NEUTRAL_INPUT);
    expect(run.events.some(e => e.k === 'banner' && e.text.id === 'room.kittest.boss_name')).toBe(true);
    expect(run.events.some(e => e.k === 'caption' && e.text.id === 'room.powder.hint')).toBe(true);
    expect(run.events.some(e => e.k === 'caption' && e.text.id === 'room.kit.phase_change')).toBe(false);
  });

  it('a boss that arrives another way (Dev Mode spawn) is summoned in place: the boss stage and bar', () => {
    const run = started(), s = kitSim(run);
    const boss = spawnEnemy(s, 'kBoss', 0);
    kitSteps(run, 1, () => NEUTRAL_INPUT);
    const st = run.w.room as KitState;
    expect(st.stage).toBe('boss');
    expect(st.bossId).toBe(boss?.id);
    expect(ROOM.hud?.(s, run.w.players[0] as never).boss?.name).toEqual({id: 'room.powder.boss_name'});
  });

  it('a piercing shot counts one hit however many enemies it passes through', () => {
    const run = started(), s = kitSim(run);
    for (const x of [150, 200, 250]) {
      const e = spawnEnemy(s, 'kHeavy', 0, {x, y: 460, facing: 0});
      if (e) e.hp = 999;
    }
    const hits = run.w.team.hits;
    addBullet(s, {owner: 0, x: 100, y: 460, vx: 900, vy: 0, angle: 0, type: 'laser', weapon: 'laser', t: 0.3, r: 3,
      damage: 1, pierce: 9});
    kitSteps(run, 12, () => NEUTRAL_INPUT);
    expect(run.w.enemies.filter(e => e.hp < 999).length).toBe(3);
    expect(run.w.team.hits - hits).toBe(1);
  });
});
