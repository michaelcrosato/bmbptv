import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../../core/core-api.ts';
import {lineText} from '../../../lang/lang-api.ts';
import {aimFromVector, NEUTRAL_INPUT, type InputFrame} from '../../../core/core-api.ts';
import {buildTuningTable, type TuningTable} from '../../../tuning/tuning-api.ts';
import {
  damageEnemy, makeRoomRegistry, makeSim, newRunWorld, practiceConfig, roomRecord, step,
  type Enemy, type Player, type Sim, type StepContext, type World,
} from '../../../sim/sim-api.ts';
import {ROBOTRON_ROOM} from '../robotron-room.ts';
import {robConvert} from '../play/robotron-humans.ts';
import {robEnemy, type RobotronState} from '../play/robotron-state.ts';
import {robEmitShot} from './robotron-shots.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const REG = makeRoomRegistry([ROBOTRON_ROOM]);
interface Run { w: World; ctx: StepContext; table: TuningTable }

function practice(seed = 5, tuning: Record<string, unknown> = {}): Run {
  const table = buildTuningTable(ROBOTRON_ROOM.tuning, tuning);
  return {w: newRunWorld(practiceConfig('robotron', 'P1'), seed), ctx: {tuning: table, rooms: REG}, table};
}
const room = (run: Run): RobotronState => run.w.room as RobotronState;
const sim = (run: Run): Sim => makeSim(run.w, run.table, REG);
function player(run: Run): Player {
  const p = run.w.players[0];
  if (!p) throw new Error('no player');
  return p;
}
function tick(run: Run, input: InputFrame = NEUTRAL_INPUT, n = 1): void {
  for (let i = 0; i < n; i++) step(run.w, [input], [], run.ctx);
}
// Past the rule card and the wave's warm-up.
function live(seed = 5, tuning: Record<string, unknown> = {}): Run {
  const run = practice(seed, tuning);
  tick(run);
  for (let i = 0; i < 2000 && (run.w.broadcast.briefing || run.w.broadcast.entrance || room(run).ready > 0); i++) {
    tick(run);
  }
  return run;
}
const first = (run: Run, type: string): Enemy => {
  const e = run.w.enemies.find(x => x.type === type && !x.dead);
  if (!e) throw new Error(`no ${type}`);
  return e;
};

describe('Robotron: robots', () => {
  it('robots are immune while warming up; Hulks are pushed, never hurt; Grunts fall to one pulse', () => {
    const run = practice();
    tick(run);
    const grunt = first(run, 'rGrunt');
    damageEnemy(sim(run), grunt, 5, {owner: 0});
    expect(grunt.dead).toBe(false);
    expect(ROBOTRON_ROOM.shootable?.(sim(run), grunt)).toBe(false);
    for (let i = 0; i < 2000 && room(run).ready > 0; i++) tick(run);
    const hulk = first(run, 'rHulk'), g2 = first(run, 'rGrunt');
    damageEnemy(sim(run), hulk, 5, {owner: 0});
    expect(hulk.hp).toBe(hulk.maxHp);
    expect(Math.abs(robEnemy(hulk).dx) + Math.abs(robEnemy(hulk).dy)).toBeGreaterThan(0);
    damageEnemy(sim(run), g2, 1.25, {owner: 0});
    expect(g2.dead).toBe(true);
    expect(run.w.team.kills).toBeGreaterThan(0);
  });
  it('a Hulk crushes the human it reaches', () => {
    const run = live(8);
    const r = room(run), hulk = first(run, 'rHulk'), h = r.humans.find(x => x.status === 'alive');
    if (!h) throw new Error('no human');
    player(run).x = 900; player(run).y = 500;
    h.x = hulk.x + 5; h.y = hulk.y; h.safeT = 0;
    robEnemy(hulk).target = h.id;
    tick(run);
    expect(h.status).toBe('lost');
    expect(r.lost).toBe(1);
  });
  it('a Brain skips a human another Brain is already converting', () => {
    const run = live(4, {'rob.startWave': '3'});
    const r = room(run), [a, b] = run.w.enemies.filter(e => e.type === 'rBrain' && !e.dead);
    const h = r.humans.find(x => x.status === 'alive');
    if (!a || !b || !h) throw new Error('setup');
    player(run).invuln = 5;
    h.captor = a.id;
    h.progress = 0.5;
    robEnemy(b).target = h.id;
    tick(run);
    expect(robEnemy(b).target).not.toBe(h.id);
  });
  it('factories drift back from the walls and build their children', () => {
    const run = live(2, {'rob.startWave': '2', 'rob.factoryGap': 0.5});
    const sphere = first(run, 'rSphere');
    player(run).invuln = 99;
    sphere.x = 60; sphere.y = 280; sphere.heading = Math.PI;
    tick(run, NEUTRAL_INPUT, 3);
    expect(Math.cos(sphere.heading)).toBeGreaterThan(0);
    tick(run, NEUTRAL_INPUT, 60);
    expect(robEnemy(sphere).made).toBeGreaterThan(0);
  });
});

