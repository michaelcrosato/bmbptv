// TILT's actors and top layer: the Tilt Engine and the table's small enemies (drawn in the renderer's upright
// frame), steel balls with trails, aim preview and hold countdown, and the seeded particle bursts.
import {t as say} from '../../../lang/lang-api.ts';
import {dashedLine, ellipse, line, pxText, rect, ring, type Ctx, type DrawInfo} from '../../../render/render-api.ts';
import {PresentationRng} from '../../../core/core-api.ts';
import type {Enemy, FxEvent, World} from '../../../sim/sim-api.ts';
import {TILT_BALL_R, TILT_ENGINE, type TiltBall, type TiltEnemy, type TiltState} from '../tilt-state.ts';
import {tiltMetal, tiltOfWorld} from './table-paint-view.ts';
import {lightTiltBumper} from './table-props-view.ts';

const TAU = Math.PI * 2;
interface Bit {
  x: number; y: number; vx: number; vy: number; t: number; a: number; spin: number; size: number; color: string;
}
const bits: Bit[] = [], trails: Record<number, [number, number][]> = {};

function drawEngine(g: Ctx, e: Enemy, er: TiltEnemy, d: DrawInfo): void {
  const {x, y} = e;
  ellipse(g, x, y + 15, 66, 44, '#020c15aa');
  g.save();
  g.translate(x, y);
  if (er.phase === 3 && d.effects) g.rotate(Math.sin(d.t * 8) * 0.025);
  for (let i = 0; i < 12; i++) {
    g.save(); g.rotate(i * TAU / 12); rect(g, 39, -7, 14, 14, '#97835f'); rect(g, 45, -6, 8, 2, '#d2bc8a'); g.restore();
  }
  ellipse(g, 0, 0, 47, 47, '#5e6155'); ellipse(g, 0, 0, 40, 40, '#091e26'); ring(g, 0, 0, 43, '#d0ba84', 2);
  if (er.open) {
    g.save(); g.shadowColor = '#91ead9'; g.shadowBlur = d.glow ? 22 : 0;
    ellipse(g, 0, 0, 25, 25, '#81f0d1'); g.restore();
    ellipse(g, 0, 0, 15, 15, '#f8f1c6');
    for (let i = 0; i < 4; i++) {
      g.save(); g.rotate(i * Math.PI / 2 + er.age); rect(g, 16, -3, 8, 6, '#163f42'); g.restore();
    }
  } else {
    // Half a second before the shutters open, the core glows through them.
    if (er.warm) {
      g.globalAlpha = 0.45 + 0.3 * Math.sin(d.t * 30); ellipse(g, 0, 0, 30, 30, '#81f0d1'); g.globalAlpha = 1;
    }
    for (let i = -2; i <= 2; i++) {
      rect(g, -31, i * 10 - 4, 62, 9, '#6f7665'); rect(g, -29, i * 10 - 4, 58, 2, '#b6b499');
    }
    rect(g, -25, -5, 18, 6, '#ed7874'); rect(g, 7, -5, 18, 6, '#ed7874');
  }
  if (e.hit > 0) { g.globalAlpha = 0.5; ellipse(g, 0, 0, 47, 47, '#ffffff'); g.globalAlpha = 1; }
  g.restore();
  const label = say(er.pause > 0 ? 'room.tilt.view.core_break' : er.open ? 'room.tilt.view.core_open'
    : 'room.tilt.view.core_armored');
  pxText(g, label, x, y + 62, 1, er.open ? '#88f2d5' : '#efa593', 'center');
}


const BODY: Record<string, string> = {tMite: '#e3bf78', tSentry: '#e69686', tThief: '#c294e3'};

// Table enemies are drawn in the renderer's upright frame; studio raiders use the shared look.
export function drawTiltEnemy(g: Ctx, e: Enemy, _w: World, d: DrawInfo): boolean {
  const er = e.room as TiltEnemy | null, body = BODY[e.type];
  if (!er || (!body && e.type !== TILT_ENGINE)) return false;
  if (e.spawn > 0) g.globalAlpha = Math.min(1, Math.max(0.25, 1 - e.spawn / 1.1));
  if (e.type === TILT_ENGINE) drawEngine(g, e, er, d);
  else {
    ellipse(g, e.x, e.y + 8, 16, 9, '#03111999');
    const color = e.hit > 0 ? '#ffffff' : body as string;
    g.save(); g.translate(e.x, e.y); g.rotate(er.age * (e.type === 'tMite' ? 1.9 : 0.6));
    for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); rect(g, 9, -2, 8, 4, '#b1b6a0'); g.restore(); }
    ellipse(g, 0, 0, e.r, e.r, '#3e4e4e'); ring(g, 0, 0, e.r - 2, color, 2);
    rect(g, -7, -4, 14, 8, color); rect(g, -5, -2, 3, 3, '#10222a'); rect(g, 2, -2, 3, 3, '#10222a');
    g.restore();
    if (er.carry) tiltMetal(g, e.x, e.y - 20, 7);
  }
  g.globalAlpha = 1;
  return true;
}

