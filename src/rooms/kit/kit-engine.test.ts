import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../../core/core-api.ts';
import {addBullet, roomRecord, type RoomSim} from '../../sim/sim-api.ts';
import {
  KIT_FLAGS, kitDevActions, kitHooks, kitPracticeRun, kitSim, kitSteps, kitTuning, type Box, type KitDef, type KitRun,
  type KitState, type Prop,
} from './kit-api.ts';
import {moveBody, rayToBox, rayToCircle, raySurface, visible} from './engine/kit-geom.ts';

// A tiny kit room: one wall in the middle, one prop, a boss that appears when `goal` reaches 1.
const WALL: Box = {x: 480, y: 280, w: 40, h: 120};
const PROP: Prop = {x: 300, y: 200, r: 10};
const T = kitTuning('kittest', 'Kit test', 'spread');
const hitsOnProp: number[] = [];
const DEF: KitDef = {
  id: 'kittest', color: '#fff', boss: 'kBoss', bossName: 'THE TEST', bossSpot: {x: 700, y: 140},
  bossPath: [0.5, 0.5, 1], waves: ['kGrunt', 'kHeavy'], ghosts: [], strafers: [], volley: {}, reload: {},
  gun: 'spread', gunSpot: {x: 480, y: 440}, keys: T.keys, stats: {goal: 0},
  secret: {met: sum => (sum.goal ?? 0) >= 1, progress: sum => `GOAL ${sum.goal ?? 0}/1`},
  text: {controls: 'T / Y: TEST', action: 'TEST', prompt: 'TEST PROMPT'},
  newState: (_s, base) => base, newPlayer: (_s, _p, base) => base, rescue: () => ({x: 200, y: 400}),
  objectiveMet: (_s, st) => (st.stats.goal ?? 0) >= 1, objective: (_s, st) => `GOAL ${st.stats.goal}/1`,
  walls: () => [WALL], props: () => [PROP], hitProp: (_s, _p, dmg) => { hitsOnProp.push(dmg); },
  action: (_s, _p, ready) => (ready ? 2 : null),
};
const ROOM: RoomSim<KitState> = {
  id: 'kittest', secretRoom: null, flags: KIT_FLAGS, tuning: T.decls, guide: null, ruleCard: null, practice: [],
  devActions: kitDevActions(DEF), keys: [],
  enemyTypes: {kGrunt: [3, 60, 11, 100], kHeavy: [9, 40, 16, 300], kBoss: [60, 30, 30, 5000]},
  enemyNames: {kGrunt: 'Grunt', kHeavy: 'Heavy', kBoss: 'The Test'},
  entry: {id: 'kittest', name: 'KIT TEST', short: 'KIT TEST', tier: 1, theme: 'kittest', kind: 'themed', color: '#fff',
    map: [0, 0], links: [], parent: null, secret: null, challenge: 'Test the kit.', spawn: '', gun: 'spread',
    doors: [], count: 0, vehicles: {}, hazard: null, rule: null},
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
  });
});
