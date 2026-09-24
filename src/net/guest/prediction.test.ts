import {describe, expect, it} from 'vitest';
import {makeRoomRegistry, newRunWorld, routeConfig, runPlayer, type StepContext} from '../../sim/sim-api.ts';
import {frozenSteps, GuestPrediction} from './prediction.ts';

const ctx: StepContext = {tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([])};
const world = (x: number) => {
  const w = newRunWorld(routeConfig([runPlayer('A', ['A']), runPlayer('B', ['A'])], true), 3);
  Object.assign(w.players[1]!, {x, y: 280});
  return w;
};

describe('a guest\'s own prediction', () => {
  it('fades a small correction, but snaps when the host starts a new motion epoch (a respawn, a vehicle)', () => {
    const p = new GuestPrediction();
    p.reconcile(world(300), 1, 2, -1, ctx);
    p.reconcile(world(310), 1, 2, -1, ctx);         // the host moved it a little: fade over a few frames
    expect(p.shown(0)?.x).toBe(300);
    p.reconcile(world(420), 1, 3, -1, ctx);         // respawned elsewhere: no glide across the room
    expect(p.shown(0)?.x).toBe(420);
  });

  it('counts the host steps the hit freeze still holds', () => {
    const w = world(300);
    expect(frozenSteps(w)).toBe(0);
    w.team.freeze = 0.12;
    expect(frozenSteps(w)).toBe(8);
    w.team.freeze = 1 / 60;
    expect(frozenSteps(w)).toBe(1);
    w.team.ended = true;
    expect(frozenSteps(w)).toBe(0);
  });
});
