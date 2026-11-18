import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../../core/core-api.ts';
import {lineText, upper} from '../../../lang/lang-api.ts';
import {hashValue, NEUTRAL_INPUT, quantizeAim, type InputFrame} from '../../../core/core-api.ts';
import {damageEnemy, roomRecord, type Enemy, type Player, type World} from '../../../sim/sim-api.ts';
import {kitBot, kitEnemy, kitPracticeRun, kitSim, kitSteps, spawnAt, type KitRun} from '../../kit/kit-api.ts';
import {DRIFT_DEF, DRIFT_ROOM} from '../drift-room.ts';
import {addRock, addSalvage, type DriftPlayer, type DriftState} from '../orbit/drift-state.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const st = (w: World) => w.room as DriftState;
const me = (w: World) => w.players[0] as Player;
const pilot = (w: World) => me(w).room as DriftPlayer;
const idle = () => NEUTRAL_INPUT;
const dev = (run: KitRun, id: string) => DRIFT_ROOM.devActions.find(a => a.id === id)?.run(kitSim(run));

// A quiet field after the rule card and countdown: no arrivals, no wrecks, no floor items, the player protected.
function started(seed = 6, wrecks = false): KitRun {
  const run = kitPracticeRun(DRIFT_ROOM, seed);
  dev(run, 'endArrivals');
  for (let i = 0; i < 1200 && (run.w.broadcast.briefing || st(run.w).ready > 0); i++) kitSteps(run, 1, idle);
  me(run.w).invuln = 9999;
  run.w.pickups.length = 0;
  if (!wrecks) st(run.w).rocks.length = 0;
  return run;
}

const aimAt = (w: World, x: number, y: number, fire = false, room = 0): InputFrame =>
  ({...NEUTRAL_INPUT, fire, room, aim: quantizeAim(Math.atan2(y - me(w).y, x - me(w).x))});

function foe(run: KitRun, type: string, x: number, y: number): Enemy {
  const e = spawnAt(kitSim(run), type, x, y);
  if (!e) throw new Error('no spawn');
  e.spawn = 0;
  return e;
}

