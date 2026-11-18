import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../../core/core-api.ts';
import {lineText} from '../../../lang/lang-api.ts';
import {angleDiff, atan2, hashValue, NEUTRAL_INPUT, type InputFrame} from '../../../core/core-api.ts';
import {buildTuningTable} from '../../../tuning/tuning-api.ts';
import {damageBoss, makeRoomRegistry, makeSim, newRunWorld, placePlayersAtEntry, roomRecord, routeConfig, runPlayer,
  SIM_TUNING, step} from '../../../sim/sim-api.ts';
import type {Boss, Player, RunPlayer, Sim, SimEvent, World} from '../../../sim/sim-api.ts';
import {houseAttacks} from '../house-boss.ts';
import {houseTell} from '../house-attacks.ts';
import {HOUSE_BOX, HOUSE_RAM_SECONDS} from '../house.data.ts';
import {HOUSE_ROOM} from '../house-room.ts';
import {HOUSE_TUNING} from '../house-tuning.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const REG = makeRoomRegistry([HOUSE_ROOM]);

interface Fixture { w: World; sim: (events?: SimEvent[]) => Sim }

// Enter The House the way the circuit does (room state, placement, enter hook) without the rest of the step.
function house(players = 1, tuning: Record<string, unknown> = {}, returning = false): Fixture {
  const list: RunPlayer[] = Array.from({length: players}, (_, i) => runPlayer(`P${i + 1}`));
  const w = newRunWorld({...routeConfig(list), startRoom: 'house'}, 11);
  const table = buildTuningTable([...SIM_TUNING, ...HOUSE_TUNING], tuning);
  const sim = (events?: SimEvent[]) => makeSim(w, table, REG, events);
  w.tick = 1;
  w.circuit.current = 'house';
  const s = sim();
  w.room = HOUSE_ROOM.initRoom(s, returning);
  placePlayersAtEntry(s, 2);
  HOUSE_ROOM.enter?.(s, 2, returning);
  return {w, sim};
}

// Advance the clocks and The House's own phases only.
function run(f: Fixture, seconds: number, events?: SimEvent[]): void {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    const s = f.sim(events);
    f.w.t += s.dt; f.w.phaseT += s.dt;
    HOUSE_ROOM.phaseStep?.(s);
  }
}

function boss(f: Fixture): Boss {
  if (!f.w.boss) throw new Error('no boss');
  return f.w.boss;
}

function devAction(f: Fixture, id: string, arg = ''): void {
  HOUSE_ROOM.devActions.find(a => a.id === id)?.run(f.sim(), arg);
}

function fight(players = 1, tuning: Record<string, unknown> = {}): Fixture {
  const f = house(players, tuning);
  run(f, 3.9);
  return f;
}

