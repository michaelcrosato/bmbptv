import {describe, expect, it} from 'vitest';
import {clamp, NEUTRAL_INPUT} from '../../../core/core-api.ts';
import {buildTuningTable, type TuningTable} from '../../../tuning/tuning-api.ts';
import {
  addBullet, damageEnemy, makeRoomRegistry, makeSim, newRunWorld, practiceConfig, SIM_TUNING, step,
  type Enemy, type Player, type Sim, type StepContext, type World,
} from '../../../sim/sim-api.ts';
import {ROBOTRON_ROOM} from '../robotron-room.ts';
import {robEmitShot} from '../robots/robotron-shots.ts';
import {ROB_HUMAN_BOX, ROB_PRACTICE} from '../robotron.data.ts';
import {robEnemy, type RobotronState} from './robotron-state.ts';

const REG = makeRoomRegistry([ROBOTRON_ROOM]);
interface Run { w: World; ctx: StepContext; table: TuningTable }

function practice(seed = 5, tuning: Record<string, unknown> = {}, loadout = ''): Run {
  const table = buildTuningTable([...SIM_TUNING, ...ROBOTRON_ROOM.tuning], tuning);
  return {w: newRunWorld(practiceConfig('robotron', 'P1', 5, 'blaster', loadout), seed),
    ctx: {tuning: table, rooms: REG}, table};
}
const room = (run: Run): RobotronState => run.w.room as RobotronState;
const sim = (run: Run): Sim => makeSim(run.w, run.table, REG);
function player(run: Run): Player {
  const p = run.w.players[0];
  if (!p) throw new Error('no player');
  return p;
}
const tick = (run: Run, n = 1): void => { for (let i = 0; i < n; i++) step(run.w, [NEUTRAL_INPUT], [], run.ctx); };
// Past the rule card and the wave's warm-up, with the contestant parked in a corner and unhurt.
function live(seed = 5, tuning: Record<string, unknown> = {}, loadout = ''): Run {
  const run = practice(seed, tuning, loadout);
  tick(run);
  for (let i = 0; i < 2000 && (run.w.broadcast.briefing || run.w.broadcast.entrance || room(run).ready > 0); i++) {
    tick(run);
  }
  park(run);
  return run;
}
function park(run: Run): void { const p = player(run); p.x = 40; p.y = 40; p.invuln = 99; }
const first = (run: Run, type: string): Enemy => {
  const e = run.w.enemies.find(x => x.type === type && !x.dead);
  if (!e) throw new Error(`no ${type}`);
  return e;
};
// Keep only these robots (and one far, frozen Grunt so the wave does not clear).
function keepOnly(run: Run, keep: readonly Enemy[]): Enemy {
  const anchor = run.w.enemies.find(e => e.type === 'rGrunt' && !keep.includes(e));
  if (!anchor) throw new Error('no anchor');
  for (const e of run.w.enemies) if (!keep.includes(e) && e !== anchor) e.dead = true;
  anchor.x = 900; anchor.y = 520;
  return anchor;
}

describe('Robotron: practice starts', () => {
  it('each practice loadout starts at its wave; only the full run can earn the secret', () => {
    const waves = ROB_PRACTICE.map(l => {
      const run = practice(3, {}, l.id);
      tick(run);
      return [room(run).wave, room(run).clean];
    });
    expect(waves).toEqual([[1, true], [3, false], [5, false]]);
  });
  it('shows the wave hint once, on the notice line, where the prompt steps aside', () => {
    const run = live(2);
    const r = room(run), s = sim(run);
    expect(r.notice).toEqual({id: 'room.robotron.wave_1.hint'});
    expect(run.w.broadcast.caption).not.toEqual({id: 'room.robotron.wave_1.hint'});
    expect(ROBOTRON_ROOM.hud?.(s, player(run)).prompt).toBeNull();
    r.noticeT = 0;
    expect(ROBOTRON_ROOM.hud?.(s, player(run)).prompt).toEqual({id: 'room.robotron.prompt'});
  });
});

