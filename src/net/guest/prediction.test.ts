import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {makeRoomRegistry, newRunWorld, routeConfig, runPlayer, step, type StepContext,
  type World} from '../../sim/sim-api.ts';
import {frozenSteps, GuestPrediction, ownFire} from './prediction.ts';

const ctx: StepContext = {tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([])};
const world = (x: number) => {
  const w = newRunWorld(routeConfig([runPlayer('A', ['deepPockets']), runPlayer('B', ['deepPockets'])], true), 3);
  Object.assign(w.players[1]!, {x, y: 280});
  return w;
};
// A room in play, well after the run began (so no walk-on starts): fighting, nobody near.
const fighting = (): World => {
  const w = world(300);
  Object.assign(w.broadcast, {entrance: null, briefing: null, lock: 0});
  w.tick = 600;
  w.phase = 'combat';
  w.enemies.length = 0;
  return w;
};
const fire: InputFrame = {...NEUTRAL_INPUT, fire: true};   // aim 0: to the right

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

  it('fires the guest\'s own gun at once: its bullet leaves the gun, with sound and flash, in the same step', () => {
    const p = new GuestPrediction();
    p.reconcile(fighting(), 1, 1, -1, ctx);
    const events = p.step(fire, ctx) ?? [];
    expect(events.filter(e => ownFire(e, 1)).map(e => e.k).sort()).toEqual(['fx', 'sound']);
    const [shot] = p.shots;
    expect(shot?.owner).toBe(1);
    expect(shot!.x).toBeGreaterThan(300);                   // out of the barrel and one step along
    expect(shot!.y).toBeCloseTo(280, 5);
  });

  it('hands a shot over to the host\'s copy: the same drawn shot, in the same place, flying on', () => {
    const p = new GuestPrediction(), host = fighting();
    p.reconcile(host, 1, 1, -1, ctx);
    p.step(fire, ctx);
    p.step({...NEUTRAL_INPUT}, ctx);
    const before = p.shots[0]!;
    // The host applies both frames (the second one without the trigger), then its snapshot arrives.
    step(host, [NEUTRAL_INPUT, fire], [], ctx);
    step(host, [NEUTRAL_INPUT, NEUTRAL_INPUT], [], ctx);
    expect(host.bullets.some(b => b.owner === 1 && b.id > 0)).toBe(true);
    p.reconcile(host, 1, 1, 2, ctx);
    const after = p.shots[0]!;
    expect(after.id).toBe(before.id);
    expect(after.x).toBeCloseTo(before.x, 6);
    p.step({...NEUTRAL_INPUT}, ctx);
    expect(p.shots[0]!.id).toBe(before.id);
    expect(p.shots[0]!.x).toBeCloseTo(before.x + before.vx / 60, 6);
  });

  it('never fires while the hit freeze holds the host, nor during the walk-on', () => {
    const frozen = fighting();
    frozen.team.freeze = 0.1;
    const p = new GuestPrediction();
    p.reconcile(frozen, 1, 1, -1, ctx);
    expect(p.step(fire, ctx)).toEqual([]);
    const walkOn = new GuestPrediction(), stage = fighting();
    stage.broadcast.entrance = {n: 0, t: 0, duration: 5, ready: []};
    walkOn.reconcile(stage, 1, 1, -1, ctx);
    expect(walkOn.step(fire, ctx)).toEqual([]);
    expect(walkOn.shots).toEqual([]);
  });
});
