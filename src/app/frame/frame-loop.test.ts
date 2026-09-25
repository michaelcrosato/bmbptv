import {describe, expect, it} from 'vitest';
import {createFrameLoop, snapFrame, STEP_SECONDS} from './frame-loop.ts';

const STEP_MS = STEP_SECONDS * 1000;

// Runs the loop on a screen of `hz` with timestamps off by up to `noise` ms (a seeded wobble), for `frames` frames.
// Each drawn frame gives the moment it shows, in steps: the steps run so far, less 1, plus alpha.
function screen(hz: number, frames: number, noise = 0): {steps: number[]; shown: number[]; times: number[]} {
  let cb: FrameRequestCallback | null = null, steps = 0, seed = 7;
  const out = {steps: [] as number[], shown: [] as number[], times: [] as number[]};
  let ran = 0;
  const loop = createFrameLoop({frame: () => { ran = 0; }, speed: () => 1, step: () => { steps++; ran++; },
    draw: (_, alpha) => { out.steps.push(ran); out.shown.push(steps - 1 + alpha); }, crash: e => { throw e; }},
  f => { cb = f; return 1; }, () => undefined);
  loop.start();
  for (let i = 1; i <= frames; i++) {
    seed = (seed * 16807) % 2147483647;
    const t = i * 1000 / hz + (seed / 2147483647 * 2 - 1) * noise;
    out.times.push(t);
    (cb as unknown as FrameRequestCallback)(t);
  }
  return out;
}

describe('the frame loop', () => {
  it('counts a frame time a whisker from 2, 1, 1/2 or 1/4 steps as exactly that', () => {
    expect(snapFrame(0.0169)).toBe(STEP_SECONDS);
    expect(snapFrame(1 / 59.94)).toBe(STEP_SECONDS);
    expect(snapFrame(1 / 120 + 0.0002)).toBe(STEP_SECONDS / 2);
    expect(snapFrame(1 / 30 - 0.0004)).toBe(STEP_SECONDS * 2);
    expect(snapFrame(1 / 144)).toBe(1 / 144);      // a 144 Hz screen is drawn between steps instead
    expect(snapFrame(0.05)).toBe(0.05);
  });

  it('runs exactly one step a frame on a 60 Hz screen whose timestamps wobble, a quarter step ahead of it', () => {
    const s = screen(60, 600, 0.45);
    expect(s.steps.slice(2).every(n => n === 1)).toBe(true);
    const settled = s.shown.slice(100), alpha = (settled[0] as number) % 1;
    expect(alpha).toBeCloseTo(0.75, 3);
    expect(settled.every((m, i) => Math.abs(m - (settled[0] as number) - i) < 1e-3)).toBe(true);
  });

  it('keeps drawing each frame\'s own moment when timestamps wobble a lot (0 or 2 steps some frames)', () => {
    const s = screen(60, 600, 4);
    for (let i = 2; i < s.shown.length; i++) {   // each frame moves on by its own time, give or take a snap
      const moved = ((s.shown[i] as number) - (s.shown[i - 1] as number)) * STEP_MS;
      expect(Math.abs(moved - ((s.times[i] as number) - (s.times[i - 1] as number)))).toBeLessThan(2.5);
    }
    expect(s.steps.some(n => n !== 1)).toBe(true);
  });

  it('draws the moment of each frame on a 144 Hz screen: motion advances evenly between steps', () => {
    const s = screen(144, 1440);
    const moves = s.shown.slice(10).map((m, i) => m - (s.shown[i + 9] as number));
    for (const d of moves) expect(d * STEP_MS).toBeCloseTo(1000 / 144, 6);
    expect(s.steps.slice(10).some(n => n === 0)).toBe(true);   // some frames run no step, yet still move
  });

  it('never draws ahead of the newest step, and catches up at most 85 ms after a long stall', () => {
    let cb: FrameRequestCallback | null = null, steps = 0;
    const alphas: number[] = [];
    const loop = createFrameLoop({frame: () => undefined, speed: () => 1, step: () => { steps++; },
      draw: (_, a) => { alphas.push(a); }, crash: e => { throw e; }}, f => { cb = f; return 1; }, () => undefined);
    loop.start();
    const run = (t: number) => (cb as unknown as FrameRequestCallback)(t);
    run(0); run(10); run(3000);
    expect(steps).toBe(1 + Math.ceil(85 / STEP_MS - 10 / STEP_MS));
    expect(alphas.every(a => a > 0 && a <= 1)).toBe(true);
  });
});
