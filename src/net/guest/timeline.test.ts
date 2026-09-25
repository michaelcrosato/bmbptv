import {describe, expect, it} from 'vitest';
import {newRunWorld, routeConfig, runPlayer} from '../../sim/sim-api.ts';
import {GuestTimeline} from './timeline.ts';

const world = newRunWorld(routeConfig([runPlayer('A', ['deepPockets']), runPlayer('B', ['deepPockets'])], true), 3);
const TICK_MS = 1000 / 60;

// A guest stepping at 60 a second while snapshots of every third step arrive `late(i)` ms after they were made.
// Returns the timeline and the steps in which the playback clock had caught up with the newest snapshot (a freeze).
function play(steps: number, late: (i: number) => number): {t: GuestTimeline; stalls: number} {
  const t = new GuestTimeline(), due: {tick: number; at: number}[] = [];
  let stalls = 0, newest = -1;
  for (let tick = 0; tick < steps; tick++) {
    if (tick % 3 === 0) due.push({tick, at: tick * TICK_MS + 15 + late(tick / 3)});
    const now = tick * TICK_MS;
    for (const d of due.filter(x => x.at <= now).sort((a, b) => a.at - b.at)) {
      t.add(d.tick, world, d.at);
      newest = Math.max(newest, d.tick);
    }
    due.splice(0, due.length, ...due.filter(x => x.at > now));
    t.advance();
    if (tick > 120 && t.play >= newest) stalls++;
  }
  return {t, stalls};
}

describe('the guest\'s playback clock', () => {
  it('keeps a small buffer when snapshots arrive steadily, and never runs dry', () => {
    const {t, stalls} = play(1200, () => 0);
    expect(t.buffer).toBeCloseTo(2.5, 5);          // half the spacing, no spread, the margin
    expect(stalls).toBe(0);
  });

  it('keeps a bigger one when arrivals spread, still without running dry', () => {
    let seed = 11;
    const {t, stalls} = play(1800, () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 25; });
    expect(t.buffer).toBeGreaterThan(3.5);
    expect(t.buffer).toBeLessThan(5);
    expect(stalls).toBe(0);
  });

  it('grows after the network stalls, up to its cap, and shrinks again once it settles', () => {
    const stall = (i: number) => (i >= 150 && i < 158 ? 400 - (i - 150) * 50 : 0); // these arrive together
    expect(play(600, stall).t.buffer).toBe(12);
    expect(play(900, stall).t.buffer).toBeCloseTo(2.5, 5);
  });
});
