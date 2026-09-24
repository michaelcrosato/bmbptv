// Effects sized by an event (a co-op host's included): an explosion's radius, a room burst's power, particle count
// and seed. The event check lets any finite number through, so each effect makes at most its list's cap of
// particles; before, the count followed the event, and a burst of power 1e12 kept a guest's page busy for good.
import {afterEach, describe, expect, it, vi} from 'vitest';
import {checkEvent} from '../src/net/protocol/event-check.ts';
import {FxLayer} from '../src/render/effects/fx-layer.ts';
import type {DrawInfo} from '../src/render/render-api.ts';
import {ROOM_VIEWS} from '../src/rooms/room-views.ts';
import type {FxEvent} from '../src/sim/sim-api.ts';

const HUGE = 1e12, LARGE = 100;         // LARGE: a size the old code turned into tens of thousands of particles
const MOST = 1400;                      // two sparks at the effect layer's cap of 650, with room to spare

afterEach(() => { vi.restoreAllMocks(); });

// Particles made by fn, counted by their directions (every effect here aims each particle with Math.cos).
function particles(fn: () => void): number {
  const cos = vi.spyOn(Math, 'cos');
  fn();
  const n = cos.mock.calls.length;
  cos.mockRestore();
  return n;
}

describe('effects sized by an event', () => {
  it('a hostile host can send any size: the check passes it', () => {
    expect(checkEvent({k: 'fx', fx: 'explode', x: 1, y: 1, r: HUGE, color: '#fff'})).not.toBeNull();
    expect(checkEvent({k: 'fx', fx: 'room', name: 'burst', x: 1, y: 1, seed: HUGE, a: HUGE, b: HUGE,
      color: '#fff'})).not.toBeNull();
  });

  it('an explosion makes at most the particle cap, whatever its radius', () => {
    const fx = new FxLayer();
    expect(particles(() => fx.handle({k: 'fx', fx: 'explode', x: 1, y: 1, r: LARGE * 1000, color: '#fff'}, false)))
      .toBeLessThanOrEqual(MOST);
    fx.handle({k: 'fx', fx: 'explode', x: 1, y: 1, r: HUGE, color: '#fff'}, false);   // returns at once
    expect(fx.particles.length).toBeLessThanOrEqual(650);
  });

  it("every room's burst makes at most its cap, whatever its power, count or seed", () => {
    const d = {effects: true, t: 0, dt: 1 / 60, spark: () => undefined} as unknown as DrawInfo;
    const counts: string[] = [];
    for (const view of ROOM_VIEWS) {
      for (const name of ['burst', 'ring', 'bumper', 'charger', 'hit', 'link']) {
        const e = (size: number): FxEvent & {fx: 'room'} => ({k: 'fx', fx: 'room', name, x: 480, y: 280,
          seed: size * 100, a: size, b: size, color: '#fff'});
        const n = particles(() => view.fx?.(e(LARGE), d));
        if (n > MOST) counts.push(`${view.id} ${name}: ${n}`);
        view.fx?.(e(HUGE), d);                                                      // returns at once
      }
    }
    expect(counts).toEqual([]);
  });
});