describe('Star Drift', () => {
  it('enters with eight wrecks drifting around the receiver and the laser waiting', () => {
    const run = kitPracticeRun(DRIFT_ROOM);
    expect(st(run.w).rocks.length).toBe(8);
    expect(st(run.w).rocks.every(r => r.level === 2 && r.r === 27)).toBe(true);
    expect(run.w.pickups.some(p => p.type === 'laser')).toBe(true);
  });

  it('plays: drones and saucers arrive and the bot fights them while drifting', () => {
    const run = kitPracticeRun(DRIFT_ROOM, 4);
    let most = 0;
    kitSteps(run, 3000, i => { most = Math.max(most, run.w.enemies.length); return kitBot(run.w, i, 150); });
    expect(most).toBeGreaterThan(3);
    expect(run.w.team.kills).toBeGreaterThan(0);
    expect(run.events.some(e => e.k === 'fx' && e.fx === 'explode')).toBe(true);
  });

  it('thrust builds a capped drift that coasts after release, and every shot kicks back', () => {
    const run = started(), p = me(run.w);
    p.x = 300; p.y = 300;
    kitSteps(run, 90, () => ({...NEUTRAL_INPUT, mx: 127}));
    expect(pilot(run.w).vx).toBeCloseTo(205 * 1.55, 3);
    const x0 = p.x;
    kitSteps(run, 30, idle);
    expect(p.x - x0).toBeGreaterThan(140);
    pilot(run.w).vx = 0; pilot(run.w).vy = 0;
    p.x = 480; p.y = 200;
    kitSteps(run, 1, () => aimAt(run.w, 900, 200, true));
    expect(pilot(run.w).vx).toBeLessThan(0);
  });

  it('bounces off the arena edge instead of sticking to it (legacy N2)', () => {
    const run = started(), p = me(run.w);
    p.x = 40; p.y = 300;
    pilot(run.w).vx = -150; pilot(run.w).vy = 0;
    kitSteps(run, 30, idle);
    expect(pilot(run.w).vx).toBeGreaterThan(80);
    expect(p.x).toBeGreaterThan(40);
  });

  it('shot wrecks split and spill salvage; three can be carried and are delivered at the receiver', () => {
    const run = started(), p = me(run.w);
    addRock(st(run.w), 480, 120, 0, 0, 2, -1);
    p.x = 480; p.y = 420;
    for (let i = 0; i < 200 && st(run.w).rocks.some(r => r.level === 2); i++) {
      kitSteps(run, 1, () => aimAt(run.w, 480, 120, true));
    }
    expect(st(run.w).rocks.filter(r => r.level === 1).length).toBe(2);
    expect(st(run.w).salvage.length).toBe(1);
    st(run.w).rocks.length = 0;
    st(run.w).salvage.length = 0;
    for (let i = 0; i < 4; i++) addSalvage(st(run.w), 700 + i * 4, 470, 0, 0);
    p.x = 700; p.y = 470; pilot(run.w).vx = 0;
    kitSteps(run, 2, idle);
    expect(pilot(run.w).cargo).toBe(3);
    // The HUD shows its prompt in capitals.
    expect(upper(said(DRIFT_ROOM.hud?.(kitSim(run), p).prompt))).toBe('CARGO FULL · DELIVER TO THE RECEIVER');
    p.x = 480; p.y = 280; pilot(run.w).vx = 0; pilot(run.w).vy = 0;
    kitSteps(run, 2, idle);
    expect(pilot(run.w).cargo).toBe(0);
    expect(st(run.w).stats.delivered).toBe(3);
    expect(said(DRIFT_ROOM.hud?.(kitSim(run), p).objective)).toBe('SALVAGE 3/12 / CARRY 0/3');
  });

  it('BRAKE stops dead, pulls salvage in, counts and recharges', () => {
    const run = started(), p = me(run.w);
    p.x = 300; p.y = 300;
    pilot(run.w).vx = 200;
    addSalvage(st(run.w), 420, 300, 0, 0);
    kitSteps(run, 1, () => ({...NEUTRAL_INPUT, room: 1}));
    expect(Math.abs(pilot(run.w).vx)).toBeLessThan(10);
    expect(st(run.w).salvage[0]?.vx).toBeLessThan(-200);
    expect(st(run.w).stats.brakes).toBe(1);
    expect(pilot(run.w).cd).toBeCloseTo(3.5, 1);
    kitSteps(run, 1, () => ({...NEUTRAL_INPUT, room: 1}));
    expect(st(run.w).stats.brakes).toBe(1);
  });

  it('a wreck you pushed rams an enemy and counts a wreckage knockout', () => {
    const run = started(), p = me(run.w);
    const e = foe(run, 'xDrone', 600, 300);
    e.hp = 5;
    addRock(st(run.w), 520, 300, 200, 0, 2, p.pid);
    kitSteps(run, 30, idle);
    expect(e.dead).toBe(true);
    expect(st(run.w).stats.rockKills).toBe(1);
  });

  it('when few wrecks are left, a new one drifts in (the field never runs dry)', () => {
    const run = started();
    kitSteps(run, 60 * 11, idle);
    expect(st(run.w).rocks.length).toBe(0);
    kitSteps(run, 60 * 2, idle);
    expect(st(run.w).rocks.length).toBe(1);
    expect(run.events.some(e => e.k === 'fx' && e.fx === 'float' && e.text.id === 'room.drift.wreck')).toBe(true);
  });

  it('a hit spills a contestant\'s cargo as salvage, which they cannot grab back while shaken', () => {
    const run = started(), p = me(run.w);
    p.invuln = 0; p.shield = 0; p.invulnerabilityT = 0;
    pilot(run.w).cargo = 3;
    p.x = 700; p.y = 470;
    const e = foe(run, 'xDrone', 700, 470);
    kitSteps(run, 2, idle);
    expect(p.hp).toBe(4);
    expect(pilot(run.w).cargo).toBe(0);
    expect(st(run.w).salvage.length).toBe(3);
    e.dead = true;
  });
});

