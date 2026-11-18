import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../../core/core-api.ts';
import {lineText} from '../../../lang/lang-api.ts';
import {hashValue, NEUTRAL_INPUT, quantizeAim} from '../../../core/core-api.ts';
import {
  damageEnemy, DOOR_SPOTS, roomRecord, spawnPickup, type Enemy, type Player, type World,
} from '../../../sim/sim-api.ts';
import {kitBot, kitEnemy, kitPracticeRun, kitSim, kitSteps, spawnAt, type KitRun} from '../../kit/kit-api.ts';
import {TRAIN_ROOM} from '../train-room.ts';
import {TRAIN_EXITS} from '../train.data.ts';
import {
  carAt, crates, newTrainState, saveLoot, type TrainEnemy, type TrainPlayer, type TrainState,
} from './train-state.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const st = (w: World) => w.room as TrainState;
const me = (w: World) => w.players[0] as Player;
const idle = () => NEUTRAL_INPUT;
const WALKWAY = {x: 480, y: 344, rx: 330, ry: 0};

function started(seed = 4): KitRun {
  const run = kitPracticeRun(TRAIN_ROOM, seed);
  for (let i = 0; i < 1200 && (run.w.broadcast.briefing || st(run.w).ready > 0); i++) kitSteps(run, 1, idle);
  me(run.w).invuln = 9999;
  return run;
}

const aimAt = (w: World, x: number, y: number, room = 0) =>
  ({...NEUTRAL_INPUT, room, aim: quantizeAim(Math.atan2(y - me(w).y, x - me(w).x))});

