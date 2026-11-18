import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../../core/core-api.ts';
import {lineText} from '../../../lang/lang-api.ts';
import {hashValue, NEUTRAL_INPUT, quantizeAim, type InputFrame} from '../../../core/core-api.ts';
import {
  damageEnemy, hitPlayer, roomRecord, spawnPickup, weaponLabel, type Enemy, type Player, type World,
} from '../../../sim/sim-api.ts';
import {kitBot, kitEnemy, kitPracticeRun, kitSim, kitSteps, spawnAt, type KitRun} from '../../kit/kit-api.ts';
import {PAINT_DEF, PAINT_ROOM} from '../paint-room.ts';
import {PAINT_KEYS} from '../town/paint-tuning.ts';
import {
  newPaintState, paintDisk, tealShare, TEAM, teamAt, type InkPlayer, type PaintState,
} from '../town/paint-state.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const st = (w: World) => w.room as PaintState;
const me = (w: World) => w.players[0] as Player;
const ink = (w: World) => me(w).room as InkPlayer;
const idle = () => NEUTRAL_INPUT;

// A quiet room after the rule card and countdown: no arrivals, the player protected.
function started(seed = 3): KitRun {
  const run = kitPracticeRun(PAINT_ROOM, seed);
  PAINT_ROOM.devActions.find(a => a.id === 'endArrivals')?.run(kitSim(run));
  for (let i = 0; i < 1200 && (run.w.broadcast.briefing || st(run.w).ready > 0); i++) kitSteps(run, 1, idle);
  me(run.w).invuln = 9999;
  run.w.pickups.length = 0;
  return run;
}

const aimAt = (w: World, x: number, y: number, fire = false, room = 0): InputFrame =>
  ({...NEUTRAL_INPUT, fire, room, aim: quantizeAim(Math.atan2(y - me(w).y, x - me(w).x))});

// An arrived enemy at (x, y).
function foe(run: KitRun, type: string, x: number, y: number): Enemy {
  const e = spawnAt(kitSim(run), type, x, y);
  if (!e) throw new Error('no spawn');
  e.spawn = 0;
  return e;
}

