// TILT plays as a practice run: assaults arrive, balls and bullets kill them, the magnet tilts, targets start
// multiball, the Engine takes damage only from balls through its open core, and a scripted run clears the room.
import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../core/core-api.ts';
import {lineText} from '../../lang/lang-api.ts';
import {hashValue, NEUTRAL_INPUT, quantizeAim, type InputFrame} from '../../core/core-api.ts';
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import {
  addBullet, damageEnemy, makeRoomRegistry, makeSim, newRunWorld, practiceConfig, roomRecord, spawnEnemy, step,
} from '../../sim/sim-api.ts';
import type {Enemy, Shot, SimEvent, StepContext, World} from '../../sim/sim-api.ts';
import {TILT_ROOM} from './tilt-room.ts';
import type {TiltBall, TiltEnemy, TiltState} from './tilt-state.ts';
import {stepBalls} from './table/tilt-ball.ts';
import {bankHit, serve} from './table/tilt-table.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const ctx = (over: Record<string, unknown> = {}): StepContext =>
  ({tuning: buildTuningTable(TILT_ROOM.tuning, over), rooms: makeRoomRegistry([TILT_ROOM])});
const tilt = (w: World) => w.room as TiltState;
const engine = (w: World) => w.enemies.find(e => e.type === 'tEngine' && !e.dead) as Enemy;
const sim = (w: World, c: StepContext) => makeSim(w, c.tuning, c.rooms);

function start(seed = 1, loadout = '', c = ctx()): World {
  const w = newRunWorld(practiceConfig('tilt', 'P1', 5, 'blaster', loadout), seed);
  step(w, [NEUTRAL_INPUT], [], c);
  w.broadcast.briefing = null; // skip the rule card
  return w;
}

// Stays low on the table, fires at the nearest table enemy and works the magnet every 45 steps.
function bot(w: World, i: number): InputFrame {
  const p = w.players[0];
  if (!p) return NEUTRAL_INPUT;
  let near: Enemy | null = null, best = Infinity;
  for (const e of w.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (!e.dead && e.spawn < 0.3 && e.type !== 'tEngine' && d < best) { best = d; near = e; }
  }
  const mx = 480 + Math.sin(w.t * 0.7) * 200 - p.x, my = 440 - p.y, l = Math.hypot(mx, my) || 1;
  return {...NEUTRAL_INPUT, mx: Math.round(mx / l * 127), my: Math.round(my / l * 127), fire: !!near,
    room: i % 45 ? 0 : 1, aim: quantizeAim(near ? Math.atan2(near.y - p.y, near.x - p.x) : -Math.PI / 2)};
}

function play(w: World, steps: number, c: StepContext, seen?: SimEvent[]): World {
  for (let i = 0; i < steps && !w.team.ended; i++) {
    if (w.players[0]) w.players[0].invulnerabilityT = 99;
    const ev = step(w, [bot(w, i)], [], c);
    seen?.push(...ev);
  }
  return w;
}

const ball = (w: World, x: number, y: number, vx: number, vy: number): TiltBall => {
  const t = tilt(w);
  t.balls.length = 0;
  const b = serve(sim(w, ctx()), t, x, y) as TiltBall;
  Object.assign(b, {vx, vy});
  return b;
};

describe('TILT practice', () => {
  it('opens on the table with a held ball, centred, and the start pickups', () => {
    const w = start();
    expect(w.phase).toBe('combat');
    expect(tilt(w).stage).toBe('banks');
    expect(tilt(w).balls[0]?.held).toBe(0);
    expect(w.players[0]?.x).toBe(480);
    expect(w.pickups.map(p => p.type).sort()).toEqual(['invulnerability', 'rapid']);
    step(w, [NEUTRAL_INPUT], [], ctx());
    expect(said(w.broadcast.banner?.text)).toBe('TILT / COIL RUSH'); // after the rule card, which clears banners
  });

  it('plays: assaults arrive, balls and bullets kill them, sentries fire with a sound', () => {
    const c = ctx(), seen: SimEvent[] = [], w = play(start(3), 2400, c, seen);
    expect(tilt(w).assault.totalSpawned).toBeGreaterThanOrEqual(20);
    expect(w.team.kills).toBeGreaterThan(5);
    expect(seen.some(e => e.k === 'sound' && e.id === 'enemyShot')).toBe(true);
    expect(seen.some(e => e.k === 'fx' && e.fx === 'room')).toBe(true);
  });

  it('is deterministic', () => {
    const a = play(start(9), 900, ctx()), b = play(start(9), 900, ctx());
    expect(hashValue(a)).toBe(hashValue(b));
  });
});

