// The keep's drawing primitives: filled outlines, the six-spoked rune, and stone walls in staggered bricks.
import {line, rect, type Ctx} from '../../../render/render-api.ts';
import type {GntRect} from '../gauntlet-state.ts';

export type Pts = readonly (readonly [number, number])[];

// A closed outline, filled and/or stroked.
export function gntPath(g: Ctx, pts: Pts, fill: string | null, stroke: string | null = null, width = 1): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
}

// A circle with six spokes and two crossed triangles, turned by `turn` radians.
export function gntRune(g: Ctx, x: number, y: number, r: number, color: string, turn = 0): void {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.strokeStyle = color;
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
    g.beginPath();
    g.moveTo(c * r * 0.65, s * r * 0.65);
    g.lineTo(c * r * 0.91, s * r * 0.91);
    g.stroke();
  }
  gntPath(g, [[0, -r * 0.59], [r * 0.5, r * 0.25], [-r * 0.5, r * 0.25]], null, color, 1.3);
  gntPath(g, [[0, r * 0.59], [r * 0.5, -r * 0.25], [-r * 0.5, -r * 0.25]], null, color, 1.3);
  g.restore();
}

// Stone blocks: a drop shadow, 32 x 16 bricks in staggered rows, a lit top edge and a dark base band.
export function gntStone(g: Ctx, w: GntRect, outer = false): void {
  const {x, y, w: width, h: height} = w;
  rect(g, x + 6, y + 8, width, height, '#060d0bc9');
  rect(g, x, y, width, height, '#202727');
  g.save();
  g.beginPath();
  g.rect(x, y, width, height);
  g.clip();
  for (let row = 0; row < Math.ceil(height / 16); row++) {
    for (let xx = x - (row % 2 ? 16 : 0); xx < x + width; xx += 32) {
      const top = y + row * 16;
      rect(g, xx + 1, top + 1, 30, 14, outer ? '#4b5045' : '#596050');
      rect(g, xx + 2, top + 2, 28, 2, outer ? '#767765' : '#8a8c70');
      rect(g, xx + 2, top + 13, 28, 2, '#303a32');
      line(g, xx + 30, top + 2, xx + 30, top + 13, '#363e33', 1);
    }
  }
  g.restore();
  line(g, x, y, x + width, y, '#adb19788', 1);
  rect(g, x, y + height - 5, width, 5, '#2a352e');
}

// Draw with a lower alpha, then put it back.
export function gntFaded(g: Ctx, alpha: number, paint: () => void): void {
  const before = g.globalAlpha;
  g.globalAlpha = before * alpha;
  paint();
  g.globalAlpha = before;
}