describe('High Noon', () => {
  it('enters on the lead car with six cars, nine pieces of loot and the room gun', () => {
    const run = kitPracticeRun(TRAIN_ROOM);
    expect(st(run.w).cars.length).toBe(6);
    expect(st(run.w).loot.length).toBe(9);
    expect(carAt(st(run.w), me(run.w).x, me(run.w).y)?.id).toBe(0);
    expect(run.w.pickups.some(p => p.type === 'spread')).toBe(true);
  });

  it('plays: bandits arrive on the cars, ride them, and the bot fights along the walkway', () => {
    const run = kitPracticeRun(TRAIN_ROOM, 4);
    let most = 0;
    kitSteps(run, 3000, i => { most = Math.max(most, run.w.enemies.length); return kitBot(run.w, i, 0, WALKWAY); });
    expect(most).toBeGreaterThan(3);
    expect(run.w.team.kills).toBeGreaterThan(0);
    for (const e of run.w.enemies) {
      const car = st(run.w).cars[kitEnemy<TrainEnemy>(e).car];
      if (car && e.spawn <= 0) expect(Math.abs(e.x - car.x)).toBeLessThanOrEqual(car.w / 2);
    }
  });

  it('vaults to a mail car, rides it, and grabs its mail bag', () => {
    const run = started(), p = me(run.w);
    const mail = st(run.w).cars[3];
    if (!mail) throw new Error('no car');
    kitSteps(run, 1, () => aimAt(run.w, mail.x, mail.y, 1));
    expect((p.room as TrainPlayer).leap).not.toBeNull();
    kitSteps(run, 30, idle);
    expect(carAt(st(run.w), p.x, p.y)?.id).toBe(3);
    expect(st(run.w).stats.vaults).toBe(1);
    const before = p.x - mail.x;
    kitSteps(run, 30, idle);
    expect(p.x - mail.x).toBeCloseTo(before, 6);
    const bag = st(run.w).loot.find(l => l.car === 3 && l.kind === 'bag');
    if (!bag) throw new Error('no bag');
    p.x = bag.x; p.y = bag.y + 10;
    kitSteps(run, 2, idle);
    expect(bag.taken).toBe(true);
    expect(st(run.w).stats.bags).toBe(1);
  });

  it('an item dropped on a mail car rides it like the loot does', () => {
    const run = started(), car = st(run.w).cars[5];
    if (!car) throw new Error('no car');
    const item = spawnPickup(kitSim(run), 'gold', car.x, car.y - 10, 40);
    if (!item) throw new Error('no item');
    kitSteps(run, 90, idle);
    expect(item.x - car.x).toBeCloseTo(0, 6);
  });

  it('an item dropped over the tracks (a supply beside a roof edge) lands on the nearest roof instead', () => {
    const run = started(), s = kitSim(run);
    spawnPickup(s, 'spread', 359, 317, 25);   // the gap between the lead car and car 2, above the walkway
    spawnPickup(s, 'gold', 480, 250, 25);     // between the tracks
    const [a, b] = run.w.pickups.slice(-2);
    if (!a || !b) throw new Error('no items');
    expect(carAt(st(run.w), a.x, a.y)).not.toBeNull();
    expect(carAt(st(run.w), b.x, b.y)).not.toBeNull();
    spawnPickup(s, 'cash', 480, 344, 25);     // the walkway is fine as it is
    expect(run.w.pickups.at(-1)).toMatchObject({x: 480, y: 344});
    for (let x = 20; x < 950; x += 37) {       // anywhere at all: it ends up on the train, clear of every crate
      for (let y = 30; y < 540; y += 29) {
        run.w.pickups.length = 0;
        spawnPickup(s, 'gold', x, y, 25);
        const item = run.w.pickups[0];
        if (!item) throw new Error('no item');
        const onWalk = item.y > 319 && item.y < 369 && item.x > 100 && item.x < 860;
        expect(onWalk || carAt(st(run.w), item.x, item.y) !== null).toBe(true);
        expect(crates(st(run.w)).some(b => Math.abs(item.x - b.x) < b.w / 2 && Math.abs(item.y - b.y) < b.h / 2))
          .toBe(false);
      }
    }
  });

  it('walking off the roof costs a hit and puts you back on the walkway', () => {
    const run = started(), p = me(run.w);
    p.invuln = 0; p.shield = 0; p.invulnerabilityT = 0;
    const lives = p.hp;
    p.x = 480; p.y = 250;
    kitSteps(run, 1, () => ({...NEUTRAL_INPUT, my: 1}));
    expect(p.hp).toBe(lives - 1);
    expect(run.events.some(e => e.k === 'notice' && e.text.id === 'room.train.fell')).toBe(true);
    const [crate] = crates(st(run.w), st(run.w).cars[0] ?? null);
    if (!crate) throw new Error('no crate');
    p.deadT = 0; p.invuln = 9999; run.w.team.freeze = 0;
    p.x = crate.x; p.y = 418;   // just off the bottom edge of the lead car, right below its crate
    const falls = run.events.filter(e => e.k === 'notice').length;
    kitSteps(run, 1, idle);
    expect(run.events.filter(e => e.k === 'notice').length).toBe(falls + 1);
    expect(p.y).toBeLessThan(crate.y);
    expect(Math.abs(p.x - crate.x) >= crate.w / 2 + p.r - 1e-6 || Math.abs(p.y - crate.y) >= crate.h / 2 + p.r - 1e-6)
      .toBe(true);
  });

  it('three bags summon the Golden Engine on mail car 2; it is armoured until the boiler opens', () => {
    const run = started();
    st(run.w).stats.bags = 3;
    kitSteps(run, 2, idle);
    const boss = run.w.enemies.find(e => e.type === 'xEngine') as Enemy;
    expect(kitEnemy<TrainEnemy>(boss).car).toBe(4);
    kitSteps(run, 80, idle);
    const s = kitSim(run);
    expect(TRAIN_ROOM.damageEnemy?.(s, boss, 10, 'normal', 0)).toBeCloseTo(0.4, 6);
    kitEnemy<TrainEnemy>(boss).open = 1;
    expect(TRAIN_ROOM.damageEnemy?.(s, boss, 10, 'normal', 0)).toBe(10);
    const phases: number[] = [];
    for (let i = 0; i < 60 && !boss.dead; i++) {
      kitEnemy<TrainEnemy>(boss).open = 1;
      kitEnemy(boss).pause = 0;
      damageEnemy(kitSim(run), boss, 20, {owner: 0});
      if (!boss.dead) phases.push(kitEnemy(boss).phase);
      kitSteps(run, 1, idle);
    }
    expect(new Set(phases)).toEqual(new Set([1, 2, 3]));
    expect(roomRecord(kitSim(run)).cleared).toBe(true);
    expect(run.w.phase).toBe('intermission');
  });

  it('remembers the loot for a return visit and judges its secret', () => {
    const run = started(), s = kitSim(run);
    for (const l of st(run.w).loot) l.taken = true;
    Object.assign(st(run.w).stats, {bags: 3, bonds: 6, vaults: 6});
    saveLoot(s, st(run.w));
    expect(newTrainState(s, {...st(run.w)}, true).loot.every(l => l.taken)).toBe(true);
    TRAIN_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(s);
    expect(TRAIN_ROOM.secretMet?.(s)).toBe(true);
    expect(said(TRAIN_ROOM.secretProgress?.(s))).toBe('BONDS 6/6');
    expect(TRAIN_ROOM.tuning.some(d => d.key === 'room.mailcar.bonus')).toBe(true); // its prize room's timer
  });

  it('nothing is drawn or collected in mid-vault, so the magnet never drags an item off a roof after a leap', () => {
    const run = started(), p = me(run.w), mail = st(run.w).cars[3];
    if (!mail) throw new Error('no mail car');
    run.w.pickups.length = 0;
    p.x = 220; p.y = 340;
    const item = spawnPickup(kitSim(run), 'gold', 220, 292, 40);    // on the lead car, inside the magnet's reach
    if (!item) throw new Error('no item');
    kitSteps(run, 1, () => aimAt(run.w, mail.x, mail.y, 1));
    for (let i = 0; i < 20 && (p.room as TrainPlayer).leap; i++) {
      kitSteps(run, 1, idle);
      expect(item, `step ${i}`).toMatchObject({x: 220, y: 292, collected: false});
    }
    expect(carAt(st(run.w), p.x, p.y)?.id).toBe(3);
  });

  it('N14: a vault aimed at a crate lands beside it on the roof, never inside it', () => {
    const run = started(), p = me(run.w), car = st(run.w).cars[4];
    if (!car) throw new Error('no car');
    for (const crate of crates(st(run.w), car)) {
      p.x = crate.x; p.y = 344;
      (p.room as TrainPlayer).leap = null;
      (p.room as TrainPlayer).cd = 0;
      kitSteps(run, 1, () => aimAt(run.w, crate.x, crate.y, 1));
      const leap = (p.room as TrainPlayer).leap;
      if (!leap) throw new Error('no vault');
      expect(Math.abs(leap.tx - crate.x) >= crate.w / 2 + p.r || Math.abs(leap.ty - crate.y) >= crate.h / 2 + p.r)
        .toBe(true);
      expect(carAt(st(run.w), leap.tx, leap.ty)?.id).toBe(4);
      kitSteps(run, 30, idle);
    }
  });

  it('N10: enemies walk around the crates on their roof instead of through them', () => {
    const run = started(), car = st(run.w).cars[0], p = me(run.w);
    if (!car) throw new Error('no car');
    const [crate] = crates(st(run.w), car);
    if (!crate) throw new Error('no crate');
    const e = spawnAt(kitSim(run), 'xBandit', crate.x, crate.y - crate.h / 2 - 16);
    if (!e) throw new Error('no spawn');
    e.spawn = 0;
    kitEnemy<TrainEnemy>(e).car = car.id;
    p.x = crate.x; p.y = crate.y + 45;
    for (let i = 0; i < 90; i++) {
      kitSteps(run, 1, idle);
      expect(Math.abs(e.x - crate.x) >= crate.w / 2 + e.r - 1e-6 || Math.abs(e.y - crate.y) >= crate.h / 2 + e.r - 1e-6)
        .toBe(true);
    }
  });

  it('exit rings and their labels sit clear of every car roof, each ring in line with its door', () => {
    const cars = started().w.room as TrainState, SIDE = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
    TRAIN_EXITS.forEach((q, side) => {
      const [dx, dy] = SIDE[side] as readonly [number, number], door = DOOR_SPOTS[side];
      expect(carAt(cars, q.x, q.y, -22), `ring ${side}`).toBeNull();
      expect(carAt(cars, q.x - dx * 36, q.y - dy * 36 - 4, -6), `label ${side}`).toBeNull();
      // Walking on from the ring's centre reaches the door (a door takes players within 36 of its centre line).
      expect(Math.abs(dx ? q.y - (door?.y ?? 0) : q.x - (door?.x ?? 0)), `ring ${side} off its door`)
        .toBeLessThanOrEqual(24);
    });
  });

  it('walking west from the secret exit ring after the clear takes the contestant into THE PRIVATE MAIL CAR', () => {
    const run = started(), s = kitSim(run), p = me(run.w), ring = TRAIN_EXITS[3];
    TRAIN_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(s);
    roomRecord(s).secretUnlocked = true;
    for (let i = 0; i < 1500 && run.w.phase !== 'exit'; i++) kitSteps(run, 1, idle);
    expect(run.w.phase).toBe('exit');
    p.x = ring.x; p.y = ring.y;
    for (let i = 0; i < 120 && run.w.circuit.current === 'train'; i++) {
      kitSteps(run, 1, () => ({...NEUTRAL_INPUT, mx: -127}));
    }
    expect(run.w.circuit.current).toBe('mailcar');
  });

  it('is deterministic', () => {
    const a = kitPracticeRun(TRAIN_ROOM, 8), b = kitPracticeRun(TRAIN_ROOM, 8);
    kitSteps(a, 1500, i => kitBot(a.w, i, 45, WALKWAY));
    kitSteps(b, 1500, i => kitBot(b.w, i, 45, WALKWAY));
    expect(hashValue(a.w)).toBe(hashValue(b.w));
  });
});
