import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../../core/core-api.ts';
import {lineText} from '../../../lang/lang-api.ts';
import {PIXEL_FONT} from '../../../content/content-api.ts';
import {ROOMS_PENDING_LINES} from '../../rooms-pending.lines.data.ts';
import {hashValue, NEUTRAL_INPUT, quantizeAim, type InputFrame} from '../../../core/core-api.ts';
import {roomRecord, type Enemy, type World} from '../../../sim/sim-api.ts';
import {
  kitBot, kitEnemy, kitPlayer, kitPracticeRun, kitSim, kitSteps, spawnAt, type CapturePlayer, type KitRun,
} from '../../kit/kit-api.ts';
import {HAUNTED_DEF, HAUNTED_ROOM} from '../haunted-room.ts';
import {LOSTFOUND_ENTRY} from '../haunted.data.ts';
import type {HauntedState} from './haunted-hotel.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const st = (w: World) => w.room as HauntedState;
const idle = () => NEUTRAL_INPUT;

function started(seed = 5): KitRun {
  const run = kitPracticeRun(HAUNTED_ROOM, seed);
  for (let i = 0; i < 1200 && (run.w.broadcast.briefing || st(run.w).ready > 0); i++) kitSteps(run, 1, idle);
  (run.w.players[0] as {invuln: number}).invuln = 9999;
  return run;
}

// A spirit in place, arrived and weakened.
function weakSpirit(run: KitRun, x: number, y: number, type = 'xWisp'): Enemy {
  const e = spawnAt(kitSim(run), type, x, y);
  if (!e) throw new Error('no spawn');
  e.spawn = 0;
  e.hp = 1;
  kitEnemy(e).weak = 7;
  return e;
}

// Aim at (x, y) from the player; `room` presses the action.
const aimAt = (w: World, x: number, y: number, room = 0): InputFrame => {
  const p = w.players[0] as {x: number; y: number};
  return {...NEUTRAL_INPUT, aim: quantizeAim(Math.atan2(y - p.y, x - p.x)), room};
};

// Tether the spirit, then walk so it is held over the trap at (tx, ty) (the player stands 68 below it, aiming up).
function capture(run: KitRun, e: Enemy, tx: number, ty: number): void {
  const p = run.w.players[0] as {x: number; y: number};
  p.x = e.x; p.y = e.y + 60;
  kitSteps(run, 1, () => aimAt(run.w, e.x, e.y, 1));
  p.x = tx; p.y = ty + 68;
  kitSteps(run, 60, () => aimAt(run.w, tx, ty));
}