describe('Paint the Town', () => {
  it('enters on a pool of teal ink with the Splattershot, and the Slosher, Roller and Charger on the floor', () => {
    const run = kitPracticeRun(PAINT_ROOM);
    expect(st(run.w).paint.length).toBe(420);
    expect(teamAt(st(run.w), me(run.w).x, me(run.w).y)).toBe(TEAM.teal);
    expect(run.w.pickups.map(p => p.type).sort()).toEqual(['laser', 'rocket', 'spread']);
    expect(said(weaponLabel(kitSim(run), me(run.w)))).toBe('SPLATTERSHOT');
  });

  it('plays: the pink team arrives and inks the floor pink while the bot inks it teal', () => {
    const run = kitPracticeRun(PAINT_ROOM, 4);
    let most = 0;
    kitSteps(run, 3000, i => { most = Math.max(most, run.w.enemies.length); return kitBot(run.w, i, 97); });
    expect(most).toBeGreaterThan(3);
    expect(run.w.team.kills).toBeGreaterThan(0);
    expect(st(run.w).paint.filter(v => v === TEAM.pink).length).toBeGreaterThan(20);
    expect(tealShare(st(run.w))).toBeGreaterThan(0.05);
  });

  it('Splattershot shots ink their path teal', () => {
    const run = started(), p = me(run.w);
    p.x = 150; p.y = 470;
    kitSteps(run, 30, () => aimAt(run.w, 150, 100, true));
    expect(teamAt(st(run.w), 150, 300)).toBe(TEAM.teal);
    expect(run.w.team.shots).toBeGreaterThanOrEqual(3);
  });

  it('the Splat Charger charges while held, fires a piercing line on release, and keeps an early release', () => {
    const run = started(), p = me(run.w);
    p.weapon = 'laser'; p.weaponT = 30; p.weaponMax = 30;
    p.x = 100; p.y = 470;
    const a = foe(run, 'xDauber', 250, 470), b = foe(run, 'xDauber', 330, 470);
    kitSteps(run, 50, () => aimAt(run.w, 900, 470, true));
    expect(ink(run.w).charge).toBeCloseTo(0.72, 6);
    expect(said(weaponLabel(kitSim(run), p))).toMatch(/^SPLAT CHARGER \d+s \/ 100%$/);
    p.fireT = 0.1; // still reloading: the release waits instead of losing the charge (legacy N15)
    kitSteps(run, 1, () => aimAt(run.w, 900, 470));
    expect(ink(run.w).release).toBe(true);
    kitSteps(run, 8, () => aimAt(run.w, 900, 470));
    expect(a.dead && b.dead).toBe(true);
    expect(teamAt(st(run.w), 500, 470)).toBe(TEAM.teal);
    expect(run.events.some(e => e.k === 'fx' && e.fx === 'room' && e.name === 'charger')).toBe(true);
  });

  it('under touch auto-fire the Splat Charger fires by itself at full charge', () => {
    const run = started(), p = me(run.w);
    p.weapon = 'laser'; p.weaponT = 30; p.weaponMax = 30;
    p.x = 200; p.y = 470;
    const e = foe(run, 'xRoller', 330, 470);
    kitSteps(run, 30, () => ({...NEUTRAL_INPUT, auto: true}));
    expect(e.hp).toBe(e.maxHp);
    kitSteps(run, 20, () => ({...NEUTRAL_INPUT, auto: true}));
    expect(e.hp).toBeLessThan(e.maxHp);
  });

  it('the Splat Roller swings a cone that hits and inks, and inks a lane while held', () => {
    const run = started(), p = me(run.w);
    p.weapon = 'rocket'; p.weaponT = 30; p.weaponMax = 30;
    p.x = 480; p.y = 200;
    const e = foe(run, 'xRoller', 570, 200);
    kitSteps(run, 1, () => aimAt(run.w, 570, 200, true));
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(teamAt(st(run.w), 505, 200)).toBe(TEAM.teal);
    expect(teamAt(st(run.w), 480, 150)).toBe(TEAM.teal);
  });

  it('a raised Splat Brella blocks pink shots from the front; without it they hit', () => {
    const run = started(), p = me(run.w), s = kitSim(run);
    p.weapon = 'flame'; p.weaponT = 30; p.weaponMax = 30;
    p.x = 480; p.y = 450;
    const e = foe(run, 'xDauber', 480, 390);
    e.heading = Math.PI / 2;
    p.invuln = 0; p.shield = 0; p.invulnerabilityT = 0;
    const lives = p.hp;
    kitSteps(run, 1, () => aimAt(run.w, 480, 390, true));
    expect(ink(run.w).guard).toBeGreaterThan(0.3);
    PAINT_DEF.attack?.(s, e, p);
    kitSteps(run, 15, () => aimAt(run.w, 480, 390));
    expect(p.hp).toBe(lives);
    expect(run.events.some(v => v.k === 'fx' && v.fx === 'room' && v.color === '#b3fff0')).toBe(true);
    ink(run.w).guard = 0;
    PAINT_DEF.attack?.(s, e, p);
    kitSteps(run, 15, () => aimAt(run.w, 480, 390));
    expect(p.hp).toBe(lives - 1);
  });

  it('Squid Roll needs teal ink, dashes about 180 units, inks its path and ends at the clear (legacy V2)', () => {
    const run = started(), p = me(run.w);
    p.x = 700; p.y = 470;
    kitSteps(run, 1, () => aimAt(run.w, 100, 470, false, 1));
    expect(ink(run.w).dash).toBe(0);
    expect(run.events.some(e => e.k === 'notice' && e.text.id === 'room.paint.no_ink')).toBe(true);
    paintDisk(st(run.w), 700, 470, 40, TEAM.teal);
    ink(run.w).cd = 0;
    kitSteps(run, 1, () => aimAt(run.w, 100, 470, false, 1));
    expect(ink(run.w).dash).toBeGreaterThan(0);
    kitSteps(run, 25, idle);
    expect(700 - p.x).toBeGreaterThan(170);
    expect(teamAt(st(run.w), 580, 470)).toBe(TEAM.teal);
    paintDisk(st(run.w), p.x, p.y, 40, TEAM.teal);
    ink(run.w).cd = 0;
    kitSteps(run, 1, () => aimAt(run.w, 900, 470, false, 1));
    PAINT_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(kitSim(run));
    expect(ink(run.w).dash).toBe(0);
  });

  it('you move faster on your own ink; pink enemies only speed up on pink they laid before (legacy N4)', () => {
    const run = started(), s = kitSim(run), p = me(run.w);
    p.x = 200; p.y = 470;
    paintDisk(st(run.w), 200, 470, 10, TEAM.bare);
    expect(PAINT_ROOM.playerSpeed?.(s, p)).toBe(1);
    paintDisk(st(run.w), 200, 470, 10, TEAM.teal);
    expect(PAINT_ROOM.playerSpeed?.(s, p)).toBeCloseTo(1.35, 6);
    const e = foe(run, 'xDauber', 700, 200), x0 = e.x;
    PAINT_ROOM.enemyUpdate?.(s, e);
    const bare = Math.abs(e.x - x0) + Math.abs(e.y - 200);
    const x1 = e.x, y1 = e.y;
    PAINT_ROOM.enemyUpdate?.(s, e);
    const pink = Math.abs(e.x - x1) + Math.abs(e.y - y1);
    expect(pink / bare).toBeCloseTo(1.35, 1);
  });

  it('a contestant who is hit gets a fresh pool of teal ink underfoot', () => {
    const run = started(), p = me(run.w);
    p.invuln = 0; p.shield = 0; p.invulnerabilityT = 0;
    st(run.w).paint.fill(TEAM.pink);
    hitPlayer(kitSim(run), p);
    expect(p.hp).toBe(4);
    expect(teamAt(st(run.w), p.x, p.y)).toBe(TEAM.teal);
  });

  it('a press fills while it is teal and held, drains otherwise, and three summon the Director', () => {
    const run = started(), p = me(run.w), press = st(run.w).presses[0];
    if (!press) throw new Error('no press');
    p.x = press.x; p.y = press.y + 20;
    kitSteps(run, 60, idle);
    expect(press.progress).toBe(0);
    paintDisk(st(run.w), press.x, press.y, 30, TEAM.teal);
    kitSteps(run, 120, idle);
    expect(press.progress).toBeCloseTo(0.5, 1);
    p.x = 480; p.y = 470;
    kitSteps(run, 60, idle);
    expect(press.progress).toBeLessThan(0.5);
    p.x = press.x; p.y = press.y + 20;
    kitSteps(run, 160, idle);
    expect(press.done).toBe(true);
    PAINT_ROOM.devActions.find(a => a.id === 'paint.presses')?.run(kitSim(run));
    kitSteps(run, 2, idle);
    expect(run.w.enemies.some(e => e.type === 'xDirector')).toBe(true);
  });

  it('all five murals can be revealed (legacy B1) and stay revealed', () => {
    const run = started();
    PAINT_ROOM.devActions.find(a => a.id === 'paint.ink')?.run(kitSim(run));
    kitSteps(run, 1, idle);
    expect(st(run.w).murals.every(m => m.done)).toBe(true);
    expect(st(run.w).stats.murals).toBe(5);
    st(run.w).paint.fill(TEAM.pink);
    kitSteps(run, 1, idle);
    expect(st(run.w).stats.murals).toBe(5);
    expect(st(run.w).stats.paintBest).toBe(1);
  });

  it('the bottom-row mural reveals from its cell and the neighbours on the grid (legacy B1)', () => {
    const run = started(), m = st(run.w).murals[4];
    if (!m) throw new Error('no mural');
    const cols = 28, c = m.cell % cols, r = Math.floor(m.cell / cols);
    expect(r).toBe(14);
    for (const [x, y] of [[c, r], [c - 1, r], [c + 1, r], [c, r - 1]] as const) {
      st(run.w).paint[y * cols + x] = TEAM.teal;
    }
    kitSteps(run, 1, idle);
    expect(m.done).toBe(true);
    expect(st(run.w).murals.filter(q => q.done).length).toBe(1);
  });

  it('nothing lands inside an ink crate, where it could never be collected (legacy V1)', () => {
    const run = started(), s = kitSim(run);
    spawnPickup(s, 'gold', 320, 270, 14);
    const item = run.w.pickups.find(p => p.type === 'gold');
    if (!item) throw new Error('no pickup');
    expect(Math.abs(item.x - 320) >= 22.5 + 12 || Math.abs(item.y - 270) >= 40 + 12).toBe(true);
  });

  it('when a picked-up ink gun runs out, the pop-up names the Splattershot, not the blaster', () => {
    const run = started(), p = me(run.w);
    spawnPickup(kitSim(run), 'spread', p.x, p.y, 14);
    kitSteps(run, 2, idle);
    expect(p.weapon).toBe('spread');
    p.weaponT = 0.05;
    const before = run.events.length;
    kitSteps(run, 10, idle);
    const pops = run.events.slice(before).flatMap(e => (e.k === 'fx' && e.fx === 'float' ? [said(e.text)] : []));
    expect(p.weapon).toBe('blaster');
    expect(pops).toContain('SPLATTERSHOT');
    expect(pops).not.toContain('BLASTER');
  });

  it('supplies take turns through all six ink weapons (legacy N1)', () => {
    const run = started(), s = kitSim(run), types: string[] = [];
    for (let n = 0; n < 12; n++) types.push(PAINT_DEF.supply?.(s, n) ?? '');
    expect(new Set(types)).toEqual(new Set(['rocket', 'spread', 'laser', 'rapid', 'minigun', 'flame']));
  });
});

