// TILT's table props, under the actors: the marquee and display, target banks, bumpers (lit by their bursts),
// return flippers, the drain and the serve ring.
import {t as say} from '../../../lang/lang-api.ts';
import {ellipse, fittedText, line, pxText, rect, ring, type Ctx, type DrawInfo} from '../../../render/render-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {TILT_BANK_LABELS, TILT_BUMPERS, TILT_COLORS, TILT_TARGETS} from '../tilt.data.ts';
import type {TiltState} from '../tilt-state.ts';
import {drawTiltDisplay, drawTiltMarquee, tiltMetal, tiltOfWorld} from './table-paint-view.ts';

const B = {l: 12, r: 948, t: 22, b: 538}, flash = [0, 0, 0];

// A bumper burst lights its bumper for 0.2 s.
export function lightTiltBumper(i: number): void {
  if (i >= 0 && i < 3) flash[i] = 0.2;
}

function drawTargets(g: Ctx, t: TiltState, d: DrawInfo): void {
  TILT_TARGETS.forEach((s, i) => {
    const down = t.targets[i], color = TILT_COLORS[s.bank];
    ellipse(g, s.x, s.y + 5, 22, 18, '#03131e66');
    rect(g, s.x - 17, s.y - 17, 34, 34, down ? '#13292c' : '#9a926e');
    rect(g, s.x - 14, s.y - 15, 28, 29, down ? '#1e433e' : color);
    if (down) ring(g, s.x, s.y, 20, color, 1);
    d.upright(g, s.x, s.y, () => {
      if (!down) { pxText(g, s.l, s.x, s.y - 7, 2, '#1b3237', 'center', false); return; }
      g.strokeStyle = '#6aab94'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(s.x - 7, s.y); g.lineTo(s.x - 2, s.y + 6); g.lineTo(s.x + 8, s.y - 6); g.stroke();
    });
  });
  TILT_BANK_LABELS.forEach((b, i) => {
    const name = say(`room.tilt.view.bank_${i}`);
    d.upright(g, b.x, b.y, () => pxText(g, name, b.x, b.y - 4, 1, TILT_COLORS[i] as string, 'center'));
  });
}


// Bumper labels show what a hit pays now: doubled by the CASH bank and again in multiball.
function drawBumpers(g: Ctx, t: TiltState, d: DrawInfo): void {
  const mult = (t.banks[1] ? 2 : 1) * (t.stage === 'multiball' ? 2 : 1);
  TILT_BUMPERS.forEach((s, i) => {
    const lit = flash[i] as number > 0, color = TILT_COLORS[i], r = 28;
    ellipse(g, s.x + 3, s.y + 8, 36, 31, '#020c15aa');
    g.save();
    g.shadowColor = color; g.shadowBlur = d.glow && lit ? 26 : 0;
    ellipse(g, s.x, s.y, r + 5, r + 5, '#a9b6a5'); ellipse(g, s.x, s.y, r + 2, r + 2, '#253e44');
    ellipse(g, s.x, s.y, r - 1, r - 1, lit ? '#fff4c7' : t.lockT > 0 ? '#53544d' : color);
    g.restore();
    ellipse(g, s.x, s.y, r - 7, r - 7, '#19353b');
    ring(g, s.x, s.y, r - 10, color, 1);
    const label = String((i + 1) * 100 * mult);
    d.upright(g, s.x, s.y, () => pxText(g, label, s.x, s.y - 4, 1.3, lit ? '#ffffff' : color, 'center'));
    if (!lit) return;
    g.globalAlpha = Math.min(1, (flash[i] as number) * 4);
    ring(g, s.x, s.y, r + 8 + (1 - (flash[i] as number) / 0.2) * 20, color, 2);
    g.globalAlpha = 1;
  });
}


// Return flippers, drawn at their collision length (legacy drew them 10% longer than they collide).
function drawFlippers(g: Ctx, t: TiltState): void {
  const k = 108 / 119, locked = t.lockT > 0;
  for (const side of [-1, 1]) {
    g.save();
    g.translate(480 + side * 163, B.b - 42);
    g.rotate(side * (t.flipper > 0 ? 0.5 : -0.1));
    const poly = (pts: number[][], color: string) => {
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(-side * (x as number) * k, y as number)
        : g.moveTo(-side * (x as number) * k, y as number)));
      g.closePath(); g.fillStyle = color; g.fill();
    };
    poly([[0, -12], [102, -7], [119, 0], [102, 7], [0, 12]], '#142229');
    poly([[0, -9], [99, -5], [111, 0], [99, 5], [0, 9]], locked ? '#73675d' : '#d4d4b4');
    line(g, 0, -5, -side * 99 * k, -2, '#f2bf7a', 2);
    tiltMetal(g, 0, 0, 7);
    g.restore();
  }
}


// The drain's sign stands either side of the south door, which is drawn over the drain (x 429-531) and so over the
// middle of the lane: each half is centred on its side and shrinks to its width in any language.
export const RETURN_SIGNS = [
  {id: 'room.tilt.view.return', x: 300, width: 180}, {id: 'room.tilt.view.safe', x: 660, width: 180},
] as const;

export function drawTiltBelow(g: Ctx, w: World, d: DrawInfo): void {
  const t = tiltOfWorld(w);
  if (!t) return;
  for (let i = 0; i < 3; i++) flash[i] = Math.max(0, (flash[i] as number) - d.dt);
  drawTiltMarquee(g, t, d);
  drawTiltDisplay(g, w, t, d);
  drawTargets(g, t, d);
  drawBumpers(g, t, d);
  drawFlippers(g, t);
  rect(g, 429, B.b - 4, 102, 17, '#050d16');
  for (let i = 0; i < 9; i++) line(g, 434 + i * 11, B.b - 2, 434 + i * 11, B.b + 10, '#435359');
  for (const s of RETURN_SIGNS) {
    d.upright(g, s.x, 525, () => fittedText(g, say(s.id), s.x, 521, s.width, 1, '#adbea9', 'center'));
  }
  if (t.stage === 'clear') return;
  g.globalAlpha = 0.35; ring(g, 480, 412, 17, '#9ad9ca', 1); g.globalAlpha = 1;
}
