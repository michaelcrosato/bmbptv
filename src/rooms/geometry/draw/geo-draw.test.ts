// The neon presentation without a canvas: bursts are seeded (every screen draws the same explosion), follow the
// effects setting and the spark multiplier, and the grid bends under a push but lies flat with effects off.
import {describe, expect, it} from 'vitest';
import {GeoGrid} from './geo-grid.ts';
import {GeoParticles} from './geo-particles.ts';
import {GeoScene} from './geo-scene.ts';

const burst = (effects: boolean, sparks = 1, seed = 1234) => {
  const fx = new GeoParticles();
  fx.burst(480, 280, '#39bfff', 24, 'geoDiamond', 0.3, seed, {effects, sparks, size: 0});
  return fx;
};

describe('Wars of Geometry effects', () => {
  it('a burst is the same for the same seed: 78 sparks, one fragment per edge and a ring', () => {
    const a = burst(true), b = burst(true);
    expect(a.list).toEqual(b.list);
    expect(a.list.filter(q => q.kind === 0)).toHaveLength(78);
    expect(a.list.filter(q => q.kind === 1)).toHaveLength(4);
    expect(a.waves).toHaveLength(1);
    expect(burst(true, 1, 99).list).not.toEqual(a.list);
  });

  it('effects off and the spark multiplier thin the sparks; outline fragments stay', () => {
    expect(burst(false).list.filter(q => q.kind === 0)).toHaveLength(14);
    expect(burst(true, 0).list.filter(q => q.kind === 0)).toHaveLength(0);
    expect(burst(true, 0).list.filter(q => q.kind === 1)).toHaveLength(4);
  });

  it('the grid bends under a push, springs back, and lies flat with effects off', () => {
    const grid = new GeoGrid();
    grid.impulse(480, 280, 170, 110);
    grid.step(1 / 60, true);
    const moved = () => grid.x.some(v => Math.abs(v) > 0.01) || grid.y.some(v => Math.abs(v) > 0.01);
    expect(moved()).toBe(true);
    for (let i = 0; i < 600; i++) grid.step(1 / 60, true);
    expect(grid.x.every(v => Math.abs(v) < 0.5)).toBe(true);
    grid.impulse(480, 280, 170, 110);
    grid.step(1 / 60, false);
    expect(moved()).toBe(false);
  });

  it('room effects from the simulation start sparks, and a clear empties them', () => {
    const scene = new GeoScene();
    scene.handle({name: 'burst:geoBlackhole:20.5', x: 480, y: 280, seed: 7, a: 0, b: 80, color: '#ff653b'});
    expect(scene.fx.list.length).toBeGreaterThan(170);
    expect(scene.fx.waves[0]?.r).toBe(240);
    scene.handle({name: 'hit', x: 100, y: 100, seed: 1, a: 0, b: 0, color: '#68ff4d'});
    scene.handle({name: 'clear', x: 0, y: 0, seed: 0, a: 0, b: 0, color: ''});
    expect(scene.fx.list).toHaveLength(0);
  });
});