describe('the Colour Director', () => {
  function summoned(): {run: KitRun; boss: Enemy} {
    const run = started();
    PAINT_ROOM.devActions.find(a => a.id === 'paint.presses')?.run(kitSim(run));
    kitSteps(run, 2, idle);
    const boss = run.w.enemies.find(e => e.type === 'xDirector');
    if (!boss) throw new Error('no Director');
    kitSteps(run, 70, idle);
    return {run, boss};
  }

  it('is armoured off teal ink and exposed on it; its attacks stomp its floor pink', () => {
    const {run, boss} = summoned(), s = kitSim(run);
    paintDisk(st(run.w), boss.x, boss.y, 40, TEAM.pink);
    expect(PAINT_ROOM.damageEnemy?.(s, boss, 10, 'normal', 0)).toBeCloseTo(10 * PAINT_KEYS.armor.def, 6);
    paintDisk(st(run.w), boss.x, boss.y, 40, TEAM.teal);
    expect(PAINT_ROOM.damageEnemy?.(s, boss, 10, 'normal', 0)).toBe(10);
    expect(said(PAINT_ROOM.hud?.(s, me(run.w)).bossHint)).toBe('DIRECTOR EXPOSED / KEEP FIRING');
    PAINT_ROOM.enemyUpdate?.(s, boss);
    boss.heading = 0;
    kitEnemy(boss).windup = 0.001;
    boss.shootT = 99;
    PAINT_ROOM.enemyUpdate?.(s, boss);
    expect(teamAt(st(run.w), boss.x, boss.y)).toBe(TEAM.pink);
  });

  it('shots never ink the floor under it, so shooting alone keeps it armoured; a roll beneath it exposes it (N3)',
    () => {
      const {run, boss} = summoned(), p = me(run.w), armor = PAINT_KEYS.armor.def;
      boss.speed = 0; boss.shootT = 99;
      paintDisk(st(run.w), boss.x, boss.y, 60, TEAM.pink);
      p.x = boss.x; p.y = boss.y + 160;
      paintDisk(st(run.w), p.x, p.y, 40, TEAM.teal);
      const hp0 = boss.hp;
      kitSteps(run, 60, () => aimAt(run.w, boss.x, boss.y, true));
      const hits = Math.round((hp0 - boss.hp) / (1.4 * armor));
      expect(hits).toBeGreaterThan(3);
      expect(hp0 - boss.hp).toBeCloseTo(hits * 1.4 * armor, 6); // every hit armoured
      expect(teamAt(st(run.w), boss.x, boss.y)).toBe(TEAM.pink);
      ink(run.w).cd = 0;
      kitSteps(run, 1, () => aimAt(run.w, boss.x, boss.y, false, 1)); // Squid Roll straight through it
      kitSteps(run, 30, () => aimAt(run.w, boss.x, boss.y));
      expect(teamAt(st(run.w), boss.x, boss.y)).toBe(TEAM.teal);
      p.x = boss.x; p.y = boss.y + 160;
      const hp1 = boss.hp;
      for (let i = 0; i < 40 && boss.hp === hp1; i++) kitSteps(run, 1, () => aimAt(run.w, boss.x, boss.y, true));
      expect(hp1 - boss.hp).toBeCloseTo(1.4, 6);
    });

  it('a scripted win: ink under it, break three phases, clear the room and earn THE BACKLOT', () => {
    const {run, boss} = summoned();
    PAINT_ROOM.devActions.find(a => a.id === 'paint.ink')?.run(kitSim(run));
    kitSteps(run, 1, idle);
    const phases: number[] = [];
    for (let i = 0; i < 80 && !boss.dead; i++) {
      paintDisk(st(run.w), boss.x, boss.y, 40, TEAM.teal);
      kitEnemy(boss).pause = 0;
      damageEnemy(kitSim(run), boss, 25, {owner: 0});
      if (!boss.dead) phases.push(kitEnemy(boss).phase);
      kitSteps(run, 1, idle);
    }
    expect(new Set(phases)).toEqual(new Set([1, 2, 3]));
    const s = kitSim(run);
    expect(roomRecord(s).cleared).toBe(true);
    expect(run.w.phase).toBe('intermission');
    expect(run.w.bullets.length).toBe(0);
    expect(PAINT_ROOM.secretMet?.(s)).toBe(true);
    expect(said(PAINT_ROOM.secretProgress?.(s))).toMatch(/^PAINT (9\d|100)\/90%$/);
    expect(PAINT_ROOM.tuning.some(d => d.key === 'room.backlot.bonus')).toBe(true); // its prize room's timer
    const left = [...st(run.w).paint];
    kitSteps(run, 60, i => kitBot(run.w, i));
    expect(st(run.w).paint).toEqual(left); // nothing inks the town once it is clear
    const back = newPaintState(s, {...st(run.w)}, true);
    expect(back.paint).toEqual(left);
    expect(back.presses.every(p => p.done) && back.murals.every(m => m.done)).toBe(true);
  });

  it('is deterministic', () => {
    const a = kitPracticeRun(PAINT_ROOM, 8), b = kitPracticeRun(PAINT_ROOM, 8);
    kitSteps(a, 1500, i => kitBot(a.w, i, 45));
    kitSteps(b, 1500, i => kitBot(b.w, i, 45));
    expect(hashValue(a.w)).toBe(hashValue(b.w));
  });
});