function drawBall(g: Ctx, t: TiltState, b: TiltBall, d: DrawInfo): void {
  const trail = trails[b.id] ?? (trails[b.id] = []), last = trail[trail.length - 1];
  if (last && Math.hypot(last[0] - b.x, last[1] - b.y) > 80) trail.length = 0; // a new run or a teleport
  trail.push([b.x, b.y]);
  if (trail.length > 12) trail.shift();
  if (d.effects && t.trails && b.held < 0) {
    for (let i = 1; i < trail.length; i++) {
      const [x0, y0] = trail[i - 1] as [number, number], [x1, y1] = trail[i] as [number, number];
      g.globalAlpha = i / trail.length * 0.33;
      line(g, x0, y0, x1, y1, b.charge >= 1 ? '#fbe1a7' : '#8be7d6', TILT_BALL_R * i / trail.length * 1.2);
    }
    g.globalAlpha = 1;
  }
  ellipse(g, b.x + 3, b.y + 7, 12, 8, '#03101a88');
  if (b.charge >= 1) { g.globalAlpha = 0.25; ring(g, b.x, b.y, 15, '#f5d88b', 2); g.globalAlpha = 1; }
  tiltMetal(g, b.x, b.y, TILT_BALL_R);
  if (b.held < 0) return;
  g.globalAlpha = 0.6;
  dashedLine(g, b.x, b.y, b.x + Math.cos(b.aim) * 105, b.y + Math.sin(b.aim) * 105, '#a1f7d9', 1.5, [5, 6]);
  g.globalAlpha = 1;
  // The automatic-launch countdown runs around the held ball.
  g.strokeStyle = '#baf5db'; g.lineWidth = 2; g.beginPath();
  g.arc(b.x, b.y, 14, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, b.holdT) / Math.max(0.01, b.holdMax)); g.stroke();
  d.upright(g, b.x, b.y - 19, () => pxText(g, say('room.tilt.view.launch'), b.x, b.y - 26, 1, '#baf5db', 'center'));
}

export function drawTiltAbove(g: Ctx, w: World, d: DrawInfo): void {
  const t = tiltOfWorld(w);
  for (const id of Object.keys(trails)) if (!t?.balls.some(b => String(b.id) === id)) delete trails[Number(id)];
  if (!t) { bits.length = 0; return; }
  for (const b of t.balls) drawBall(g, t, b, d);
  for (let i = bits.length - 1; i >= 0; i--) {
    const f = bits[i] as Bit;
    f.t -= d.dt; f.x += f.vx * d.dt; f.y += f.vy * d.dt; f.vy += 65 * d.dt; f.vx *= 0.985; f.a += f.spin * d.dt;
    if (f.t <= 0) { bits.splice(i, 1); continue; }
    if (!d.effects && i % 3) continue;
    g.save(); g.translate(f.x, f.y); g.rotate(f.a); g.globalAlpha = Math.min(1, f.t / 0.7);
    rect(g, -f.size, -1, f.size * 3, 2, f.color);
    g.restore();
  }
}


// A seeded burst: every screen sees the same particles. Bumper bursts also light their bumper.
export function startTiltFx(e: FxEvent & {fx: 'room'}): void {
  if (e.name !== 'burst' && e.name !== 'bumper') return;
  if (e.name === 'bumper') lightTiltBumper(e.a);
  const power = e.name === 'bumper' ? 0.55 : e.a, rng = new PresentationRng(e.seed, 'tilt-burst');
  const count = Math.min(400, Math.round(20 * power * e.b));   // never more than the list keeps
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU), v = rng.range(35, 220) * Math.sqrt(power);
    bits.push({x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: rng.range(0.25, 0.7), a: rng.range(0, TAU),
      spin: rng.range(-9, 9), size: rng.range(1, 3), color: e.color});
  }
  if (bits.length > 400) bits.splice(0, bits.length - 400);
}
