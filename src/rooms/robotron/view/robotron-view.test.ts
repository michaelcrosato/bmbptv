import {describe, expect, it} from 'vitest';
import type {World} from '../../../sim/sim-api.ts';
import {ROBOTRON_VIEW} from './robotron-scene-view.ts';
import {newRobotronState} from '../play/robotron-state.ts';

// The drawing types, taken from the view itself (room tests don't import the renderer).
type Overlay = Parameters<NonNullable<typeof ROBOTRON_VIEW.overlay>>;
type Ctx = Overlay[0];
type DrawInfo = Overlay[2];

// A canvas stand-in that keeps every filled rectangle.
function stubCtx(): {g: Ctx; rects: number[][]} {
  const rects: number[][] = [];
  const g = new Proxy({}, {
    get: (_t, key) => key === 'fillRect' ? (...a: number[]) => { rects.push(a); } : () => undefined,
    set: () => true,
  }) as unknown as Ctx;
  return {g, rects};
}

function info(w: number, h: number): DrawInfo {
  return {t: 1, dt: 1 / 60, effects: true, glow: true, localPid: 0, coop: false,
    view: {w, h, rotation: 0, scale: 1, safe: {t: 0, r: 0, b: 0, l: 0}}} as unknown as DrawInfo;
}

describe('the Robotron view', () => {
  it('keeps the rescue-window panel out of the middle of the screen, where the close view keeps you', () => {
    const room = {...newRobotronState(1), stage: 'rescue' as const, breakT: 4.2};
    const w = {circuit: {current: 'robotron'}, room} as unknown as World;
    for (const [vw, vh] of [[1280, 760], [390, 844], [844, 390]] as const) {
      const {g, rects} = stubCtx();
      ROBOTRON_VIEW.overlay?.(g, w, info(vw, vh));
      expect(rects.length).toBeGreaterThan(50);
      for (const [, y = 0, , h = 0] of rects) expect(y > vh / 2 + 24 || y + h < vh / 2 - 24).toBe(true);
    }
  });
});
