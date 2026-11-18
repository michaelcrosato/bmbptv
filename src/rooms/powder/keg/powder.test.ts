import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../../core/core-api.ts';
import {lineText} from '../../../lang/lang-api.ts';
import {hashValue, NEUTRAL_INPUT} from '../../../core/core-api.ts';
import {addBullet, DOOR_SPOTS, roomRecord, type World} from '../../../sim/sim-api.ts';
import {
  cellAt, kitBot, kitEnemy, kitPracticeRun, kitSim, kitSteps, spawnAt, spotClear, type KitRun,
} from '../../kit/kit-api.ts';
import {POWDER_DEF, POWDER_ROOM} from '../powder-room.ts';
import {POWDER_EXITS} from '../powder.data.ts';
import {freshGrid, newPowderState, plantBomb, POWDER_GRID, saveGrid, type PowderState} from './powder-state.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const st = (w: World) => w.room as PowderState;
const idle = () => NEUTRAL_INPUT;
const cell = (c: number, r: number) => r * POWDER_GRID.cols + c;

// Past the rule card and the get-ready countdown, with the contestant made untouchable for scripted tests.
function started(seed = 7): KitRun {
  const run = kitPracticeRun(POWDER_ROOM, seed);
  for (let i = 0; i < 1200 && (run.w.broadcast.briefing || st(run.w).ready > 0); i++) kitSteps(run, 1, idle);
  (run.w.players[0] as {invuln: number}).invuln = 9999;
  return run;
}

function openMagazines(run: KitRun): void {
  for (const [c, r] of [[3, 2], [13, 2], [7, 4]] as const) plantBomb(st(run.w), cell(c, r), 0.01, 0);
  kitSteps(run, 5, idle);
}