describe('The House: entry and intro', () => {
  it('waits at the north door and gives every contestant the same fresh start', () => {
    const f = house(2);
    expect(f.w.phase).toBe('bossIntro');
    expect(boss(f)).toMatchObject({x: 480, y: 71, phase: 1, maxHp: 1700, hp: 1700});
    for (const p of f.w.players) {
      expect(p.weapon).toBe('spread');
      expect(p.shield).toBeGreaterThanOrEqual(5);
      expect(p.invuln).toBe(5);
    }
    expect(f.w.pickups.map(i => i.type).sort()).toEqual(['laser', 'rocket', 'shield']);
    expect(f.w.doors[0].timer).toBe(4);
  });
  it('rolls in over 3 s and starts the fight after 3.8 s', () => {
    const f = house();
    run(f, 3.2);
    expect(boss(f).y).toBeCloseTo(164, 5);
    expect(f.w.phase).toBe('bossIntro');
    run(f, 0.7);
    expect(f.w.phase).toBe('boss');
  });
  it('shows the boss bar, the phase hint and an off-screen marker', () => {
    const f = fight();
    const p = f.w.players[0];
    if (!p) throw new Error('player');
    const hud = HOUSE_ROOM.hud?.(f.sim(), p);
    expect(hud?.boss).toMatchObject({phase: 1, phases: 3, max: 850});
    expect(said(hud?.boss?.name)).toBe('THE HOUSE');
    expect(said(hud?.bossHint)).toBe('DODGE THE TWIN CANNONS');
    expect(said(hud?.objective)).toBe('PHASE 1/3 / HOUSE SECURITY');
    expect(hud?.markers.length).toBe(1);
    damageBoss(f.sim(), 99999, 0);
    expect(said(HOUSE_ROOM.hud?.(f.sim(), p).bossHint)).toBe('PHASE CHANGE / WAIT TO ATTACK');
  });
  it('takes no damage during the intro', () => {
    const f = house();
    damageBoss(f.sim(), 500, 0);
    expect(boss(f).hp).toBe(850);
  });
  it('lets only Deep Pockets bring stored Bingos in, up to its capacity', () => {
    const f = house(2, {'ability.wipeCapacity': 2});
    const [a, b] = f.w.players as [Player, Player];
    a.perks = ['deepPockets']; a.wipes = 5; b.wipes = 2;
    HOUSE_ROOM.enter?.(f.sim(), 2, false);
    expect([a.wipes, b.wipes]).toEqual([2, 0]);
  });
  it('coming back from the lounge brings no second House (the circuit reopens the doors)', () => {
    const f = house(1, {}, true);
    expect(f.w.boss).toBeNull();
    expect(f.w.pickups.length).toBe(0);
  });
});

describe('The House: health and phases', () => {
  it('scales health with the team and rescales when a player leaves', () => {
    const f = fight(3);
    expect(boss(f).maxHp).toBe(2550);
    damageBoss(f.sim(), 550, 0);
    (f.w.players[2] as {connected: boolean}).connected = false;
    run(f, 1 / 60);
    expect(boss(f).maxHp).toBe(1700);
    expect(boss(f).hp / boss(f).maxHp).toBeCloseTo(2000 / 2550, 9);
  });
  it('never lets one hit skip a phase, and pauses between phases', () => {
    const f = fight();
    damageBoss(f.sim(), 99999, 0);
    expect(boss(f)).toMatchObject({phase: 2, transitionT: 1.8});
    expect(boss(f).hp).toBeCloseTo(850 * 2 / 3, 9);
    damageBoss(f.sim(), 99999, 0);
    expect(boss(f).phase).toBe(2);                  // ignored during the phase break
    run(f, 1.9);
    damageBoss(f.sim(), 99999, 0);
    expect(boss(f).phase).toBe(3);
    expect(boss(f).hp).toBeCloseTo(850 / 3, 9);
    run(f, 1.9);
    damageBoss(f.sim(), 99999, 1);
    expect(f.w.phase).toBe('bossDeath');
    expect(boss(f).dead).toBe(true);
  });
  it('holds a phase and prevents defeat with boss.hold', () => {
    const f = fight(1, {'boss.hold': true});
    devAction(f, 'phase', '3');
    damageBoss(f.sim(), 99999, 0);
    expect(boss(f).dead).toBe(false);
    expect(boss(f).hp).toBeCloseTo(0.01, 9);
  });
  it('clears old shots and marks at a phase change and protects living players', () => {
    const f = fight();
    devAction(f, 'phase', '2');
    run(f, 2.2);
    expect(f.w.hazards.length).toBe(3);
    damageBoss(f.sim(), 99999, 0);
    expect(f.w.hazards.length).toBe(0);
    expect(f.w.shots.length).toBe(0);
    expect(f.w.players[0]?.invuln).toBeGreaterThanOrEqual(2.15);
  });
  it('dev actions jump to a phase with its share of health', () => {
    const f = fight(2);
    devAction(f, 'phase', '3');
    expect(boss(f)).toMatchObject({phase: 3, x: 480, y: 178});
    expect(boss(f).hp).toBeCloseTo(1700 / 3, 9);
    expect(said(f.w.broadcast.banner?.text)).toBe('PHASE 3 / CORE MELTDOWN');
  });
});

