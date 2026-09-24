import {describe, expect, it} from 'vitest';
import {Camera} from './camera.ts';

const safe = {t: 0, r: 0, b: 0, l: 0};

describe('camera', () => {
  it('defaults to the full arena in landscape and the close view in portrait, remembered per shape', () => {
    const cam = new Camera();
    cam.resize(1280, 720, 1, safe);
    expect(cam.mode()).toBe('all');
    cam.resize(390, 844, 1, safe);
    expect(cam.mode()).toBe('near');
    expect(cam.toggle()).toBe('all');
    cam.resize(1280, 720, 1, safe);
    expect(cam.mode()).toBe('all');
    expect(cam.choice).toEqual({portrait: 'all', landscape: null});
  });

  it('turns the full arena a quarter turn to fit a tall screen, and maps points both ways', () => {
    const cam = new Camera();
    cam.resize(390, 844, 1, safe);
    cam.toggle();
    cam.update(0, {x: 480, y: 280}, true);
    expect(cam.view.rotation).toBeCloseTo(Math.PI / 2);
    const s = cam.worldToScreen(100, 50), back = cam.screenToWorld(s.x, s.y);
    expect(back.x).toBeCloseTo(100);
    expect(back.y).toBeCloseTo(50);
    // The arena's north edge is on the right of a turned screen: "up stays up" for movement.
    expect(cam.worldToScreen(480, 20).x).toBeGreaterThan(cam.worldToScreen(480, 540).x);
  });

  it('draws lower-on-screen actors later in either orientation', () => {
    const cam = new Camera();
    cam.resize(1280, 720, 1, safe);
    cam.update(0, null, true);
    expect(cam.depth(0, 300)).toBeGreaterThan(cam.depth(900, 100));
    cam.resize(390, 844, 1, safe);
    cam.choice.portrait = 'all';
    cam.update(0, null, true);
    expect(cam.depth(900, 100)).toBeGreaterThan(cam.depth(100, 100));
  });

  it('the close view follows the player but never shows past the arena edge', () => {
    const cam = new Camera();
    cam.resize(390, 844, 1, safe);
    cam.update(0, {x: 20, y: 20}, true);
    const corner = cam.worldToScreen(0, 0);
    expect(corner.x).toBeLessThanOrEqual(0.001);
    expect(corner.y).toBeLessThanOrEqual(0.001);
  });

  it('keeps the local player on screen during the one-second turn', () => {
    const cam = new Camera();
    cam.resize(390, 844, 1, safe);
    cam.update(0, {x: 900, y: 500}, true);
    cam.toggle();
    for (const now of [100, 300, 500, 700, 900]) {
      cam.update(now, {x: 900, y: 500}, false);
      const at = cam.worldToScreen(900, 500);
      expect(at.x).toBeGreaterThanOrEqual(0);
      expect(at.x).toBeLessThanOrEqual(390);
      expect(at.y).toBeGreaterThanOrEqual(0);
      expect(at.y).toBeLessThanOrEqual(844);
    }
  });

  it('shows the whole arena centred when there is nobody to follow, whatever the close-view insets', () => {
    const cam = new Camera();
    cam.resize(390, 844, 1, {t: 60, r: 0, b: 30, l: 0});
    expect(cam.mode()).toBe('near');
    cam.update(0, null, true);
    expect(cam.view.cx).toBeCloseTo(195);
    expect(cam.view.cy).toBeCloseTo(422);
  });

  it('adds the shake as a screen offset, the same at any zoom', () => {
    const calls: string[] = [];
    const g = {setTransform: () => calls.push('set'), translate: (x: number, y: number) => calls.push(`t${x},${y}`),
      rotate: () => undefined, scale: () => undefined} as unknown as CanvasRenderingContext2D;
    const cam = new Camera();
    cam.resize(960, 560, 1, safe);
    cam.update(0, null, true);
    cam.applyTransform(g, 3, -2);
    expect(calls[1]).toBe(`t${cam.view.cx + 3},${cam.view.cy - 2}`);
  });
});