describe('Haunted Hotel', () => {
  it('plays: spirits arrive in threes, gunfire weakens them but never kills them', () => {
    const run = kitPracticeRun(HAUNTED_ROOM, 5);
    let most = 0, weak = 0;
    kitSteps(run, 3000, i => {
      most = Math.max(most, run.w.enemies.length);
      weak = Math.max(weak, run.w.enemies.filter(e => kitEnemy(e).weak > 0).length);
      return kitBot(run.w, i);
    });
    expect(most).toBeGreaterThanOrEqual(3);
    expect(most).toBeLessThanOrEqual(12);
    expect(weak).toBeGreaterThan(0);
    expect(run.w.team.kills).toBe(0);
  });

  it('tethers a weak spirit, swings it into others and captures it on a trap', () => {
    const run = started();
    const e = weakSpirit(run, 300, 300), other = weakSpirit(run, 240, 240, 'xBellhop');
    kitEnemy(other).weak = 0;
    other.hp = 10;
    capture(run, e, 180, 180);
    expect(e.dead).toBe(true);
    expect(st(run.w).stats.captures).toBe(1);
    expect(st(run.w).stats.trapMask).toBe(1);
    expect(st(run.w).stats.swingBest).toBeGreaterThanOrEqual(1);
    expect(st(run.w).traps[0]?.t).toBeGreaterThan(0);
    expect(kitPlayer<CapturePlayer>(kitSim(run), HAUNTED_DEF, run.w.players[0] as never).tether).toBe(-1);
  });

  it('a swing through a spirit still arriving (immune) does not count toward the best swing', () => {
    const run = started();
    const e = weakSpirit(run, 300, 300), other = weakSpirit(run, 240, 240, 'xBellhop');
    kitEnemy(other).weak = 0;
    other.hp = 10;
    other.spawn = 5;
    capture(run, e, 180, 180);
    expect(st(run.w).stats.captures).toBe(1);
    expect(other.hp).toBe(10);
    expect(st(run.w).stats.swingBest).toBe(0);
  });

  it('T releases a held spirit (with the click) and the tether breaks when dragged too far', () => {
    const run = started();
    const e = weakSpirit(run, 480, 300), p = run.w.players[0] as {x: number; y: number};
    p.x = 480; p.y = 360;
    kitSteps(run, 1, () => aimAt(run.w, 480, 300, 1));
    expect(kitEnemy(e).held).toBe(0);
    kitSteps(run, 20, () => aimAt(run.w, 480, 300));
    const clicks = run.events.filter(ev => ev.k === 'sound' && ev.id === 'click').length;
    kitSteps(run, 1, () => aimAt(run.w, 480, 300, 1));
    expect(kitEnemy(e).held).toBe(-1);
    expect(run.events.filter(ev => ev.k === 'sound' && ev.id === 'click').length).toBe(clicks + 1);
  });

  it('nine captures wake the Night Porter; weakened in phase 3 and trapped, he clears the room', () => {
    const run = started();
    st(run.w).stats.captures = 9;
    kitSteps(run, 2, idle);
    expect(st(run.w).stage).toBe('boss');
    const boss = run.w.enemies.find(en => en.type === 'xPorter') as Enemy;
    kitSteps(run, 80, idle);
    const s = kitSim(run);
    for (let i = 0; i < 3 && kitEnemy(boss).phase < 3; i++) {
      HAUNTED_ROOM.devActions.find(a => a.id === 'haunted.phase')?.run(s);
      kitEnemy(boss).pause = 0;
    }
    expect(kitEnemy(boss).phase).toBe(3);
    boss.hp = 40;
    HAUNTED_ROOM.damageEnemy?.(s, boss, 20, 'normal', 0);
    expect(kitEnemy(boss).weak).toBeGreaterThan(0);
    for (const en of run.w.enemies) if (en !== boss) en.dead = true;
    boss.x = 480; boss.y = 330;
    capture(run, boss, 480, 420);
    const rec = roomRecord(kitSim(run));
    expect(rec.cleared).toBe(true);
    expect(rec.extra.bossDead).toBe(1);
    expect(rec.extra.captures).toBe(10);
    expect(run.w.phase).toBe('intermission');
  });

  it('judges its secret from captures, traps and the best swing', () => {
    const run = started(), s = kitSim(run);
    Object.assign(st(run.w).stats, {captures: 10, trapMask: 7, swingBest: 4});
    HAUNTED_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(s);
    expect(HAUNTED_ROOM.secretMet?.(s)).toBe(true);
    expect(said(HAUNTED_ROOM.secretProgress?.(s))).toBe('SWING 4/4');
    expect(HAUNTED_ROOM.tuning.some(d => d.key === 'room.lostfound.bonus')).toBe(true); // its prize room's timer
  });

  it("the secret exit's label (the secret room's short name) is all pixel-font characters", () => {
    const lines: Readonly<Record<string, string | object>> = ROOMS_PENDING_LINES.lines;
    const short = String(lines[`room.${LOSTFOUND_ENTRY.id}.short`]);
    for (const ch of short.replace(/ /g, '')) expect(PIXEL_FONT[ch], ch).toBeDefined();
  });

  it('is deterministic', () => {
    const a = kitPracticeRun(HAUNTED_ROOM, 2), b = kitPracticeRun(HAUNTED_ROOM, 2);
    kitSteps(a, 1500, i => kitBot(a.w, i, 30));
    kitSteps(b, 1500, i => kitBot(b.w, i, 30));
    expect(hashValue(a.w)).toBe(hashValue(b.w));
  });
});