describe('Robotron: humans', () => {
  it('a Brain converts a human into a Prog; destroying the Prog frees them where it fell', () => {
    const run = live(4, {'rob.startWave': '3', 'rob.freezeHumans': true});
    const r = room(run), brain = first(run, 'rBrain'), h = r.humans.find(x => x.status === 'alive');
    if (!h) throw new Error('no human');
    keepOnly(run, [brain]);
    h.x = brain.x + 20; h.y = brain.y;
    robEnemy(brain).target = h.id;
    for (let i = 0; i < 400 && h.status === 'alive'; i++) { park(run); tick(run); }
    expect(h.status).toBe('converted');
    expect(r.converted).toBe(1);
    const prog = run.w.enemies.find(e => e.type === 'rProg' && robEnemy(e).human === h.id);
    if (!prog) throw new Error('no prog');
    tick(run, 60);
    const b = ROB_HUMAN_BOX, at = {x: clamp(prog.x, b.l, b.r), y: clamp(prog.y, b.t, b.b)}; // humans stay on the floor
    damageEnemy(sim(run), prog, 99, {owner: 0});
    expect(h.status).toBe('alive');
    expect(r.recovered).toBe(1);
    expect(Math.abs(h.x - at.x) + Math.abs(h.y - at.y)).toBeLessThan(1e-9);
  });
  it('Hulks start well clear of the humans, so nobody is crushed before the contestant can get there', () => {
    for (const wave of ['1', '3', '5']) {
      for (const seed of [11, 12, 13]) {
        const run = practice(seed, {'rob.startWave': wave});
        tick(run);
        const hulks = run.w.enemies.filter(e => e.type === 'rHulk');
        expect(hulks.length).toBeGreaterThan(0);
        // 130 apart is over two seconds of Hulk walking after the warm-up (legacy placed them 45 apart).
        for (const e of hulks) {
          for (const h of room(run).humans) expect(Math.abs(e.x - h.x) + Math.abs(e.y - h.y)).toBeGreaterThan(130);
        }
      }
    }
  });
  it('humans still wandering when the rescue window closes are missed', () => {
    const run = live(5, {'rob.freezeHumans': true});
    const r = room(run), alive = r.humans.filter(x => x.status === 'alive').length;
    for (const e of run.w.enemies) if (e.type !== 'rHulk' && e.type !== 'rElectrode') e.dead = true;
    tick(run);
    expect(r.stage).toBe('rescue');
    for (let i = 0; i < 6 * 60 + 5 && r.wave === 1; i++) { park(run); tick(run); }
    expect(r.wave).toBe(2);
    expect(r.missed).toBe(alive);
    expect(r.history[0]).toMatchObject({wave: 1, missed: alive, saved: 0});
  });
});

describe('Robotron: machines', () => {
  it('an electrode shorts out a Grunt that walks into it: both go, for no score', () => {
    const run = live(6, {'sim.freezeAI': false});
    const zap = first(run, 'rElectrode'), grunt = first(run, 'rGrunt');
    keepOnly(run, [zap, grunt]);
    grunt.x = zap.x + 6; grunt.y = zap.y;
    const score = run.w.team.score, kills = run.w.team.kills;
    tick(run);
    expect(run.w.enemies.includes(zap) || run.w.enemies.includes(grunt)).toBe(false);
    expect(run.w.team.score).toBe(score);
    expect(run.w.team.kills).toBe(kills);
  });
  it('a Hulk soaks up an enemy shot like cover', () => {
    const run = live(7, {'sim.freezeAI': true});
    const r = room(run), hulk = first(run, 'rHulk'), s = sim(run);
    keepOnly(run, [hulk]);
    hulk.x = 500; hulk.y = 300;
    robEmitShot(s, {...hulk, x: 440, y: 300, type: 'rEnforcer'} as Enemy, 0, 'rSpark');
    expect(run.w.shots.length).toBe(1);
    tick(run, 30);
    expect(run.w.shots.length).toBe(0);
    expect(r.shotDown).toBe(0);
  });
  it('a rocket that meets an enemy shot bursts there with the tuned blast radius', () => {
    const blastHits = (blast: number): boolean => {
      const run = live(8, {'sim.freezeAI': true, 'weapon.rocket.blast': blast});
      const s = sim(run), grunt = first(run, 'rGrunt');
      keepOnly(run, [grunt]);
      grunt.x = 400; grunt.y = 300;
      robEmitShot(s, {...grunt, x: 320, y: 300, type: 'rTank'} as Enemy, Math.PI / 2, 'rShell');
      addBullet(s, {owner: 0, x: 312, y: 300, vx: 600, vy: 0, angle: 0, type: 'rocket', weapon: 'rocket', t: 1, r: 5,
        damage: 5});
      tick(run);
      expect(room(run).shotDown).toBe(1);
      return grunt.dead;
    };
    expect(blastHits(61)).toBe(false);
    expect(blastHits(100)).toBe(true);
  });
  it('Dev Mode "clear enemies" clears the wave but rules out the secret', () => {
    const run = live(9);
    ROBOTRON_ROOM.devActions.find(a => a.id === 'clearEnemies')?.run(sim(run));
    tick(run);
    expect(room(run).stage).toBe('rescue');
    expect(room(run).clean).toBe(false);
  });
});
