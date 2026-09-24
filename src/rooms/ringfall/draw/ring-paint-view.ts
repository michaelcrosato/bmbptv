// Ringfall's drawing helpers: polygons, circles, arcs, labels, and the ten guns (legacy hDrawGun, 6159-6165).
// Presentation only: it reads the World and never writes it.
import type {Ctx, DrawInfo} from '../../../render/render-api.ts';
import {RING_ART, RING_GUNS} from '../ringfall.data.ts';
import type {RingGunId} from '../ringfall-state.ts';

export type RingPts = readonly (readonly [number, number])[];

export function rfPoly(g: Ctx, pts: RingPts, fill: string | null, stroke: string | null = null, width = 1): void {
  g.beginPath();
  pts.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
}
export function rfCircle(g: Ctx, x: number, y: number, r: number, color: string, width = 1): void {
  g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  g.strokeStyle = color; g.lineWidth = width; g.stroke();
}
export function rfDisc(g: Ctx, x: number, y: number, rx: number, ry: number, color: string): void {
  g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
  g.fillStyle = color; g.fill();
}
export function rfArc(g: Ctx, x: number, y: number, r: number, from: number, to: number, color: string, width: number):
  void {
  g.beginPath(); g.arc(x, y, r, from, to);
  g.strokeStyle = color; g.lineWidth = width; g.stroke();
}
export function rfBox(g: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  g.fillStyle = color; g.fillRect(x, y, w, h);
}
export function rfLine(g: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, width = 1): void {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
  g.strokeStyle = color; g.lineWidth = width; g.stroke();
}
// A label in the pixel font, screen-upright at a world point.
export function rfText(g: Ctx, d: DrawInfo, text: string, x: number, y: number, color: string, z = 1): void {
  d.upright(g, x, y, () => rfLabel(g, d, text, x, y, color, z));
}
// The same label in the current frame: inside an actor's frame, which is already screen-upright.
export function rfLabel(g: Ctx, d: DrawInfo, text: string, x: number, y: number, color: string, z = 1): void {
  d.kit.text(g, text, x, y - 3 * z, z, color, 'center');
}

// One gun, centred at (x, y) and turned by a (drawing units: the legacy sprite coordinates).
export function rfGun(g: Ctx, id: RingGunId, x: number, y: number, a: number, scale: number, glow: boolean): void {
  g.save();
  g.translate(x, y); g.rotate(a); g.scale(scale, scale);
  if (id === 'sword') {
    g.shadowColor = '#83dfff'; g.shadowBlur = glow ? 8 : 0;
    rfPoly(g, RING_ART.sword, '#bcefff', '#4cc9ff');
    g.shadowBlur = 0;
    rfBox(g, -4, -3, 11, 6, '#364e5d');
  } else if (id === 'needler') {
    rfPoly(g, RING_ART.needler, '#593c79', '#d29bf0');
    for (let i = 0; i < 5; i++) {
      rfPoly(g, [[-8 + i * 4, -5], [-10 + i * 4, -15 + Math.abs(i - 2) * 2], [-4 + i * 4, -6]], '#f4a8ec');
    }
  } else if (id === 'plasmaPistol' || id === 'plasmaRifle') {
    rfPoly(g, RING_ART.plasma, id === 'plasmaRifle' ? '#5793b5' : '#5b658f', '#a3dae5');
    rfBox(g, 8, -2, 10, 4, RING_GUNS[id].color);
  } else if (id === 'rocket') {
    rfBox(g, -13, -8, 31, 15, '#576b48'); rfBox(g, -13, -8, 31, 3, '#a4b787');
    rfBox(g, 8, -9, 14, 4, '#343e3f'); rfBox(g, 8, 6, 14, 4, '#343e3f'); rfBox(g, -5, -2, 15, 4, '#1c2929');
  } else rifle(g, id);
  g.restore();
}

function rifle(g: Ctx, id: RingGunId): void {
  const long = id === 'sniper' ? 43 : id === 'shotgun' ? 32 : 25;
  rfPoly(g, [[-12, -4], [12, -4], [12, -2], [long, -2], [long, 2], [10, 2], [7, 6], [-12, 5]], '#718075', '#c3cec0');
  rfBox(g, -4, -3, 11, 5, '#293534');
  if (id === 'sniper' || id === 'battle') { rfBox(g, -2, -7, 13, 4, '#172e30'); rfBox(g, 6, -7, 4, 2, '#85dcd2'); }
  if (id === 'magnum') rfBox(g, -8, 4, 6, 6, '#47534d');
}