function defeat(f: Fixture, owner = 0): void {
  devAction(f, 'phase', '3');
  damageBoss(f.sim(), 99999, owner);
}

describe('The House: defeat, jackpot and the fans gift', () => {
  it('records the most Health anyone is missing, and clears every hostile thing', () => {
    const f = fight(2);
    (f.w.players[1] as {hp: number}).hp = 1;
    f.w.shots.push({id: 99, x: 1, y: 1, vx: 0, vy: 0, t: 1, r: 4, type: 'big', source: 'house', dead: false});
    defeat(f);
    expect(f.w.team.hurtAtDefeat).toBe(2);
    expect(f.w.circuit.records.house?.extra.hurtAtDefeat).toBe(2);
    expect(f.w.shots.length + f.w.hazards.length + f.w.enemies.length).toBe(0);
    for (const p of f.w.players) expect(p.invuln).toBeGreaterThanOrEqual(30);
  });
  it('pays $50,000 shared by the team, drops 15 prizes, then hands over to the fans gift', () => {
    const f = fight(2);
    const score = f.w.team.score, before = f.w.pickups.length;
    defeat(f, 1);
    boss(f).y = 135;                                // it fell at the top of its box
    const events: SimEvent[] = [];
    run(f, 3, events);
    expect(f.w.phase).toBe('jackpot');
    const pops = events.flatMap(e => e.k === 'fx' && e.fx === 'float' &&
      e.text.id === 'room.house.prize.float' ? [e.y] : []);
    expect(pops).toEqual([240]);                    // in the blast, below the prize banner's lines
    expect(f.w.team.score - score).toBe(50000);
    expect(f.w.players.map(p => p.stats.cash)).toEqual([25000, 25000]);
    const items = f.w.pickups.slice(before);
    expect(items.length).toBe(15);
    expect(items.filter(i => i.type === 'gift').length).toBe(5);
    expect(f.w.boss).toBeNull();
    expect(f.w.circuit.records.house?.cleared).toBe(true);
    expect(f.w.players[1]?.stats.kills).toBe(1);
    expect(HOUSE_ROOM.phaseStep?.(f.sim())).toBe(false);   // the shared phase machine offers the fans' gift
  });
  it('opens the secret only with every player at full Health and a clean fight', () => {
    const judged = (hp: number, hits: number): Fixture => {
      const f = fight(2);
      (f.w.players[1] as {hp: number}).hp = hp;
      roomRecord(f.sim()).damageHits = hits;
      defeat(f);
      run(f, 3);
      return f;
    };
    const clean = judged(3, 0);
    expect(clean.w.circuit.records.house?.secretUnlocked).toBe(true);
    expect(said(HOUSE_ROOM.secretProgress?.(clean.sim()))).toBe('0 HP MISSING / NEED FULL HEALTH AT DEFEAT');
    expect(judged(2, 0).w.circuit.records.house?.secretUnlocked).toBe(false);
    expect(judged(3, 1).w.circuit.records.house?.secretUnlocked).toBe(false);
  });
});