describe('Robotron: the EMP and enemy shots', () => {
  it('needs a charge, then clears shots, stuns robots and frees a converted human', () => {
    const run = live(4, {'rob.startEMP': 0, 'rob.startWave': '3'});
    const r = room(run), s = sim(run), p = player(run);
    ROBOTRON_ROOM.action?.(s, p);
    expect(r.empUsed).toBe(0);
    expect(said(r.notice)).toContain('HUMANS TO CHARGE AN EMP');
    r.emp = 1;
    robEmitShot(s, first(run, 'rGrunt'), 0, 'rSpark');
    const h = r.humans.find(x => x.status === 'alive');
    if (!h) throw new Error('no human');
    robConvert(s, r, h, first(run, 'rBrain'));
    expect(h.status).toBe('converted');
    tick(run, {...NEUTRAL_INPUT, room: 1});
    expect(r.empUsed).toBe(1);
    expect(run.w.shots.length).toBe(0);
    expect(h.status).toBe('alive');
    const standing = run.w.enemies.filter(e => !e.dead);
    expect(standing.some(e => e.type === 'rHulk')).toBe(true);
    expect(standing.every(e => robEnemy(e).stun > 0)).toBe(true);
  });
  it('enemy shots can be shot down; tank shells bounce off the walls', () => {
    const run = live(6, {'sim.freezeAI': true});
    const r = room(run), p = player(run), s = sim(run), keep = first(run, 'rGrunt');
    for (const e of run.w.enemies) if (e !== keep) e.dead = true;
    keep.x = 900; keep.y = 520;
    p.x = 300; p.y = 300; p.invuln = 5;
    tick(run);
    const tank = {...keep, x: 390, y: 300, type: 'rTank'} as Enemy;
    robEmitShot(s, tank, Math.PI, 'rSpark');
    for (let i = 0; i < 30 && r.shotDown === 0; i++) {
      p.x = 300; p.y = 300;
      tick(run, {...NEUTRAL_INPUT, aim: aimFromVector(1, 0), fire: true});
    }
    expect(r.shotDown).toBeGreaterThanOrEqual(1);
    robEmitShot(s, {...tank, x: 30, y: 200} as Enemy, Math.PI, 'rShell');
    const shell = run.w.shots[run.w.shots.length - 1];
    expect(shell?.type).toBe('rShell');
    tick(run, NEUTRAL_INPUT, 20);
    expect(shell?.vx).toBeGreaterThan(0);
    expect(r.shells.find(x => x.id === shell?.id)?.n).toBe(1);
  });
  it('rescue overdrive speeds up a supply gun too', () => {
    const run = live(7, {'sim.freezeAI': true});
    const r = room(run), p = player(run);
    p.weapon = 'rapid'; p.weaponT = 30; p.fireT = 1;
    r.overdrive = 5;
    tick(run);
    expect(p.fireT).toBeCloseTo(1 - 1.55 / 60, 6);
  });
  it('Dev "complete room" clears it without the secret', () => {
    const run = live(3);
    ROBOTRON_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(sim(run));
    expect(room(run).stage).toBe('clear');
    expect(roomRecord(sim(run), 'robotron').cleared).toBe(true);
    expect(ROBOTRON_ROOM.secretMet?.(sim(run))).toBe(false);
  });
});
