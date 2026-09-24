import {describe, expect, it} from 'vitest';
import {contestantPose} from '../../sim/sim-api.ts';
import {bulbLit, stageLayout, stagePoint, stageZoom} from './walk-on-layout.ts';

describe('contestant stage layout', () => {
  it('uses the wide stage on landscape screens and a tall narrow one on portrait screens', () => {
    const wide = stageLayout(1280, 720);
    expect(wide).toMatchObject({w: 960, h: 560, booths: [156, 372, 588, 804], spawnY: 256, aisleY: 410});
    const tall = stageLayout(390, 844);
    expect(tall).toMatchObject({w: 480, portrait: true, booths: [76, 184, 292, 400]});
    expect(tall.h).toBe(1038);
    expect(tall.spawnY % 2 + tall.aisleY % 2).toBe(0);
  });

  it('keeps "CONTESTANT STAGE" clear of the booth name plates on short portrait stages', () => {
    for (const h of [500, 560, 640, 700, 900, 1400]) {
      const L = stageLayout(400, h);
      if (!L.portrait) continue;
      const plateTop = L.spawnY - 94;
      expect(L.titleY + 16, `h ${h}`).toBeLessThanOrEqual(plateTop);
      expect(L.titleY).toBeGreaterThanOrEqual(132);
    }
  });

  it('walks each contestant down their lane, then along the aisle and 32 units past the edge', () => {
    const L = stageLayout(1280, 720);
    expect(stagePoint(L, 1, {down: 0, across: 0})).toEqual({x: 372, y: 256});
    expect(stagePoint(L, 1, {down: 0.5, across: 0})).toEqual({x: 372, y: 333});
    expect(stagePoint(L, 1, {down: 1, across: 1})).toEqual({x: 992, y: 410});
    const tall = stageLayout(390, 844);
    expect(stagePoint(tall, 3, {down: 1, across: 1}).x).toBe(512);
  });

  it('follows the simulation\'s path: P1 still in the booth during the opening hold, out by 4.3 s', () => {
    const L = stageLayout(1280, 720);
    expect(stagePoint(L, 0, contestantPose(0.5, 0))).toEqual({x: 156, y: 256});
    expect(contestantPose(0.5, 0).walk).toBe(0);
    expect(contestantPose(4.3, 0).gone).toBe(true);
    expect(contestantPose(2.5, 3).gone).toBe(true);
  });

  it('scales big screens by whole pixels and small ones to fit', () => {
    const L = stageLayout(1920, 1080);
    expect(stageZoom(3840, 2160, L)).toBe(7);
    expect(stageZoom(1920, 1080, L)).toBeCloseTo(3.857, 2);
  });

  it('chases the bulbs only with effects on', () => {
    const lit = (t: number, fx: boolean) => [0, 24, 48, 72].map(x => bulbLit(t, x, fx));
    expect(lit(0, true)).toEqual([false, true, true, true]);
    expect(lit(1 / 6 + 0.001, true)).toEqual([true, true, true, false]);
    expect(lit(1 / 6 + 0.001, false)).toEqual(lit(0, false));
  });
});
