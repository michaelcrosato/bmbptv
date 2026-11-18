// Paint the Town's ground: the cream show floor (painted once at 2x), the ink layer (smooth blobs traced around the
// painted cells by marching squares, redrawn only when the paint changes), and the arena props: the TEAL CREW sign,
// the two ink crates, the three presses with their progress rings, and the mural stencils. Legacy inkFloor,
// inkContours, inkPaintLayer and inkDrawArena (game.js 1796-1840).
import {t as say, t, upper} from '../../../lang/lang-api.ts';
import {cachedLayer, type KitCtx, type KitDrawInfo} from '../../kit/kit-view.ts';
import {INK_LAYER, PAINT_LAYOUT, PAINT_TEXT} from '../paint.data.ts';
import type {PaintState} from '../town/paint-state.ts';
import {inkEllipse, inkPath, inkRound, inkStar, inkText} from './ink-shapes-view.ts';

const TAU = Math.PI * 2;
const G = PAINT_LAYOUT.grid;

export function drawInkFloor(g: KitCtx): void {
  g.save();
  g.imageSmoothingEnabled = true;
  g.drawImage(cachedLayer('paint-floor', 'v2', 960, 560, 2, paintFloor), 0, 0, 960, 560);
  g.restore();
}

function paintFloor(g: KitCtx): void {
  g.fillStyle = '#141b32';
  g.fillRect(0, 0, 960, 560);
  inkRound(g, 22, 33, 916, 493, 20, '#fff0c7', '#11182d', 5);
  inkPath(g, [31, 315, 360, 55, 595, 55, 30, 504], '#e0dccb', '');
  inkPath(g, [465, 512, 928, 142, 928, 322, 694, 512], '#e0dccb', '');
  for (const x of [34, 908]) {
    inkRound(g, x, 62, 18, 423, 6, '#ffda31');
    for (let y = 80; y < 475; y += 34) inkPath(g, [x, y, x + 18, y - 12, x + 18, y + 3, x, y + 15], '#151e36', '');
  }
  for (let i = 0; i < 12; i++) {
    inkRound(g, 70 + i * 70, 38, 36, 7, 3, i % 2 ? '#f438a6' : '#26d6cb', '');
    inkRound(g, 70 + i * 70, 515, 36, 7, 3, i % 2 ? '#26d6cb' : '#f438a6', '');
  }
  g.font = '20px Showtime, Impact, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = '#fff2cd';
  g.fillText(upper(t(PAINT_TEXT.title)), 250, 29, 300); // clear of the north door's gate, inside the view
}

// Marching squares over the cell centres: the closed outlines of one team's paint, in world units.
const CASES: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]],
  9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]],
};

function contours(paint: readonly number[], team: number): number[][][] {
  const on = (c: number, r: number) => c >= 0 && r >= 0 && c < G.cols && r < G.rows && paint[r * G.cols + c] === team;
  const segments: number[][][] = [], links = new Map<string, number[]>();
  for (let r = -1; r < G.rows; r++) {
    for (let c = -1; c < G.cols; c++) {
      const mask = (on(c, r) ? 1 : 0) | (on(c + 1, r) ? 2 : 0) | (on(c + 1, r + 1) ? 4 : 0) | (on(c, r + 1) ? 8 : 0);
      const pairs = CASES[mask];
      if (!pairs) continue;
      const pts = [[c + 0.5, r], [c + 1, r + 0.5], [c + 0.5, r + 1], [c, r + 0.5]]
        .map(([cx, cy]) => [G.left + ((cx as number) + 0.5) * G.cell, G.top + ((cy as number) + 0.5) * G.cell]);
      for (const [a, b] of pairs) {
        const seg = [pts[a] as number[], pts[b] as number[]], index = segments.length;
        segments.push(seg);
        for (const q of seg) { const key = q.join(','); links.set(key, [...(links.get(key) ?? []), index]); }
      }
    }
  }
  return joinLoops(segments, links);
}

function joinLoops(segments: number[][][], links: Map<string, number[]>): number[][][] {
  const used = new Set<number>(), loops: number[][][] = [];
  for (let start = 0; start < segments.length; start++) {
    if (used.has(start)) continue;
    const first = segments[start] as number[][], pts = [first[0] as number[]];
    let i = start, at = first[0] as number[];
    while (!used.has(i)) {
      used.add(i);
      const [a, b] = segments[i] as number[][];
      at = (a as number[])[0] === at[0] && (a as number[])[1] === at[1] ? b as number[] : a as number[];
      pts.push(at);
      const next = (links.get(at.join(',')) ?? []).find(k => !used.has(k));
      if (next === undefined) break;
      i = next;
    }
    if (pts.length > 3) { pts.pop(); loops.push(pts); }
  }
  return loops;
}

// The ink layer: one reused 2x canvas, repainted when the paint changes.
let layer: {canvas: HTMLCanvasElement; key: string} | null = null;

