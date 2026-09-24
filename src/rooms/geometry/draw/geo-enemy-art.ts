// Drawing Wars of Geometry enemies as neon vector shapes (presentation only): spawn-in rings, motion trails, snake
// chains, spinning squares, repulsor shields drawn at their true blocking cone, and black holes that look asleep
// until shot. Legacy: drawGeoEnemy 752-777, geoPath/geoStroke/geoCircle 713-718.
import {acos, atan2, clamp, cos, sin, TAU} from '../../../core/core-api.ts';
import type {Enemy} from '../../../sim/sim-api.ts';
import {GEO_ART, GEO_COLORS, GEO_LINK_SHAPE, GEO_SHAPES, type GeoType} from '../geometry.data.ts';
import type {GeoEnemy} from '../geometry-state.ts';
import {geoRing} from './geo-particles.ts';

type Pt = readonly [number, number];
const SHIELD_CONE = acos(0.38); // the shield blocks shots within this angle of its heading (sim: cos >= .38)

export function geoPath(g: CanvasRenderingContext2D, pts: readonly Pt[], x = 0, y = 0, r = 1, angle = 0,
  close = true): void {
  const c = cos(angle), s = sin(angle);
  g.beginPath();
  pts.forEach((p, i) => {
    const px = x + (p[0] * c - p[1] * s) * r, py = y + (p[0] * s + p[1] * c) * r;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  });
  if (close) g.closePath();
}

// A neon stroke: the colour, then a thin white-hot core along it.
export function geoNeon(g: CanvasRenderingContext2D, color: string, width = 1.6, core = true): void {
  g.strokeStyle = color; g.lineWidth = width; g.stroke();
  if (!core) return;
  const a = g.globalAlpha;
  g.strokeStyle = GEO_ART.white; g.lineWidth = 0.48; g.globalAlpha = a * 0.62; g.stroke();
  g.globalAlpha = a;
}

// The angle a body is drawn at: snakes and repulsors face their heading, diamonds wobble (on the simulation clock,
// like the burst that replaces them), the rest spin.
export function geoViewAngle(e: Enemy, part: GeoEnemy, time: number): number {
  if (e.type === 'geoSnake' || e.type === 'geoRepulsor') return e.heading;
  if (e.type === 'geoDiamond') return sin(time * 1.8 + e.seed) * 0.12;
  return part.age * (e.type === 'geoWander' ? 1.8 : e.type === 'geoWeaver' ? 0.8 : 2.4) + e.seed;
}

// time: presentation seconds (spins and pulses); simT: the World's clock (the diamond's wobble).
export function drawGeoEnemy(g: CanvasRenderingContext2D, e: Enemy, part: GeoEnemy, time: number,
  trail: readonly Pt[], simT: number): void {
  const type = e.type as GeoType, col = GEO_COLORS[type];
  const alpha = e.spawn > 0 ? clamp(1 - e.spawn / 0.95, 0.1, 1) : part.grace > 0 ? 0.6 : 1;
  if (e.spawn > 0) {
    g.globalAlpha = 0.6; geoRing(g, e.x, e.y, 12 + e.spawn * 35, col, 1);
    g.globalAlpha = 0.35; geoRing(g, e.x, e.y, 8 + e.spawn * 20, col, 0.7);
  }
  if (type === 'geoBlackhole') drawHole(g, e, part, time, alpha);
  else drawBody(g, e, part, geoViewAngle(e, part, simT), alpha, trail);
  g.globalAlpha = 1;
}

function drawBody(g: CanvasRenderingContext2D, e: Enemy, part: GeoEnemy, a: number, alpha: number,
  trail: readonly Pt[]): void {
  const type = e.type as GeoType, col = GEO_COLORS[type];
  if (trail.length > 1 && !part.tail.length) {
    g.globalAlpha = alpha * 0.23; geoPath(g, trail, 0, 0, 1, 0, false); g.strokeStyle = col; g.lineWidth = 1.5;
    g.stroke();
  }
  if (part.tail.length) drawTail(g, e, part.tail, col, alpha);
  g.globalAlpha = alpha;
  geoPath(g, GEO_SHAPES[type], e.x, e.y, e.r, a);
  g.fillStyle = col; g.globalAlpha = alpha * 0.045; g.fill();
  g.globalAlpha = alpha; geoNeon(g, e.hit > 0 ? '#ffffff' : col, 1.85);
  if (type === 'geoSpinner') {
    g.globalAlpha = alpha * 0.7; geoPath(g, GEO_SHAPES[type], e.x, e.y, e.r * 0.53, -a); geoNeon(g, col, 1, false);
  } else if (type === 'geoRepulsor') drawShield(g, e, part, a, col, alpha);
  else if (type === 'geoWeaver') {
    g.globalAlpha = alpha * 0.65;
    const c = cos(a), s = sin(a);
    g.beginPath();
    for (const off of [-1, 1]) {
      const ox = off * e.r * 0.6, y0 = -e.r * 0.55, y1 = e.r * 0.55;
      g.moveTo(e.x + ox * c - y0 * s, e.y + ox * s + y0 * c); g.lineTo(e.x + ox * c - y1 * s, e.y + ox * s + y1 * c);
    }
    g.strokeStyle = col; g.lineWidth = 0.6; g.stroke();
  }
}

