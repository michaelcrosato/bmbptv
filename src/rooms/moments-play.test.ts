// 52in1's moments with the real rooms (plan 4.6): each opens straight in, set up, and a scripted contestant who plays
// it well clears it within its seconds, on several seeds, while one who stands still fails it. Each runs as a round
// does: the set-up step, then play.
import {describe, expect, it} from 'vitest';
import {aimFromVector, cos, distXY, len, NEUTRAL_INPUT, quantizeAxis, sin, type InputFrame,
  type Vec} from '../core/core-api.ts';
import {buildTuningTable} from '../tuning/tuning-api.ts';
import {makeRoomRegistry, MOMENT_TABLE, momentConfig, newRunWorld, SIM_TUNING, step,
  type World} from '../sim/sim-api.ts';
import {ROOM_SIMS} from './room-sims.ts';

const ctx = {tuning: buildTuningTable([...SIM_TUNING, ...ROOM_SIMS.flatMap(r => r.tuning)], {}),
  rooms: makeRoomRegistry(ROOM_SIMS)};
type Contestant = (w: World) => InputFrame;
interface Played { won: boolean | null; t: number; w: World }

function play(id: string, seed: number, contestant: Contestant): Played {
  const w = newRunWorld(momentConfig(id, 'P1'), seed);
  for (let i = 0; i < 60 * 40 && !w.team.ended; i++) step(w, [contestant(w)], [], ctx);
  return {won: w.team.ended ? w.team.win : null, t: w.t, w};
}

const idle: Contestant = () => NEUTRAL_INPUT;
const me = (w: World) => w.players[0] as World['players'][number];
const toward = (p: Vec, x: number, y: number): {mx: number; my: number} => {
  const d = distXY(p.x, p.y, x, y) || 1;
  return {mx: quantizeAxis((x - p.x) / d), my: quantizeAxis((y - p.y) / d)};
};
function nearest<T extends Vec>(from: Vec, list: readonly T[]): T | undefined {
  let best: T | undefined, d = Infinity;
  for (const it of list) {
    const dd = distXY(from.x, from.y, it.x, it.y);
    if (dd < d) { d = dd; best = it; }
  }
  return best;
}

// Walks the points in turn; `act` adds to each frame (firing, the room key) and may hold a point until it is done.
function walker(points: readonly (readonly [number, number])[],
  act: (w: World, at: number) => {frame?: Partial<InputFrame>; wait?: boolean} = () => ({})): Contestant {
  let k = 0;
  return w => {
    const p = me(w), [x, y] = points[Math.min(k, points.length - 1)] as readonly [number, number];
    const here = distXY(p.x, p.y, x, y) < 8, extra = act(w, k);
    if (here && !extra.wait && k < points.length - 1) k++;
    return {...NEUTRAL_INPUT, ...(here ? {} : toward(p, x, y)), ...extra.frame};
  };
}

// Keeps its distance from the nearest foe, circling, and shoots it (the test bot's way of fighting).
const fighter: Contestant = w => {
  const p = me(w), foes: Vec[] = w.enemies.filter(e => !e.dead && !e.claimable);
  if (w.boss && !w.boss.dead) foes.push(w.boss);
  const foe = nearest(p, foes);
  if (!foe || p.hp <= 0) return NEUTRAL_INPUT;
  const dx = p.x - foe.x, dy = p.y - foe.y, d = len(dx, dy) || 1, keep = d < 160 ? 1 : -0.4;
  const swing = 80 * sin(w.tick / 60);
  const gx = (dx / d) * keep * 100 - (dy / d) * swing, gy = (dy / d) * keep * 100 + (dx / d) * swing;
  const g = len(gx, gy) || 1;
  return {...NEUTRAL_INPUT, mx: quantizeAxis(gx / g), my: quantizeAxis(gy / g), aim: aimFromVector(-dx, -dy),
    fire: true};
};

// Robotron: to the nearest human, shooting the nearest robot that can fall.
const rescuer: Contestant = w => {
  const p = me(w), room = w.room as {humans: (Vec & {status: string})[]} | null;
  const human = nearest(p, room?.humans.filter(h => h.status === 'alive') ?? []);
  const foe = nearest(p, w.enemies.filter(e => !e.dead && e.spawn <= 0 && e.type !== 'rHulk' &&
    e.type !== 'rElectrode'));
  return {...NEUTRAL_INPUT, ...(human ? toward(p, human.x, human.y) : {}),
    aim: foe ? aimFromVector(foe.x - p.x, foe.y - p.y) : 0, fire: !!foe};
};

// Powder Keg: up the open middle column to below the centre magazine, a bomb there once the countdown is over, then
// back down and along the bottom lane out of the blast's cross.
function bomber(): Contestant {
  let planted = -1;
  return walker([[480, 424], [480, 328], [480, 424], [384, 424]], (w, at) => {
    if (at !== 1) return {};
    const ready = ((w.room as {ready?: number} | null)?.ready ?? 1) <= 0;
    if (ready && planted < 0) { planted = w.tick; return {frame: {room: 1}, wait: true}; }
    return {wait: planted < 0 || w.tick < planted + 3};
  });
}

// Paint the Town: round the town's edge, spraying ink in a turning circle.
const sprayer = (): Contestant => {
  const lap = walker([[150, 140], [810, 140], [810, 460], [150, 460], [150, 140]]);
  return w => ({...lap(w), aim: aimFromVector(cos(w.tick / 20), sin(w.tick / 20)), fire: true});
};

// Each moment's scripted contestant, made fresh for each run.
const PLAYS: Readonly<Record<string, () => Contestant>> = {
  'gold-rush': () => walker([[180, 345], [780, 345], [780, 191], [180, 191]]),
  'money-pit-rush': () => fighter,
  'save-the-humans': () => rescuer,
  'plant-a-bomb': bomber,
  'core-meltdown': () => fighter,
  'make-your-mark': sprayer,
};

describe('52in1 moments with the real rooms', () => {
  it('every moment has a scripted contestant here', () => {
    expect(Object.keys(PLAYS).sort()).toEqual(MOMENT_TABLE.map(m => m.id).sort());
  });

  for (const m of MOMENT_TABLE) {
    it(`${m.id}: opens straight in, set up and still`, () => {
      const w = newRunWorld(momentConfig(m.id, 'P1'), 3);
      step(w, [NEUTRAL_INPUT], [], ctx);
      expect([w.circuit.current, w.tick, w.t, w.team.ended]).toEqual([m.room, 1, 0, false]);
      expect([w.broadcast.entrance, w.broadcast.briefing, w.broadcast.banner]).toEqual([null, null, null]);
      expect(w.broadcast.caption).toEqual({id: `moment.${m.id.replace(/-/g, '_')}.goal`});
    });

    it(`${m.id}: a scripted contestant clears it in time; one standing still fails it`, () => {
      for (const seed of [1, 2, 3]) {
        const cleared = play(m.id, seed, (PLAYS[m.id] as () => Contestant)());
        expect([seed, cleared.won]).toEqual([seed, true]);
        if (m.goal === 'survive') expect(cleared.t).toBeCloseTo(m.seconds, 6); // cleared by lasting to the end
        else expect(cleared.t).toBeLessThan(m.seconds);
      }
      const still = play(m.id, 1, idle);
      expect(still.won).toBe(false);
      expect(still.t).toBeLessThanOrEqual(m.seconds + 1e-6);
    });
  }
});