export function drawInkLayer(g: KitCtx, st: PaintState): void {
  const key = st.paint.join('');
  if (!layer) {
    const canvas = document.createElement('canvas');
    canvas.width = 960 * INK_LAYER.scale;
    canvas.height = 560 * INK_LAYER.scale;
    layer = {canvas, key: ''};
  }
  if (layer.key !== key) { paintLayer(layer.canvas.getContext('2d') as KitCtx, st.paint); layer.key = key; }
  g.save();
  g.imageSmoothingEnabled = true;
  g.drawImage(layer.canvas, 0, 0, 960, 560);
  g.restore();
}

function paintLayer(g: KitCtx, paint: readonly number[]): void {
  const [cx, cy, cw, ch, cr] = INK_LAYER.clip;
  g.setTransform(INK_LAYER.scale, 0, 0, INK_LAYER.scale, 0, 0);
  g.clearRect(0, 0, 960, 560);
  g.save();
  g.beginPath();
  g.roundRect(cx, cy, cw, ch, cr);
  g.clip();
  for (const team of [1, 2]) {
    g.beginPath();
    for (const pts of contours(paint, team)) {
      const end = pts[pts.length - 1] as number[], p0 = pts[0] as number[];
      g.moveTo(((end[0] as number) + (p0[0] as number)) / 2, ((end[1] as number) + (p0[1] as number)) / 2);
      pts.forEach((p, i) => {
        const n = pts[(i + 1) % pts.length] as number[];
        g.quadraticCurveTo(p[0] as number, p[1] as number, ((p[0] as number) + (n[0] as number)) / 2,
          ((p[1] as number) + (n[1] as number)) / 2);
      });
      g.closePath();
    }
    g.fillStyle = INK_LAYER.fill[team] as string;
    g.fill('evenodd');
    g.strokeStyle = INK_LAYER.stroke[team] as string;
    g.lineWidth = 2.5;
    g.stroke();
  }
  paint.forEach((team, i) => {
    if (!team || i % 11) return;
    const x = G.left + (i % G.cols + 0.5) * G.cell, y = G.top + (Math.floor(i / G.cols) + 0.5) * G.cell;
    g.fillStyle = INK_LAYER.gloss[team] as string;
    g.beginPath();
    g.ellipse(x - 3, y - 5, 7, 2.2, -0.35, 0, TAU);
    g.fill();
  });
  g.restore();
}

// The sign (until the boss arrives), crates, presses and murals.
export function drawInkArena(g: KitCtx, st: PaintState, d: KitDrawInfo): void {
  if (st.stage === 'intro' || st.stage === 'objective') {
    inkRound(g, 364, 53, 232, 32, 8, '#203edb');
    d.upright(g, 480, 76, () => inkText(g, t(PAINT_TEXT.sign), 480, 76, 17, '#fff0ca'));
  }
  for (const [x, y, w, h] of PAINT_LAYOUT.crates) {
    inkRound(g, x - w / 2 + 4, y - h / 2 + 7, w, h, 7, '#141b3244', '');
    inkRound(g, x - w / 2, y - h / 2, w, h, 6, '#244cda');
    const l = x - w / 2, r = x + w / 2, t = y - h / 2;
    inkPath(g, [l, t, r, t, r - 8, t + 15, l + 7, t + 15], '#708aff');
    inkRound(g, x - 16, y - 12, 32, 28, 4, '#ffdc35');
    const ink = say(PAINT_TEXT.crate);
    d.upright(g, x, y + 6, () => inkText(g, ink, x, y + 6, 18, '#15223a'));
  }
  st.presses.forEach((p, i) => {
    inkEllipse(g, p.x + 4, p.y + 8, 49, 40, '#13193040', '');
    inkEllipse(g, p.x, p.y, 47, 43, p.done ? '#fff19f' : '#f7f1d9', '#151a31', 5);
    inkEllipse(g, p.x, p.y, 36, 32, p.done ? '#28d7bd' : '#e736a0', '#141a32', 3);
    g.strokeStyle = '#ffdb39';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(p.x, p.y, 43, -Math.PI / 2, -Math.PI / 2 + TAU * p.progress);
    g.stroke();
    d.upright(g, p.x, p.y, () => {
      inkText(g, p.done ? t('room.paint.view.press_done') : String(i + 1).padStart(2, '0'), p.x, p.y + 9, 25,
        '#fff6d2');
      inkText(g, t(p.done ? 'room.paint.view.claimed' : 'room.paint.view.press_hold'), p.x, p.y + 61, 13, '#1c2740');
    });
  });
  st.murals.forEach((m, i) => {
    g.save();
    g.globalAlpha = m.done ? 1 : 0.35;
    inkStar(g, m.x, m.y, 15, m.done ? '#fff6b2' : '#273956');
    g.restore();
    if (m.done) d.upright(g, m.x, m.y + 26, () => inkText(g, t('room.paint.view.mural', {n: i + 1}), m.x, m.y + 26, 10,
      '#1d3450'));
  });
}
