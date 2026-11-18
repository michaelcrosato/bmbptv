import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../core/core-api.ts';
import {lineText} from '../../lang/lang-api.ts';
import {aimFromVector, hashValue, NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {buildTuningTable, type TuningTable} from '../../tuning/tuning-api.ts';
import {
  damageEnemy, makeRoomRegistry, makeSim, newRunWorld, practiceConfig, roomRecord, step,
  type Enemy, type Player, type Sim, type StepContext, type World,
} from '../../sim/sim-api.ts';
import {ROBOTRON_ROOM} from './robotron-room.ts';
import type {RobotronState} from './play/robotron-state.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const REG = makeRoomRegistry([ROBOTRON_ROOM]);
const KILLABLE = (e: Enemy) => !e.dead && e.type !== 'rHulk' && e.type !== 'rElectrode';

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

// Step until the rule card (and any walk-on) has gone and the wave has warmed up.
function untilLive(run: Run, max = 2000): void {
  tick(run);
  for (let i = 0; i < max && (run.w.broadcast.briefing || run.w.broadcast.entrance || room(run).ready > 0); i++) {
    tick(run);
  }
}

function nearest<T extends {x: number; y: number}>(list: readonly T[], p: {x: number; y: number}): T | undefined {
  let best: T | undefined, d = Infinity;
  for (const t of list) {
    const dd = (t.x - p.x) * (t.x - p.x) + (t.y - p.y) * (t.y - p.y);
    if (dd < d) { d = dd; best = t; }
  }
  return best;
}

// A simple bot: walk toward the nearest human (else away from the nearest robot), shoot the nearest killable robot.
function botInput(run: Run): InputFrame {
  const p = player(run), r = run.w.room as RobotronState | null;
  if (!r) return NEUTRAL_INPUT;
  const human = nearest(r.humans.filter(h => h.status === 'alive'), p);
  const target = nearest(run.w.enemies.filter(e => KILLABLE(e) && e.spawn <= 0), p);
  const threat = nearest(run.w.enemies.filter(e => !e.dead), p);
  let mx = 0, my = 0;
  if (human) { mx = human.x - p.x; my = human.y - p.y; }
  else if (threat) { mx = p.x - threat.x; my = p.y - threat.y; }
  else { mx = 480 - p.x; my = 290 - p.y; }
  const len = Math.sqrt(mx * mx + my * my) || 1;
  const aim = target ? aimFromVector(target.x - p.x, target.y - p.y) : 0;
  return {...NEUTRAL_INPUT, mx: Math.round(mx / len * 127), my: Math.round(my / len * 127), aim, fire: !!target};
}

describe('Robotron: entry', () => {
  it('enters in combat with wave 1: five humans, then the robot formation, all warming up', () => {
    const run = practice();
    tick(run);
    const r = room(run);
    expect(run.w.phase).toBe('combat');
    expect(r.stage).toBe('wave');
    expect(r.wave).toBe(1);
    expect(r.humans.length).toBe(5);
    expect(run.w.enemies.length).toBe(26 + 3 + 9);
    expect(run.w.enemies.every(e => e.spawn > 0)).toBe(true);
    const p = player(run), far = (x: number, y: number) => Math.sqrt((x - p.x) * (x - p.x) + (y - p.y) * (y - p.y));
    for (const h of r.humans) expect(far(h.x, h.y)).toBeGreaterThan(150);
    expect(said(ROBOTRON_ROOM.hud?.(sim(run), player(run)).objective)).toBe('WAVE 1/5 / SAVED 0');
  });
  it('shows the wave banner once the rule card is gone', () => {
    const run = practice();
    tick(run);
    for (let i = 0; i < 1000 && room(run).bannerDue; i++) tick(run);
    expect(room(run).bannerDue).toBe(false);
    expect(said(room(run).notice)).toContain('TOUCH HUMANS');
  });
  it('is deterministic and survives a JSON round trip', () => {
    const a = practice(9), b = practice(9);
    for (let i = 0; i < 900; i++) { tick(a, botInput(a)); tick(b, botInput(b)); }
    expect(hashValue(a.w)).toBe(hashValue(b.w));
    const c: Run = {...a, w: JSON.parse(JSON.stringify(a.w)) as World, ctx: {tuning: a.table, rooms: REG}};
    for (let i = 0; i < 600; i++) { tick(a, botInput(a)); tick(c, botInput(c)); }
    expect(hashValue(c.w)).toBe(hashValue(a.w));
  });
});

describe('Robotron: play', () => {
  it('a bot shoots robots, rescues humans and reaches the next wave', () => {
    const run = practice(3);
    let rescued = 0, maxWave = 1;
    for (let i = 0; i < 4200; i++) {
      player(run).invuln = 5;                 // the scripted contestant cannot be hurt
      tick(run, botInput(run));
      rescued = Math.max(rescued, room(run).rescued);
      maxWave = Math.max(maxWave, room(run).wave);
    }
    expect(run.w.team.kills).toBeGreaterThan(20);
    expect(rescued).toBeGreaterThan(0);
    expect(run.w.team.score).toBeGreaterThan(0);
    expect(maxWave).toBeGreaterThanOrEqual(2);
  });
  it('touching a human rescues them for escalating cash; three rescues charge the EMP and overdrive', () => {
    const run = practice();
    untilLive(run);
    const r = room(run), p = player(run), before = run.w.team.score;
    for (const h of r.humans.slice(0, 3)) { h.x = p.x + 5; h.y = p.y; tick(run); }
    expect(r.rescued).toBe(3);
    expect(run.w.team.score - before).toBeGreaterThanOrEqual(1000 + 2000 + 3000);
    expect(r.emp).toBe(2);
    expect(r.overdrive).toBeGreaterThan(0);
  });
});

describe('Robotron: rescue details', () => {
  it('a full EMP stock turns the next charge into cash', () => {
    const run = practice(2);
    untilLive(run);
    const r = room(run), p = player(run), h = r.humans.find(x => x.status === 'alive');
    if (!h) throw new Error('no human');
    r.emp = 2; r.charge = 2;
    const before = run.w.team.score;
    h.x = p.x + 5; h.y = p.y;
    tick(run);
    expect(r.emp).toBe(2);
    expect(run.w.team.score - before).toBeGreaterThanOrEqual(1000 + 2000);
    expect(said(r.notice)).toContain('EMP FULL');
  });
  it('clearing the robots opens the rescue window, then the next wave comes', () => {
    const run = practice(4);
    untilLive(run);
    for (const e of run.w.enemies) if (e.type !== 'rHulk' && e.type !== 'rElectrode') e.dead = true;
    tick(run);
    const r = room(run);
    expect(r.stage).toBe('rescue');
    expect(run.w.enemies.length).toBe(0);
    expect(said(ROBOTRON_ROOM.hud?.(sim(run), player(run)).objective)).toMatch(/^WAVE 1\/5 \/ SAVED \d+ \/ RESCUE 6s$/);
    tick(run, NEUTRAL_INPUT, 6 * 60 + 2);
    expect(r.wave).toBe(2);
    expect(r.history[0]?.wave).toBe(1);
  });
  it('coming back from the Sanctuary keeps the room cleared and remembers the rescue', () => {
    const run = practice(6);
    tick(run);
    const s = sim(run), rec = roomRecord(s, 'robotron');
    Object.assign(rec.extra, {rRescued: 37, rTotal: 37, rWave: 5});
    run.w.room = ROBOTRON_ROOM.initRoom(s, true);
    ROBOTRON_ROOM.enter?.(s, 2, true);
    expect(room(run).stage).toBe('clear');
    expect(room(run).rescued).toBe(37);
    expect(said(ROBOTRON_ROOM.hud?.(s, player(run)).objective)).toBe('HUMANITY SURVIVES / 37 SAVED');
  });
});

describe('Robotron: winning', () => {
  // Rescue every human by walking onto them, then clear each wave's killable robots.
  function scriptedClear(run: Run): void {
    tick(run);
    for (let i = 0; i < 20000 && room(run).stage !== 'clear'; i++) {
      const p = player(run), r = room(run);
      p.invuln = 5;
      const h = r.humans.find(x => x.status === 'alive');
      if (h) { p.x = h.x; p.y = h.y; }
      if (r.stage === 'wave' && r.ready <= 0) {
        for (const e of run.w.enemies) if (KILLABLE(e) && e.spawn <= 0) damageEnemy(sim(run), e, 999, {owner: 0});
      }
      tick(run);
    }
  }

  it('five cleared waves with every human saved and no EMP clear the room and earn the Sanctuary', () => {
    const run = practice(12);
    scriptedClear(run);
    const r = room(run), rec = roomRecord(sim(run), 'robotron');
    expect(r.stage).toBe('clear');
    expect(r.history.map(h => h.wave)).toEqual([1, 2, 3, 4, 5]);
    expect(r.rescued).toBe(37);
    expect(rec.cleared).toBe(true);
    expect(rec.extra.rPerfect).toBe(1);
    expect(ROBOTRON_ROOM.secretMet?.(sim(run))).toBe(true);
    expect(said(ROBOTRON_ROOM.secretProgress?.(sim(run)))).toBe('37/37 HUMANS / PERFECT RESCUE / NO EMP');
    expect(run.w.phase).not.toBe('combat');
    // The clear notice asks for a gift until one is taken, then points at the exits.
    expect(said(r.notice)).toBe('HUMANITY SURVIVES / 37 SAVED / TAKE ONE GIFT');
    run.w.team.giftChosen = true;
    tick(run);
    expect(said(r.notice)).toBe('HUMANITY SURVIVES / 37 SAVED / USE AN OPEN EXIT');
  });
  it('a Dev Mode wave jump never earns the secret', () => {
    const run = practice(12);
    untilLive(run);
    ROBOTRON_ROOM.devActions.find(a => a.id === 'rob-next')?.run(sim(run));
    scriptedClear(run);
    expect(room(run).stage).toBe('clear');
    expect(ROBOTRON_ROOM.secretMet?.(sim(run))).toBe(false);
  });
});