describe('Powder Keg', () => {
  it('enters in combat with the grid, barrels and the room gun', () => {
    const run = kitPracticeRun(POWDER_ROOM);
    expect(run.w.phase).toBe('combat');
    expect(st(run.w).grid.length).toBe(153);
    expect(st(run.w).bombs.filter(b => b.barrel).length).toBe(7);
    expect(run.w.pickups.some(p => p.type === 'rapid')).toBe(true);
  });

  it('plays: waves arrive on open floor, the bot fights and bombs', () => {
    const run = kitPracticeRun(POWDER_ROOM);
    let most = 0;
    kitSteps(run, 3000, i => { most = Math.max(most, run.w.enemies.length); return kitBot(run.w, i, 50); });
    expect(most).toBeGreaterThan(3);
    expect(run.w.team.kills).toBeGreaterThan(0);
    expect(run.events.some(e => e.k === 'fx' && e.fx === 'explode')).toBe(true);
  });

  it('plants a bomb with T, and blasts break bricks but stop at pillars', () => {
    const run = started(), p = run.w.players[0] as {x: number; y: number};
    p.x = 72 + 1.5 * 48; p.y = 64 + 2.5 * 48; // cell (1, 2): bricks east at (4, 2), pillar south at (1, 3)
    kitSteps(run, 1, () => ({...NEUTRAL_INPUT, room: 1}));
    expect(st(run.w).bombs.some(b => b.owner === 0 && b.cell === cell(1, 2))).toBe(true);
    p.x = 120; p.y = 424;
    kitSteps(run, 150, idle);
    expect(st(run.w).bombs.some(b => b.cell === cell(1, 2))).toBe(false);
    expect(st(run.w).grid[cell(1, 3)]).toBe(1);
  });

  it('opening all three magazines summons the Foreman, who clears his arena', () => {
    const run = started();
    openMagazines(run);
    expect(st(run.w).stats.caches).toBe(3);
    expect(st(run.w).stage).toBe('boss');
    const boss = run.w.enemies.find(e => e.type === 'xForeman');
    expect(boss).toBeTruthy();
    expect(st(run.w).grid[cell(8, 3)]).toBe(0);
  });

  it('only blasts hurt the Foreman much; three phases, then the room clears and saves its stats', () => {
    const run = started();
    openMagazines(run);
    kitSteps(run, 80, idle);
    const boss = run.w.enemies.find(e => e.type === 'xForeman');
    if (!boss) throw new Error('no boss');
    const before = boss.hp;
    addBullet(kitSim(run), {owner: 0, x: boss.x - 60, y: boss.y, vx: 600, vy: 0, angle: 0, type: 'normal',
      weapon: 'blaster', t: 1, r: 4, damage: 10});
    kitSteps(run, 10, idle);
    expect(before - boss.hp).toBeCloseTo(0.25, 5);
    const phases: number[] = [];
    for (let i = 0; i < 400 && !roomRecord(kitSim(run)).cleared; i++) {
      if (!boss.dead && !st(run.w).bombs.some(b => b.owner === 0)) {
        plantBomb(st(run.w), cellAt(POWDER_GRID, boss.x, boss.y), 0.01, 0);
      }
      kitSteps(run, 5, idle);
      if (!boss.dead) phases.push(kitEnemy(boss).phase);
    }
    expect(new Set(phases)).toEqual(new Set([1, 2, 3]));
    const rec = roomRecord(kitSim(run));
    expect(rec.cleared).toBe(true);
    expect(rec.extra.bossDead).toBe(1);
    expect(rec.extra.caches).toBe(3);
    expect(run.w.phase).toBe('intermission');
    expect(run.w.enemies.length).toBe(0);
  });

  it('B3: a bullet that kills the boss clears the other player bullets in flight', () => {
    const run = started();
    openMagazines(run);
    kitSteps(run, 80, idle);
    const boss = run.w.enemies.find(e => e.type === 'xForeman');
    if (!boss) throw new Error('no boss');
    kitEnemy(boss).phase = 3;
    boss.hp = 0.001;
    const s = kitSim(run);
    for (let i = 0; i < 6; i++) {
      addBullet(s, {owner: 0, x: boss.x - 50 - i * 30, y: boss.y, vx: 700, vy: 0, angle: 0, type: 'normal',
        weapon: 'blaster', t: 2, r: 4, damage: 1});
    }
    kitSteps(run, 1, idle);
    expect(boss.dead).toBe(true);
    expect(run.w.bullets.length).toBe(0);
    kitSteps(run, 30, idle);
    expect(run.w.bullets.length).toBe(0);
  });

  it('keeps the arena for a return visit and judges its secret', () => {
    const run = started();
    const s = kitSim(run);
    st(run.w).grid[cell(4, 1)] = 0;
    st(run.w).stats.chain = 8;
    st(run.w).stats.caches = 3;
    saveGrid(s, st(run.w));
    const back = newPowderState(s, {...st(run.w), stage: 'clear'}, true);
    expect(back.grid[cell(4, 1)]).toBe(0);
    expect(back.grid[cell(1, 1)]).toBe(1);
    POWDER_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(s);
    expect(roomRecord(s).cleared).toBe(true);
    expect(POWDER_ROOM.secretMet?.(s)).toBe(true);
    expect(said(POWDER_ROOM.secretProgress?.(s))).toBe('CHAIN 8/8');
    expect(POWDER_ROOM.tuning.some(d => d.key === 'room.fusebox.bonus')).toBe(true); // its prize room's timer
  });

  it('N9: a chain of enemy bombs hurts enemies but credits no player', () => {
    const run = started(), s = kitSim(run);
    const e = spawnAt(s, 'xFuse', 72 + 3.5 * 48, 64 + 7.5 * 48);
    if (!e) throw new Error('no spawn');
    e.spawn = 0;
    plantBomb(st(run.w), cell(3, 7), 0.01, -1);
    kitSteps(run, 3, idle);
    expect(e.dead).toBe(true);
    expect(run.w.team.kills).toBe(1);
    expect(run.w.players[0]?.stats.kills).toBe(0);
  });

  it('N11: fuses keep burning while nobody is alive', () => {
    const run = started(), p = run.w.players[0] as {deadT: number; hp: number};
    plantBomb(st(run.w), cell(12, 7), 0.5, 0);
    p.deadT = 5;
    kitSteps(run, 40, idle);
    expect(st(run.w).bombs.some(b => b.cell === cell(12, 7))).toBe(false);
  });

  it('N12: once the Foreman falls, no other bomb goes off in that step', () => {
    const run = started();
    openMagazines(run);
    kitSteps(run, 80, idle);
    const boss = run.w.enemies.find(e => e.type === 'xForeman');
    if (!boss) throw new Error('no boss');
    kitEnemy(boss).phase = 3;
    boss.hp = 0.001;
    plantBomb(st(run.w), cellAt(POWDER_GRID, boss.x, boss.y), 0.01, 0);
    plantBomb(st(run.w), cell(16, 8), 0.01, 0);  // far from the first blast's reach
    const before = run.events.length;
    kitSteps(run, 1, idle);
    expect(roomRecord(kitSim(run)).cleared).toBe(true);
    const blasts = run.events.slice(before).filter(e => e.k === 'fx' && e.fx === 'explode');
    expect(blasts.some(e => 'x' in e && e.x === 72 + 16.5 * 48)).toBe(false);
    expect(st(run.w).bombs.length + st(run.w).blasts.length).toBe(0);
  });

  it('V1: the clear prizes never land inside a block', () => {
    for (const [c, r] of [[8, 1], [5, 6], [1, 4], [13, 3]] as const) {
      const run = started(), s = kitSim(run), p = run.w.players[0] as {x: number; y: number};
      st(run.w).grid[cell(c, r)] = 0;
      p.x = 72 + (c + 0.5) * 48; p.y = 64 + (r + 0.5) * 48;
      POWDER_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(s);
      expect(run.w.pickups.length).toBeGreaterThan(3);
      for (const item of run.w.pickups) expect(spotClear(s, POWDER_DEF, item.x, item.y, 12, true)).toBe(true);
    }
  });

  it('exit rings and their labels sit on open floor, never under a pillar or a brick, in line with their doors', () => {
    const grid = freshGrid(), SIDE = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
    POWDER_EXITS.forEach((q, side) => {
      const [dx, dy] = SIDE[side] as readonly [number, number], door = DOOR_SPOTS[side];
      expect(Math.abs(dx ? q.y - (door?.y ?? 0) : q.x - (door?.x ?? 0)), `ring ${side} off its door`)
        .toBeLessThanOrEqual(24);
      for (const [x, y] of [[q.x, q.y], [q.x - dx * 36, q.y - dy * 36 - 4]] as const) {
        const i = cellAt(POWDER_GRID, x, y);
        if (i >= 0) expect(grid[i], `side ${side} at ${x},${y}`).toBe(0);
      }
    });
  });

  it('is deterministic', () => {
    const a = kitPracticeRun(POWDER_ROOM, 3), b = kitPracticeRun(POWDER_ROOM, 3);
    kitSteps(a, 1500, i => kitBot(a.w, i, 40));
    kitSteps(b, 1500, i => kitBot(b.w, i, 40));
    expect(hashValue(a.w)).toBe(hashValue(b.w));
  });
});
