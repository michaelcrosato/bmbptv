import {describe, expect, it} from 'vitest';
import {FX_CAPS, FxLayer} from './fx-layer.ts';

describe('effects layer', () => {
  it('turns an explosion into a blast and two spark sprays sized by its radius', () => {
    const fx = new FxLayer();
    fx.handle({k: 'fx', fx: 'explode', x: 100, y: 100, r: 40, color: '#ffb157'}, false);
    expect(fx.bursts).toHaveLength(1);
    expect(fx.particles).toHaveLength(Math.ceil(40 * 0.45) + Math.ceil(40 * 0.14));
    expect(fx.shake).toBe(0); // the simulation sends its own shake event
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
    expect(fx.floaters[0]?.y).toBeCloseTo(86);
    fx.step(0.6);
    expect(fx.floaters).toHaveLength(0);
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
