import {describe, expect, it} from 'vitest';
import {Camera} from '../camera/camera.ts';
import {textWidth} from '../sprites/pixel-kit.ts';
import {floaterArea} from './fx-draw.ts';
import {countedText, FLOAT_RULES, placeFloaters, type Floater, type FloaterView,
  type ScreenBox} from './floater-rules.ts';
import {FxLayer} from './fx-layer.ts';

const FLAT: FloaterView = {scale: 1, box: {l: -1e4, t: -1e4, r: 1e4, b: 1e4}, toScreen: (x, y) => ({x, y})};
const NONE = {t: 0, r: 0, b: 0, l: 0};

// A camera on a w x h screen, in the full view ('all') or the close view following (480, 280).
function cameraView(w: number, h: number, mode: 'all' | 'near'): FloaterView {
  const cam = new Camera();
  cam.resize(w, h, 1, NONE);
  cam.choice = {portrait: mode, landscape: mode};
  cam.update(0, {x: 480, y: 280}, true);
  return {scale: cam.view.scale, ...floaterArea(cam.view), toScreen: (x, y) => cam.worldToScreen(x, y)};
}

// Each text's box on the screen, as placed this frame.
function screenBoxes(list: readonly Floater[], view: FloaterView) {
  const dx: number[] = [], dy: number[] = [];
  placeFloaters(list, view, dx, dy);
  return list.map((f, i) => {
    const at = view.toScreen(f.x, f.y), half = (textWidth(f.text, 1) + 1) * f.size * view.scale / 2;
    const x = at.x + (dx[i] as number) * view.scale, t = at.y + (dy[i] as number) * view.scale;
    return {l: x - half, r: x + half, t, b: t + 8 * f.size * view.scale};
  });
}
// Fully inside the view's box and clear of the HUD.
const inside = (b: ScreenBox, view: FloaterView) => b.l >= view.box.l - 1e-6 && b.r <= view.box.r + 1e-6 &&
  b.t >= view.box.t - 1e-6 && b.b <= view.box.b + 1e-6 &&
  (view.avoid ?? []).every(a => b.r <= a.l || b.l >= a.r || b.b <= a.t || b.t >= a.b);
const shown = (fx: FxLayer) => fx.floaters.filter(f => f.t > FLOAT_RULES.fade).map(f => f.text);