describe('The House: attacks', () => {
  it('phase 1 locks both cannons, warns, then fires two three-shot fans', () => {
    const f = fight();
    run(f, 2.45);
    expect(boss(f).aimLocks.length).toBe(2);
    expect(f.w.shots.length).toBe(0);
    run(f, 0.55);
    expect(f.w.shots.filter(s => s.type === 'big' && s.source === 'house').length).toBe(6);
  });
  it('scales its shots by both Dev shot-speed multipliers', () => {
    const f = fight(1, {'enemy.bulletSpeed': 2, 'boss.bulletSpeed': 1.5});
    run(f, 3);
    const shot = f.w.shots.find(s => s.source === 'house');
    expect(shot && Math.hypot(shot.vx, shot.vy)).toBeCloseTo(145 * 3, 6);
  });
  it('aims at the nearest contestant in co-op', () => {
    const f = fight(2);
    const [near, far] = f.w.players;
    if (!near || !far) throw new Error('players');
    near.x = 200; near.y = 300; far.x = 900; far.y = 520;
    run(f, 2.45);
    const lock = boss(f).aimLocks[0];
    if (!lock) throw new Error('no lock');
    expect(Math.abs(angleDiff(lock.t, atan2(near.y - lock.y, near.x - lock.x)))).toBeLessThan(1e-9);
  });
  it('phase 2 places three marked strikes and fires the spiral', () => {
    const f = fight();
    devAction(f, 'phase', '2');
    run(f, 2);
    expect(f.w.hazards.map(h => h.r)).toEqual([36, 36, 36]);
    expect(f.w.hazards.every(h => h.source === 'house' && h.t === 0.75)).toBe(true);
    expect(f.w.shots.some(s => s.type === 'spiral')).toBe(true);
  });
  it('phase 3 pulses twelve shots with gaps toward and away from the warned player', () => {
    const f = fight();
    devAction(f, 'phase', '3');
    run(f, 1.1);
    const shots = f.w.shots.filter(s => s.type === 'core');
    expect(shots.length).toBe(12);
    const gap = houseAttacks(boss(f)).gapAngle;
    for (const s of shots) {
      const off = Math.abs(angleDiff(atan2(s.vy, s.vx), gap));
      expect(off > 0.6 && off < Math.PI - 0.6).toBe(true);
    }
  });
  it('keeps phase-3 warnings readable: never under the floor', () => {
    const f = fight();
    devAction(f, 'phase', '3');
    const s = f.sim(), b = boss(f);
    expect(houseTell(s, b, 1.15)).toBe(0.45);
    const raw = house(1, {'boss.tellFloor': 0});
    devAction(raw, 'phase', '3');
    expect(houseTell(raw.sim(), boss(raw), 1.15)).toBeCloseTo(0.2875, 9);
  });
  it('rams inside its box and no farther than its speed allows', () => {
    const f = fight(1, {'boss.attacks': false});
    devAction(f, 'phase', '3');
    run(f, 3.85);
    const a = houseAttacks(boss(f)), b = boss(f);
    expect(a.tell).toBeGreaterThan(0);
    expect(a.endX).toBeGreaterThanOrEqual(HOUSE_BOX.l);
    expect(a.endY).toBeLessThanOrEqual(HOUSE_BOX.b);
    expect(Math.hypot(a.endX - b.x, a.endY - b.y)).toBeLessThanOrEqual(510 * HOUSE_RAM_SECONDS + 1e-9);
    run(f, 1.2);
    expect(houseAttacks(boss(f)).recovery).toBeGreaterThan(0);
  });
  it('hurts a contestant it touches', () => {
    const f = fight(1, {'boss.attacks': false});
    const p = f.w.players[0];
    if (!p) throw new Error('player');
    p.invuln = 0; p.shield = 0; p.x = boss(f).x; p.y = boss(f).y;
    const lives = p.hp;
    run(f, 1 / 60);
    expect(p.hp).toBe(lives - 1);
  });
  it('stores up no attack or reinforcement while a Dev switch is off', () => {
    const f = fight(1, {'boss.attacks': false, 'boss.adds': false});
    run(f, 12);
    expect(boss(f).aimLocks.length + f.w.enemies.length).toBe(0);
    const on = {w: f.w, sim: () => makeSim(f.w, buildTuningTable([...SIM_TUNING, ...HOUSE_TUNING]), REG)};
    run(on, 1 / 60);
    expect(boss(on).aimLocks.length + on.w.enemies.length).toBe(0);
  });
  it('sends four infantry at 9 s, and none after the reinforcement window', () => {
    const f = fight(1, {'boss.attacks': false});
    run(f, 9.05);
    expect(f.w.enemies.map(e => e.type)).toEqual(['runner', 'grunt', 'grunt', 'runner']);
    const late = fight(1, {'boss.attacks': false, 'boss.addDuration': 5});
    run(late, 9.05);
    expect(late.w.enemies.length).toBe(0);
  });
  it('drops a gun near a contestant every supply, and a shield for whoever needs it', () => {
    const f = fight(2, {'boss.attacks': false});
    const [a, b] = f.w.players;
    if (!a || !b) throw new Error('players');
    a.shield = 0; b.shield = 0; b.hp = 1;
    const before = f.w.pickups.length;
    run(f, 9.05);
    const items = f.w.pickups.slice(before);
    expect(items.length).toBe(2);
    const shield = items.find(i => i.type === 'shield');
    expect(shield && Math.hypot(shield.x - b.x, shield.y - b.y)).toBeLessThanOrEqual(141);
    for (const i of items) expect(i.x >= 150 && i.x <= 815 && i.y >= 135 && i.y <= 421).toBe(true);
  });
  it('never drops a supply under The House, where nobody can reach it', () => {
    const f = fight(1, {'boss.attacks': false, 'sim.freezeAI': true, 'room.house.supply': 0.5});
    const b = boss(f), p = f.w.players[0] as Player;
    let drops = 0;
    for (let i = 0; i < 80; i++) {
      // Below it mid-room; then pinned at the east wall, The House just past the drop area's edge (x 815).
      const [bx, by, px, py] = i % 2 ? [823, 250, 946, 250] : [480, 164, 520, 259];
      Object.assign(b, {x: bx, y: by});
      Object.assign(p, {x: px, y: py, shield: 0});
      f.w.pickups.length = 0;
      run(f, 0.5);
      for (const item of f.w.pickups) expect(Math.hypot(item.x - bx, item.y - by)).toBeGreaterThan(b.r + 23.999);
      drops += f.w.pickups.length;
    }
    expect(drops).toBeGreaterThan(80);
  });
});