describe('TILT table rules', () => {
  it('a ball at maximum speed never passes a target, from any side', () => {
    const w = start(), c = ctx(), s = sim(w, c), t = tilt(w);
    const approach = [[60, 0], [0, 60], [-60, 0], [45, 45]];
    for (const [i, g] of [[0, {x: 150, y: 146}], [4, {x: 480, y: 103}], [8, {x: 810, y: 276}]] as const) {
      for (const [dx, dy] of approach) {
        t.targets.fill(false); t.stage = 'banks';
        const d = Math.hypot(dx as number, dy as number);
        ball(w, g.x + (dx as number), g.y + (dy as number), -(dx as number) / d * 690, -(dy as number) / d * 690);
        for (let k = 0; k < 10 && !t.targets[i]; k++) stepBalls(s, t);
        expect(t.targets[i]).toBe(true);
      }
    }
  });

  it('drains only through the centre gap', () => {
    const w = start(), s = sim(w, ctx()), t = tilt(w);
    const b = ball(w, 100, 525, 0, 400);
    for (let k = 0; k < 5; k++) stepBalls(s, t);
    expect(b.dead).toBe(false);
    ball(w, 480, 525, 0, 400);
    for (let k = 0; k < 5; k++) stepBalls(s, t);
    expect(t.drains).toBe(1);
  });

  it('four quick launches tilt the machine; an automatic launch adds no heat', () => {
    const w = start(), s = sim(w, ctx()), t = tilt(w), p = w.players[0];
    if (!p) throw new Error('no player');
    for (let k = 0; k < 4; k++) {
      const b = ball(w, p.x, p.y - 20, 0, 0);
      b.held = p.pid;
      (p.room as {magnetCD: number}).magnetCD = 0;
      TILT_ROOM.action?.(s, p);
    }
    expect(t.overheats).toBe(1);
    expect(t.lockT).toBeGreaterThan(3);
    t.heat = 0; t.lockT = 0;
    Object.assign(ball(w, p.x, p.y - 20, 0, 0), {held: p.pid, holdT: 0.001});
    stepBalls(s, t);
    expect(t.heat).toBe(0);
    expect(t.balls[0]?.held).toBe(-1);
  });

  it('assaults then targets, or targets then assaults, both start multiball', () => {
    for (const targetsFirst of [false, true]) {
      const c = ctx(), w = start(4, '', c), s = sim(w, c), t = tilt(w);
      const breakAll = () => { for (let i = 0; i < 9; i++) bankHit(s, t, i, 0); };
      if (targetsFirst) { breakAll(); expect(t.stage).toBe('banks'); expect(t.banks).toEqual([true, true, true]); }
      Object.assign(t.assault, {wave: 3, left: 0});
      w.enemies.length = 0;
      step(w, [NEUTRAL_INPUT], [], c);
      expect(t.assault.done).toBe(true);
      if (!targetsFirst) breakAll();
      expect(t.stage).toBe('multiball');
      expect(t.balls.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('returning shows a cleared table', () => {
    const w = start(), t = TILT_ROOM.initRoom(sim(w, ctx()), true);
    expect(t.stage).toBe('clear');
    expect(t.targets.every(Boolean) && t.banks.every(Boolean) && t.balls.length === 0).toBe(true);
  });
});

describe('The Tilt Engine', () => {
  it('ignores gunfire and closed shutters; each phase is a third of its health', () => {
    const c = ctx(), w = start(2, 'engine', c), s = sim(w, c), e = engine(w), er = e.room as TiltEnemy;
    expect(tilt(w).stage).toBe('boss');
    e.spawn = 0; er.pause = 0; er.open = false;
    damageEnemy(s, e, 50, {kind: 'pinball'});
    er.open = true;
    damageEnemy(s, e, 50, {kind: 'normal'});
    expect(e.hp).toBe(e.maxHp);
    damageEnemy(s, e, 500, {kind: 'pinball'});
    expect(e.hp).toBeCloseTo(e.maxHp * 2 / 3);
    expect(er.phase).toBe(2);
    expect(er.pause).toBeGreaterThan(1);
  });

  it('a scripted run clears the room: assaults, targets, multiball, three phases, jackpot', () => {
    const c = ctx({'tilt.waveSize': 20}), w = start(6, '', c), t = tilt(w), seen: SimEvent[] = [];
    for (let i = 0; i < 60 * 150 && t.stage !== 'clear'; i++) {
      const s = sim(w, c), core = engine(w), er = core?.room as TiltEnemy | undefined;
      for (const e of w.enemies) if (e.type !== 'tEngine' && e.spawn <= 0) damageEnemy(s, e, 99, {owner: 0});
      if (t.assault.done && t.stage === 'banks') for (let k = 0; k < 9; k++) bankHit(s, t, k, 0);
      if (core && er?.open && core.spawn <= 0) ball(w, core.x, core.y + 50, 0, -600);
      if (w.players[0]) w.players[0].invulnerabilityT = 99;
      seen.push(...step(w, [NEUTRAL_INPUT], [], c));
    }
    expect(t.stage).toBe('clear');
    expect(w.phase).toBe('intermission');
    expect(roomRecord(sim(w, c), 'tilt').cleared).toBe(true);
    expect(roomRecord(sim(w, c), 'tilt').extra.engineDown).toBe(1);
    expect(seen.some(e => e.k === 'banner' && e.text.id === 'room.tilt.phase_title' &&
      e.text.values?.phase === 3)).toBe(true);
    expect(w.team.score).toBeGreaterThan(15000);
  });

  it('judges the Coin Return secret', () => {
    const c = ctx(), w = start(), s = sim(w, c), r = roomRecord(s, 'tilt');
    Object.assign(r.extra, {circuits: 3, drains: 0, overheats: 0, engineDown: 1});
    expect(TILT_ROOM.secretMet?.(s)).toBe(true);
    r.extra.drains = 1;
    expect(TILT_ROOM.secretMet?.(s)).toBe(false);
    expect(said(TILT_ROOM.secretProgress?.(s))).toContain('3/3 CIRCUITS');
  });
});

const dev = (w: World, c: StepContext, id: string, arg = '') =>
  TILT_ROOM.devActions.find(a => a.id === id)?.run(sim(w, c), arg);

describe('TILT Dev Mode and tuning', () => {
  it('end arrivals lets the assaults finish; complete room pays the jackpot', () => {
    const c = ctx(), w = start(4, '', c), t = tilt(w);
    play(w, 150, c);
    expect(w.enemies.length).toBeGreaterThan(0);
    dev(w, c, 'endArrivals');
    for (const e of [...w.enemies]) { e.spawn = 0; damageEnemy(sim(w, c), e, 999, {owner: 0}); }
    step(w, [NEUTRAL_INPUT], [], c);
    expect(t.assault.done).toBe(true); // legacy stalled here for good
    for (let i = 0; i < 9; i++) bankHit(sim(w, c), t, i, 0);
    expect(t.stage).toBe('multiball');
    const before = w.team.score;
    dev(w, c, 'finishRoom');
    expect(t.stage).toBe('clear');
    expect(w.phase).toBe('intermission');
    expect(roomRecord(sim(w, c), 'tilt').extra.engineDown).toBe(1);
    expect(w.team.score - before).toBeGreaterThanOrEqual(15000);
  });

  it('clear enemies keeps the Engine; the phase control breaks it to phase 3', () => {
    const c = ctx(), w = start(2, 'engine', c), s = sim(w, c);
    spawnEnemy(s, 'tMite', 0, {x: 100, y: 100, facing: 0});
    dev(w, c, 'clearEnemies');
    expect(w.enemies.map(e => e.type)).toEqual(['tEngine']);
    dev(w, c, 'phase', '3');
    const e = engine(w), er = e.room as TiltEnemy;
    expect(er.phase).toBe(3);
    expect(e.hp).toBeCloseTo(e.maxHp / 3);
    expect(er.pause).toBeGreaterThan(1);
  });

  it('declares the shared-name keys: the first supply gun, the Coin Return timer, table enemy stats', () => {
    const keys = TILT_ROOM.tuning.map(d => d.key);
    expect(keys).toEqual(expect.arrayContaining(['room.tilt.gun', 'room.coinreturn.bonus', 'enemy.tMite.hp',
      'enemy.tSentry.frequency', 'enemy.tEngine.bulletSpeed', 'tilt.startStage', 'tilt.trails']));
    const c = ctx({'room.tilt.gun': 'flame', 'enemy.tMite.hp': 10}), w = start(1, '', c);
    expect(w.pickups.map(p => p.type)).toContain('flame');
    expect(spawnEnemy(sim(w, c), 'tMite', 0, {x: 100, y: 100, facing: 0})?.maxHp).toBe(10);
  });

  it('writes a plain practice label (the guide screen adds the arrow)', () => {
    expect(TILT_ROOM.guide?.practiceLabel).not.toContain('→');
  });

  it('secret progress names a drain or a tilt and leaves the hits to the shared status', () => {
    const c = ctx(), w = start(), s = sim(w, c), t = tilt(w);
    expect(said(TILT_ROOM.secretProgress?.(s))).toBe('0/3 CIRCUITS ON ONE BALL / NO DRAINS OR OVERHEATS');
    t.overheats = 1;
    expect(said(TILT_ROOM.secretProgress?.(s))).toContain('THE MACHINE TILTED');
    t.drains = 1;
    expect(said(TILT_ROOM.secretProgress?.(s))).not.toContain('HITS');
  });
});

describe('TILT table details', () => {
  it('places sponsor gifts clear of the bumpers', () => {
    const s = sim(start(), ctx());
    for (const x of [329, 480, 631]) {
      const at = TILT_ROOM.giftSpot?.(s, x, 280) ?? {x, y: 280};
      for (const b of [{x: 340, y: 226}, {x: 620, y: 226}, {x: 480, y: 315}]) {
        expect(Math.hypot(at.x - b.x, at.y - b.y)).toBeGreaterThanOrEqual(61.9);
      }
    }
  });

  it('a thief steals an uncharged ball and gives it back when it dies', () => {
    const c = ctx(), w = start(), s = sim(w, c), t = tilt(w);
    w.enemies.length = 0;
    const thief = spawnEnemy(s, 'tThief', 0, {x: 300, y: 300, facing: 0}) as Enemy;
    const b = ball(w, 300, 318, 0, -200);
    b.charge = 0;
    stepBalls(s, t);
    expect(t.balls.length).toBe(0);
    expect((thief.room as TiltEnemy).carry).toBe(true);
    damageEnemy(s, thief, 99, {owner: 0});
    expect(t.balls.length).toBe(1);
  });

  it('player shots bounce off the walls with 20% more damage until they run out; bank shots bounce once', () => {
    const c = ctx(), w = start(), s = sim(w, c);
    tilt(w).balls.length = 0;
    const b = addBullet(s, {owner: 0, x: 8, y: 450, vx: -600, vy: 0, angle: Math.PI, type: 'normal',
      weapon: 'blaster', t: 1.7, r: 3, damage: 1});
    if (!b) throw new Error('no bullet');
    b.px = 20; b.py = 450;
    expect(TILT_ROOM.bulletContact?.(s, b)).toBe(false);
    expect(b.vx).toBeGreaterThan(0);
    expect(b.damage).toBeCloseTo(1.2);
    Object.assign(b, {x: 952, px: 940});
    TILT_ROOM.bulletContact?.(s, b);
    expect(b.vx).toBeLessThan(0);
    Object.assign(b, {x: 8, px: 20});
    expect(TILT_ROOM.bulletContact?.(s, b)).toBe(true);
    expect(b.dead).toBe(true);
    const shot: Shot = {id: 1, x: 8, y: 300, vx: -100, vy: 0, t: 5, r: 4, type: 'tiltBank', source: 'tSentry',
      dead: false};
    TILT_ROOM.shotContact?.(s, shot);
    expect(shot.vx).toBe(100);
    Object.assign(shot, {x: 952});
    TILT_ROOM.shotContact?.(s, shot);
    expect(shot.vx).toBe(100); // its one bounce is spent: it leaves the table
  });

  it('the Engine volleys fans and rings with floor marks, and pulls balls in phase 3', () => {
    const c = ctx(), w = start(2, 'engine', c), s = sim(w, c), e = engine(w), er = e.room as TiltEnemy;
    w.enemies.length = 0; w.enemies.push(e); w.shots.length = 0;
    Object.assign(er, {phase: 2, pause: 0, attack: 0});
    e.spawn = 0; e.shootT = 0.001;
    TILT_ROOM.enemyUpdate?.(s, e);
    expect(w.shots.length).toBe(9); // odd attack: the aimed fan
    expect(w.hazards.map(h => h.r)).toEqual([34]);
    w.shots.length = 0; e.shootT = 0.001;
    TILT_ROOM.enemyUpdate?.(s, e);
    expect(w.shots.length).toBe(14); // even attack: the ring with two gaps
    Object.assign(er, {phase: 3, age: 0});
    e.shootT = 9;
    const b = ball(w, 480, 420, 0, 0);
    TILT_ROOM.enemyUpdate?.(s, e);
    expect(b.vy).toBeLessThan(0);
  });
});
