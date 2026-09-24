import {describe, expect, it} from 'vitest';
import {floaterRises, FX_CAPS, FxLayer} from './fx-layer.ts';

describe('effects layer', () => {
  it('turns an explosion into a blast and two spark sprays sized by its radius', () => {
    const fx = new FxLayer();
    fx.handle({k: 'fx', fx: 'explode', x: 100, y: 100, r: 40, color: '#ffb157'}, false);
    expect(fx.bursts).toHaveLength(1);
    expect(fx.particles).toHaveLength(Math.ceil(40 * 0.45) + Math.ceil(40 * 0.14));
    expect(fx.shake).toBe(0); // the simulation sends its own shake event
  });

  it('lets wreck smoke rise and rocket smoke hang, while sparks fall', () => {
    const fx = new FxLayer();
    fx.handle({k: 'fx', fx: 'smoke', x: 100, y: 100, color: '#839082', size: 5, life: 0.6, rise: 25}, false);
    fx.handle({k: 'fx', fx: 'smoke', x: 300, y: 100, color: '#84978a', size: 4, life: 0.3, rise: 0}, false);
    fx.spark(500, 100, '#fff', 1, 1);
    const [wreck, rocket, spark] = fx.particles;
    expect([wreck?.size, wreck?.t, rocket?.size, rocket?.t]).toEqual([5, 0.6, 4, 0.3]);
    for (let i = 0; i < 15; i++) fx.step(1 / 60);
    expect(wreck?.y).toBeLessThan(100 - 25 * 0.25);            // up, and faster than it started
    expect(Math.abs((rocket?.y ?? 0) - 100)).toBeLessThanOrEqual(10 * 0.25);
    expect(spark?.gravity).toBe(100);                           // sparks still fall
  });

  it('keeps the legacy caps, dropping the oldest', () => {
    const fx = new FxLayer();
    for (let i = 0; i < 100; i++) fx.spark(0, 0, '#fff', 10, 90);
    for (let i = 0; i < 50; i++) fx.float(0, 0, `N${i}`, '#fff', 1);
    for (let i = 0; i < 200; i++) fx.decal(i, 0, 0);
    for (let i = 0; i < 20; i++) fx.handle({k: 'fx', fx: 'tracer', x: 0, y: 0, ex: 1, ey: 1, color: '#fff'}, false);
    expect(fx.particles).toHaveLength(FX_CAPS.particles);
    expect(fx.floaters).toHaveLength(FX_CAPS.floaters);
    expect(fx.floaters[FX_CAPS.floaters - 1]?.text).toBe('N49');
    expect(fx.decals).toHaveLength(FX_CAPS.decals);
    expect(fx.decals[0]?.x).toBe(60);
    expect(fx.tracers).toHaveLength(FX_CAPS.tracers);
  });

  it('shake and flash take the strongest request and fade on presentation time', () => {
    const fx = new FxLayer();
    fx.handle({k: 'fx', fx: 'shake', amount: 8}, false);
    fx.handle({k: 'fx', fx: 'shake', amount: 3}, false);
    fx.handle({k: 'fx', fx: 'flash', amount: 0.2}, false);
    expect(fx.shake).toBe(8);
    fx.step(0.1);
    expect(fx.shake).toBeCloseTo(6);
    expect(fx.flash).toBeCloseTo(0.1);
    fx.step(1);
    expect(fx.shake).toBe(0);
    expect(fx.flash).toBe(0);
  });

  it('floating text rises and is gone after 1.05 seconds', () => {
    const fx = new FxLayer();
    fx.float(10, 100, '$500', '#ffd766', 2);
    fx.step(0.5);
    expect(fx.floaters[0]?.rise).toBeCloseTo(14);
    expect(floaterRises(fx.floaters, 0)[0]).toBeCloseTo(14);
    fx.step(0.6);
    expect(fx.floaters).toHaveLength(0);
  });

  it('two messages at one spot stack, the newer at the spot and the older lifted above it', () => {
    const fx = new FxLayer();
    fx.float(400, 300, 'SPREAD SHOT', '#ffd766', 1);
    fx.float(404, 300, 'X3 CASH', '#ffd766', 2);
    const [older, newer] = floaterRises(fx.floaters, 0);
    expect(newer).toBe(0);
    expect(older).toBe(8 + 1);  // its own 8-unit line clears the newer text's top, with a unit of air
    // Far apart, nothing moves.
    fx.float(100, 100, '$500', '#ffd766', 1);
    expect(floaterRises(fx.floaters, 0)[2]).toBe(0);
  });

  it('a message at the arena wall slides in so it is not cut off, in either view', () => {
    const fx = new FxLayer(), shifts: number[] = [];
    fx.float(950, 300, 'X2 CASH', '#ffd766', 2);   // 82 wide: 41 either side of its anchor
    floaterRises(fx.floaters, 0, [], shifts);
    expect(shifts[0]).toBe(958 - 41 - 950);
    floaterRises(fx.floaters, Math.PI / 2, [], shifts);
    expect(shifts[0]).toBeCloseTo(0);            // turned, world x runs up the screen: nothing to slide
    fx.float(400, 5, 'X2 CASH', '#ffd766', 2);     // turned, the top wall is the screen's right edge
    floaterRises(fx.floaters, Math.PI / 2, [], shifts);
    // The turned full view shows rows 10 to 550 across the screen, so the text ends 2 units inside row 10.
    expect(shifts[1]).toBeCloseTo(-(41 + 12 - 5));
  });

  it('in the turned portrait view floaters still rise up the screen and stack along it', () => {
    const fx = new FxLayer();
    fx.float(400, 300, 'SPREAD SHOT', '#ffd766', 1);
    fx.float(400, 200, 'X3 CASH', '#ffd766', 1);  // 100 apart in world y: side by side on the turned screen
    expect(floaterRises(fx.floaters, Math.PI / 2)).toEqual([0, 0]);
    fx.float(396, 300, 'WIPE', '#ffd766', 1);     // 4 apart in world x, the turned screen's up: covers the first
    expect(floaterRises(fx.floaters, Math.PI / 2)).toEqual([9 + 4, 0, 0]);
  });

  it('shows damage numbers only when asked, fanning rapid hits into columns', () => {
    const fx = new FxLayer();
    fx.handle({k: 'fx', fx: 'damage', x: 0, y: 0, r: 11, amount: 1.123, shield: false}, false);
    expect(fx.damage).toHaveLength(0);
    const hit = {k: 'fx', fx: 'damage', x: 0, y: 0, r: 11, amount: 1.123, shield: false} as const;
    for (let i = 0; i < 4; i++) fx.handle(hit, true);
    expect(fx.damage.map(d => d.lane)).toEqual([0, -1, 1, 0]);
    expect(fx.damage[0]?.stack).toBe(1);
    expect(fx.damage[0]?.text).toBe('1.12');
    fx.handle({k: 'fx', fx: 'damage', x: 0, y: 0, r: 11, amount: 0.001, shield: true}, true);
    expect(fx.damage[4]).toMatchObject({text: '<0.01', color: '#83e7ff'});
  });

  it('flame puffs start at the nozzle the flame event names (it is already ahead of the player)', () => {
    const fx = new FxLayer();
    fx.handle({k: 'fx', fx: 'flame', x: 422, y: 280, angle: 0, spread: 0.34, reach: 172}, false);
    expect(fx.flames.every(f => f.x === 422 && f.y === 280 && f.vx > 0)).toBe(true);
  });

  it('flame puffs die when they leave the studio floor', () => {
    const fx = new FxLayer();
    fx.handle({k: 'fx', fx: 'flame', x: 880, y: 280, angle: 0, spread: 0.34, reach: 172}, false);
    expect(fx.flames).toHaveLength(7);
    fx.step(0.2);
    expect(fx.flames).toHaveLength(0);
  });

  it('a room change clears the arena but lets shake and flash fade', () => {
    const fx = new FxLayer();
    fx.spark(0, 0, '#fff', 5, 90); fx.decal(1, 1, 1); fx.handle({k: 'fx', fx: 'flash', amount: 0.2}, false);
    fx.clearRoom();
    expect(fx.particles.length + fx.decals.length).toBe(0);
    expect(fx.flash).toBe(0.2);
    fx.clearAll();
    expect(fx.flash).toBe(0);
  });

  it('scales spark counts by the Dev Mode multiplier', () => {
    const fx = new FxLayer();
    fx.particleScale = 0;
    fx.spark(0, 0, '#fff', 10, 90);
    expect(fx.particles).toHaveLength(0);
  });
});