describe('The House in the full step', () => {
  const input = (i: number): InputFrame => ({...NEUTRAL_INPUT, mx: (i % 60) - 30, aim: (i * 53) % 4096, fire: true});
  const play = (seed: number): World => {
    const w = newRunWorld({...routeConfig([runPlayer('P1'), runPlayer('P2', ['deepPockets'])]),
      startRoom: 'house'}, seed);
    const ctx = {tuning: buildTuningTable(HOUSE_TUNING), rooms: REG};
    for (let i = 0; i < 900; i++) step(w, [input(i), input(i + 17)], [], ctx);
    return w;
  };
  it('goes from defeat through the jackpot to the fans gift', () => {
    const w = newRunWorld({...routeConfig([runPlayer('P1')]), kind: 'dev', startRoom: 'house'}, 3);
    const ctx = {tuning: buildTuningTable(HOUSE_TUNING), rooms: REG};
    for (let i = 0; i < 300; i++) step(w, [NEUTRAL_INPUT], [], ctx);
    expect(w.boss?.phase).toBe(1);
    step(w, [NEUTRAL_INPUT], [{c: 'dev', action: 'finishRoom', arg: ''}], ctx);
    expect(w.phase).toBe('bossDeath');
    for (let i = 0; i < 60 * 7; i++) step(w, [NEUTRAL_INPUT], [], ctx);
    expect(w.phase).toBe('intermission');
    expect(w.team.gifts.length).toBeGreaterThan(0);
  });
  it("fills the Winner's Lounge with its 18 prizes only: no supplies, as no fight follows", () => {
    const w = newRunWorld({...routeConfig([runPlayer('P1')]), startRoom: 'winners'}, 4);
    const ctx = {tuning: buildTuningTable(HOUSE_TUNING), rooms: REG};
    for (let i = 0; i < 600 && w.phase !== 'secretExit'; i++) step(w, [NEUTRAL_INPUT], [], ctx);
    expect(w.phase).toBe('secretExit');
    expect(w.pickups.map(i => i.type)).toEqual(Array(18).fill('gift'));
  });
  it('plays deterministically', () => {
    const a = play(5), b = play(5);
    expect(a.circuit.current).toBe('house');
    expect(hashValue(a)).toBe(hashValue(b));
  });
});
