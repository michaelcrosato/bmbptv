import {describe, expect, it} from 'vitest';
import {hashValue, NEUTRAL_INPUT, quantizeAim} from '../../../core/core-api.ts';
import {damageEnemy, roomRecord, type Enemy, type Player, type World} from '../../../sim/sim-api.ts';
import {kitBot, kitEnemy, kitPracticeRun, kitSim, kitSteps, type KitRun} from '../../kit/kit-api.ts';
import {TRAIN_ROOM} from '../train-room.ts';
import {carAt, newTrainState, saveLoot, type TrainEnemy, type TrainPlayer, type TrainState} from './train-state.ts';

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

  it('walking off the roof costs a hit and puts you back on the walkway', () => {
    const run = started(), p = me(run.w);
    p.invuln = 0; p.shield = 0; p.invulnerabilityT = 0;
    const lives = p.lives;
    p.x = 480; p.y = 250;
    kitSteps(run, 1, () => ({...NEUTRAL_INPUT, my: 1}));
    expect(p.lives).toBe(lives - 1);
    expect(run.events.some(e => e.k === 'notice' && e.text.startsWith('MISSED THE ROOF'))).toBe(true);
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
    expect(TRAIN_ROOM.secretProgress?.(s)).toBe('BONDS 6/6');
  });

  it('is deterministic', () => {
    const a = kitPracticeRun(TRAIN_ROOM, 8), b = kitPracticeRun(TRAIN_ROOM, 8);
    kitSteps(a, 1500, i => kitBot(a.w, i, 45, WALKWAY));
    kitSteps(b, 1500, i => kitBot(b.w, i, 45, WALKWAY));
    expect(hashValue(a.w)).toBe(hashValue(b.w));
  });
});