function drawTail(g: CanvasRenderingContext2D, e: Enemy, tail: readonly number[], col: string, alpha: number): void {
  g.globalAlpha = alpha * 0.35;
  g.beginPath(); g.moveTo(e.x, e.y);
  for (let i = 0; i < tail.length; i += 2) g.lineTo(tail[i] as number, tail[i + 1] as number);
  g.strokeStyle = col; g.lineWidth = 3; g.stroke();
  for (let i = 0; i < tail.length; i += 2) {
    const k = i / 2, x = tail[i] as number, y = tail[i + 1] as number;
    const px = i ? tail[i - 2] as number : e.x, py = i ? tail[i - 1] as number : e.y;
    const angle = Math.abs(px - x) + Math.abs(py - y) > 0.01 ? atan2(py - y, px - x) : e.heading;
    g.globalAlpha = alpha * Math.max(0.1, 1 - k * 0.047);
    geoPath(g, GEO_LINK_SHAPE, x, y, Math.max(0.6, 4.6 - k * 0.2), angle);
    geoNeon(g, col, 1.2, false);
  }
}

// The shield arc covers the real blocking cone; it drops while the repulsor warns and charges.
function drawShield(g: CanvasRenderingContext2D, e: Enemy, part: GeoEnemy, a: number, col: string,
  alpha: number): void {
  const up = e.tell <= 0 && part.dash <= 0;
  if (up) {
    g.globalAlpha = alpha; g.beginPath(); g.arc(e.x, e.y, e.r + 4, a - SHIELD_CONE, a + SHIELD_CONE);
    g.strokeStyle = col; g.lineWidth = 2; g.stroke();
  }
  g.globalAlpha = alpha;
  geoPath(g, GEO_SHAPES.geoRepulsor, e.x - cos(a) * 7, e.y - sin(a) * 7, e.r * 0.77, a);
  geoNeon(g, col, 1.4, false);
  if (e.tell > 0) {
    g.globalAlpha = 0.35 * alpha; g.setLineDash([5, 8]);
    g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x + cos(a) * 140, e.y + sin(a) * 140);
    g.strokeStyle = col; g.lineWidth = 1.2; g.stroke(); g.setLineDash([]);
  }
}

// Asleep: dim, slow and ringed with a dashed line. Awake: bright, fast, pulsing, brighter the more it has eaten.
function drawHole(g: CanvasRenderingContext2D, e: Enemy, part: GeoEnemy, time: number, alpha: number): void {
  const active = part.active, r = e.r, col = GEO_COLORS.geoBlackhole, full = Math.min(1, part.eat / 14);
  g.globalAlpha = alpha * (active ? 0.95 : 0.48); geoRing(g, e.x, e.y, r + 5, col, 2);
  for (let i = 0; i < 3; i++) {
    g.save(); g.translate(e.x, e.y); g.rotate(time * (active ? 2.4 + full * 2 : 0.65) + i * TAU / 3);
    g.beginPath(); g.ellipse(0, 0, r + 10, r * 0.72, 0.35, 0.1, Math.PI * 1.4);
    g.strokeStyle = active ? GEO_ART.holeActive : col; g.lineWidth = 1.1; g.stroke(); g.restore();
  }
  if (active) {
    g.globalAlpha = alpha * (0.35 + full * 0.4);
    geoRing(g, e.x, e.y, r + 18 + sin(time * (5 + full * 6)) * 3, GEO_ART.holePulse, 1 + full);
  } else {
    g.globalAlpha = alpha * 0.4; g.setLineDash([3, 6]);
    geoRing(g, e.x, e.y, r + 16, col, 1); g.setLineDash([]);
  }
  g.globalAlpha = alpha; g.fillStyle = GEO_ART.holeCore;
  g.beginPath(); g.arc(e.x, e.y, r * 0.83, 0, TAU); g.fill();
  geoRing(g, e.x, e.y, r * 0.88, GEO_ART.holeRim, 0.7);
  if (e.hp < e.maxHp) {
    g.globalAlpha = alpha * 0.8; g.beginPath();
    g.arc(e.x, e.y, r + 27, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, e.hp) / e.maxHp);
    g.strokeStyle = GEO_ART.holeHealth; g.lineWidth = 1.2; g.stroke();
  }
}
