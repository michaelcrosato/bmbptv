import {describe, expect, it} from 'vitest';
import {newRunWorld, routeConfig, runPlayer, type Bullet, type World} from '../../sim/sim-api.ts';
import {StepBlend} from './step-blend.ts';

const world = (): World =>
  newRunWorld(routeConfig([runPlayer('A', ['deepPockets']), runPlayer('B', ['deepPockets'])], true), 3);
const bullet = (id: number, x: number): Bullet => ({id, owner: 0, x, y: 100, px: x - 10, py: 100, vx: 600, vy: 0,
  angle: 0, type: 'blaster', weapon: 'blaster', t: 1, r: 3, damage: 1, level: 1, pierce: 0, bounce: 0, hitIds: [],
  blastScale: 1, dead: false});

describe('drawing between steps', () => {
  it('draws everything that moved part of the way back toward where it was, without touching the step\'s World', () => {
    const w = world(), blend = new StepBlend();
    w.players[0]!.x = 100;
    w.bullets.push(bullet(5, 200));
    blend.capture(w);
    w.players[0]!.x = 104;
    w.bullets[0]!.x = 210; w.bullets[0]!.px = 200;
    w.bullets.push(bullet(6, 300));                       // new this step: drawn where it is
    const v = blend.view(w, 0.25)!;
    expect(v.players[0]!.x).toBe(101);
    expect([v.bullets[0]!.x, v.bullets[0]!.px]).toEqual([202.5, 192.5]);  // a trail moves with its bullet
    expect(v.bullets[1]).toBe(w.bullets[1]);
    expect(v.players[1]).toBe(w.players[1]);             // did not move: the same object
    expect(w.players[0]!.x).toBe(104);
    expect(blend.view(w, 1)).toBe(w);
  });

  it('draws the newest step as it is after a teleport, a room change or a new run', () => {
    const w = world(), blend = new StepBlend();
    blend.capture(w);
    w.players[0]!.x += 200;                              // a respawn across the room, not motion
    expect(blend.view(w, 0.5)!.players[0]!.x).toBe(w.players[0]!.x);
    blend.capture(w);
    w.players[0]!.x += 4;
    w.circuit.current = 'elsewhere';
    expect(blend.view(w, 0.5)).toBe(w);
    blend.reset();
    expect(blend.view(world(), 0.5)?.players[0]!.x).toBe(world().players[0]!.x);
  });
});