describe('floating text rules', () => {
  it("reads a text's one number and its kind", () => {
    expect(['$500', '$1,500', '$12,345,000'].map(countedText)).toEqual([{kind: '$#', value: 500},
      {kind: '$#', value: 1500}, {kind: '$#', value: 12345000}]);
    expect(['x5 CASH', 'COLOR TV  $2,500', 'SAVED $500'].map(t => countedText(t)?.kind)).toEqual(['x# CASH',
      'COLOR TV  $#', 'SAVED $#']);                        // three kinds, none of them plain money
    expect([countedText('SHIELD UP'), countedText('PHASE 2 OF 3')]).toEqual([null, null]);
  });

  it('a cash multiplier climbing at one spot shows only its biggest step', () => {
    const fx = new FxLayer();
    for (const [x, text] of [[400, 'x3 CASH'], [420, 'x4 CASH'], [410, 'x2 CASH']] as const) {
      fx.float(x, 300, text, '#ffd766', 2);
    }
    fx.float(430, 290, '$1,500', '#ffd766', 2);           // another kind: its own line
    expect(fx.floaters.map(f => f.text)).toEqual(['x4 CASH', '$1,500']);
  });

  it('a pile of money pickups at one spot shows one amount: the biggest', () => {
    const fx = new FxLayer();
    for (const [x, text] of [[400, '$500'], [430, '$1,500'], [410, '$500'], [380, '$1,500']] as const) {
      fx.float(x, 300, text, '#ffd766', 2);
    }
    expect(fx.floaters.map(f => f.text)).toEqual(['$1,500']);
    expect(fx.floaters[0]?.x).toBe(430);             // the bigger amount took the spot where it landed
    fx.float(700, 300, '$500', '#ffd766', 2);         // somewhere else: its own label
    expect(fx.floaters.map(f => f.text)).toEqual(['$1,500', '$500']);
  });

  it('a smaller amount or a repeated label keeps the one showing up a little longer instead of doubling it', () => {
    const fx = new FxLayer();
    fx.float(400, 300, '$1,500', '#ffd766', 2);
    fx.float(400, 330, 'SHIELD UP', '#6ef1d2', 1);
    fx.step(0.6);
    fx.float(420, 310, '$500', '#ffd766', 2);
    fx.float(390, 290, 'SHIELD UP', '#6ef1d2', 1);
    const {hold} = FLOAT_RULES;
    expect(fx.floaters.map(f => [f.text, f.t])).toEqual([['$1,500', hold], ['SHIELD UP', hold]]);
  });

  it('stacks at most three lines at one spot; older extras fade out fast', () => {
    const fx = new FxLayer();
    for (const text of ['X5 CASH', 'SHIELD UP', 'WIPE STORED', 'COLOR TV  $2,500', '$500']) {
      fx.float(480, 100, text, '#ffd766', 1);
    }
    expect(shown(fx)).toEqual(['WIPE STORED', 'COLOR TV  $2,500', '$500']);
    fx.step(FLOAT_RULES.fade + 0.01);
    expect(fx.floaters.map(f => f.text)).toEqual(['WIPE STORED', 'COLOR TV  $2,500', '$500']);
    const lifts = placeFloaters(fx.floaters, FLAT).map(y => Math.round(y + (fx.floaters[0]?.rise ?? 0)));
    expect(lifts).toEqual([-18, -9, 0]);           // three lines, each 8 units tall with a unit of air
  });

  it('two messages at one spot stack, the newer at the spot and the older lifted above it', () => {
    const fx = new FxLayer();
    fx.float(400, 300, 'SPREAD SHOT', '#ffd766', 1);
    fx.float(404, 300, 'X3 CASH', '#ffd766', 2);
    const [older, newer] = placeFloaters(fx.floaters, FLAT);
    expect(newer).toBe(0);
    expect(older).toBe(-(8 + 1));  // its own 8-unit line clears the newer text's top, with a unit of air
    fx.float(100, 100, '$500', '#ffd766', 1);           // far apart, nothing moves
    expect(placeFloaters(fx.floaters, FLAT)[2]).toBe(0);
  });

  it('keeps a message fully on screen at the edge of a close view (no "TANT DOWN")', () => {
    const view = cameraView(390, 844, 'near'), fx = new FxLayer();
    expect(view.toScreen(360, 280).x).toBeLessThan(20);   // the close view shows only part of the arena
    fx.float(360, 280, 'CONTESTANT DOWN', '#ff678d', 2);   // 270 pixels wide, anchored 15 from the left edge
    fx.float(470, 20, 'SCREEN WIPE!', '#6ef1d2', 2);       // above the top of the screen, where the HUD is
    const boxes = screenBoxes(fx.floaters, view);
    for (const b of boxes) expect(inside(b, view)).toBe(true);
    expect(boxes[0]?.l).toBeCloseTo(view.box.l);        // slid in to the left edge
    expect(boxes[1]?.t).toBeCloseTo(128 + view.scale);  // pulled down, just under the HUD's left column
  });

  it('keeps messages inside the turned portrait view: a text at the top wall slides in from the right edge', () => {
    const view = cameraView(390, 844, 'all'), fx = new FxLayer();
    expect(view.toScreen(480, 10).x).toBeGreaterThan(380);   // turned, the top wall is the screen's right edge
    fx.float(480, 10, 'CONTESTANT DOWN', '#ff678d', 2);
    fx.float(20, 280, 'X5 CASH', '#ffd766', 2);             // the left wall is the screen's top
    const boxes = screenBoxes(fx.floaters, view);
    for (const b of boxes) expect(inside(b, view)).toBe(true);
    expect(boxes[0]?.r).toBeCloseTo(view.box.r);
  });

  it('in the turned portrait view floaters still rise up the screen and stack along it', () => {
    const view = cameraView(390, 844, 'all'), fx = new FxLayer();
    fx.float(400, 300, 'SPREAD SHOT', '#ffd766', 1);
    fx.float(400, 200, 'X3 CASH', '#ffd766', 1);   // 100 apart in world y: side by side on the turned screen
    expect(placeFloaters(fx.floaters, view)).toEqual([0, 0]);
    fx.float(396, 300, 'WIPE', '#ffd766', 1);      // 4 apart in world x, the turned screen's up: covers the first
    const dy = placeFloaters(fx.floaters, view);
    expect(dy[0]).toBeCloseTo(-(9 + 4));
    expect(dy.slice(1)).toEqual([0, 0]);
    const before = screenBoxes(fx.floaters, view)[1]?.t ?? 0;
    fx.step(0.5);
    expect(screenBoxes(fx.floaters, view)[1]?.t).toBeCloseTo(before - 14 * view.scale);  // up the screen
  });

  it('a stack that would leave the top of the view goes below the newest text instead', () => {
    const fx = new FxLayer(), view: FloaterView = {...FLAT, box: {l: 0, t: 0, r: 960, b: 560}};
    fx.float(100, 0, 'SHIELD UP', '#6ef1d2', 1);
    fx.float(100, 0, 'X2 CASH', '#ffd766', 1);
    expect(placeFloaters(fx.floaters, view)).toEqual([9, 0]);
    const landscape = cameraView(1280, 720, 'all');
    fx.float(900, 20, 'INVULNERABILITY ENDED', '#ffd766', 2);   // under the pause and view buttons
    fx.float(480, 0, 'X5 CASH', '#ffd766', 2);   // off the top centre: pulled down past the show's banner strip
    const boxes = screenBoxes(fx.floaters, landscape);
    for (const b of boxes) expect(inside(b, landscape)).toBe(true);
    expect(boxes[2]?.t).toBeCloseTo(108 + landscape.scale);
    expect(boxes[3]?.t).toBeCloseTo(58 + landscape.scale);
  });
});
