import {describe, expect, it} from 'vitest';
import {hashValue, NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {DEFAULT_TUNING} from '../../tuning/tuning-api.ts';
import {demoConfig, makeRoomRegistry, newRunWorld, routeConfig, step} from '../sim-api.ts';
import type {StepContext, World} from '../sim-api.ts';

const ctx = (): StepContext => ({tuning: DEFAULT_TUNING, rooms: makeRoomRegistry([])});
const input = (i: number): InputFrame => ({...NEUTRAL_INPUT, mx: (i % 90) - 45, my: ((i * 7) % 90) - 45,
  aim: (i * 37) % 4096, fire: i % 3 !== 0});

function play(w: World, steps: number, c = ctx()): World {
  for (let i = 0; i < steps; i++) step(w, [input(i)], [], c);
  return w;
}

describe('the step', () => {
  it('runs a route start for 20 seconds without throwing', () => {
    const w = play(newRunWorld(routeConfig([{name: 'P1', perk: 'A'}]), 7), 1200);
    expect(w.tick).toBeGreaterThan(0);
    expect(w.circuit.current).toBe('money');
  });
  it('is deterministic: same seed and inputs give the same World', () => {
    const a = play(newRunWorld(routeConfig([{name: 'P1', perk: null}]), 42), 900);
    const b = play(newRunWorld(routeConfig([{name: 'P1', perk: null}]), 42), 900);
    expect(hashValue(a)).toBe(hashValue(b));
  });
  it('plays on identically after a JSON round trip', () => {
    const a = play(newRunWorld(routeConfig([{name: 'P1', perk: null}]), 3), 300);
    const b = JSON.parse(JSON.stringify(a)) as World;
    const c1 = ctx(), c2 = ctx();
    for (let i = 300; i < 900; i++) { step(a, [input(i)], [], c1); step(b, [input(i)], [], c2); }
    expect(hashValue(b)).toBe(hashValue(a));
  });
  it('runs the title demo', () => {
    const w = play(newRunWorld(demoConfig(), 1), 600);
    expect(w.enemies.length).toBeGreaterThan(0);
  });
  it('keeps neutral input harmless', () => {
    const w = newRunWorld(routeConfig([{name: 'P1', perk: null}]), 9), c = ctx();
    for (let i = 0; i < 100; i++) step(w, [NEUTRAL_INPUT], [], c);
    expect(w.players[0]?.lives).toBe(3);
  });
});