describe('the Collector', () => {
  function summoned(): {run: KitRun; boss: Enemy} {
    const run = started();
    dev(run, 'drift.salvage'); dev(run, 'drift.salvage'); dev(run, 'drift.salvage');
    kitSteps(run, 2, idle);
    const boss = run.w.enemies.find(e => e.type === 'xCollector');
    if (!boss) throw new Error('no Collector');
    kitSteps(run, 70, idle);
    return {run, boss};
  }

  it('wakes at twelve deliveries behind three orbiting shields that armour it until they break', () => {
    const {run, boss} = summoned(), s = kitSim(run);
    expect(st(run.w).shields.length).toBe(3);
    expect(DRIFT_ROOM.damageEnemy?.(s, boss, 10, 'normal', 0)).toBeCloseTo(0.35, 6);
    expect(said(DRIFT_ROOM.hud?.(s, me(run.w)).bossHint)).toBe('BREAK THE THREE ORBITING SHIELDS');
    const shield = st(run.w).shields[0];
    if (!shield) throw new Error('no shield');
    DRIFT_DEF.hitProp?.(s, shield, 12, 0, 1, 0);
    expect(shield.dead).toBe(true);
    dev(run, 'drift.shields');
    kitSteps(run, 1, idle);
    expect(st(run.w).shields.length).toBe(0);
    expect(DRIFT_ROOM.damageEnemy?.(s, boss, 10, 'normal', 0)).toBe(10);
  });

  it('pulls only once its last phase is under way (legacy N17), and adds a ring to its volleys', () => {
    const {run, boss} = summoned(), p = me(run.w);
    dev(run, 'drift.shields');
    dev(run, 'drift.phase'); dev(run, 'drift.phase');
    expect(kitEnemy(boss).phase).toBe(3);
    p.x = 480; p.y = 470;
    kitSteps(run, 1, idle);
    expect(Math.abs(pilot(run.w).vy)).toBeLessThan(0.01);
    kitEnemy(boss).pause = 0;
    kitSteps(run, 1, idle);
    expect(pilot(run.w).vy).toBeLessThan(0);
    const shots = run.w.shots.length;
    DRIFT_DEF.attack?.(kitSim(run), boss, p);
    expect(run.w.shots.length - shots).toBe(12);
  });

  it('a scripted win: break the shields and three phases, clear the room and earn THE OBSERVATORY', () => {
    const {run, boss} = summoned();
    dev(run, 'drift.shields');
    Object.assign(st(run.w).stats, {delivered: 20, rockKills: 4, brakes: 2});
    addSalvage(st(run.w), 700, 400, 0, 0);
    const phases: number[] = [];
    for (let i = 0; i < 80 && !boss.dead; i++) {
      kitEnemy(boss).pause = 0;
      damageEnemy(kitSim(run), boss, 25, {owner: 0});
      if (!boss.dead) phases.push(kitEnemy(boss).phase);
      kitSteps(run, 1, idle);
    }
    expect(new Set(phases)).toEqual(new Set([1, 2, 3]));
    const s = kitSim(run);
    expect(roomRecord(s).cleared).toBe(true);
    expect(run.w.phase).toBe('intermission');
    expect(run.w.bullets.length + run.w.shots.length).toBe(0);
    expect(st(run.w).salvage.length).toBe(0); // nothing left that looks collectable but no longer counts
    expect(DRIFT_ROOM.secretMet?.(s)).toBe(true);
    expect(said(DRIFT_ROOM.secretProgress?.(s))).toBe('SALVAGE 20/20');
    expect(DRIFT_ROOM.tuning.some(d => d.key === 'room.observatory.bonus')).toBe(true); // its prize room's timer
  });

  it('is deterministic', () => {
    const a = kitPracticeRun(DRIFT_ROOM, 8), b = kitPracticeRun(DRIFT_ROOM, 8);
    kitSteps(a, 1500, i => kitBot(a.w, i, 45));
    kitSteps(b, 1500, i => kitBot(b.w, i, 45));
    expect(hashValue(a.w)).toBe(hashValue(b.w));
  });
});
