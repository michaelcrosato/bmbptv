// Drawing the effects layer (legacy drawEffects 3470, drawExpansionEffects 3298, drawDamageNumbers 1047). Floor
// marks are painted into their own canvas as they appear, so a room full of scorch marks costs one drawImage.
import type {World} from '../../sim/sim-api.ts';
import {context2d, ellipse, line, makeCanvas, rect, ring, type Ctx, type Sprite} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';
import type {Decal, FxLayer} from './fx-layer.ts';
import {placeFloaters, type FloaterView} from './floater-rules.ts';
import type {ViewState} from '../render-api.ts';

function paintDecal(g: Ctx, d: Decal): void {
  g.save(); g.translate(d.x, d.y); g.rotate(d.rot);
  ellipse(g, 0, 0, d.size, d.size * 0.55, d.kind ? '#14232bbc' : '#1c302e90');
  rect(g, -6, -1, 4, 3, '#374d46'); rect(g, 4, 3, 3, 3, '#697665'); rect(g, 1, -7, 2, 3, '#738779');
  g.restore();
}

// The floor-mark canvas: new marks are added as they come; a trimmed or cleared list repaints it.
export class DecalLayer {
  private canvas: Sprite | null = null;
  private painted = 0;
  private first: Decal | null = null;

  draw(g: Ctx, fx: FxLayer): void {
    const list = fx.decals;
    if (!list.length) { this.painted = 0; this.first = null; return; }
    if (!this.canvas) this.canvas = makeCanvas(960, 560);
    const c = context2d(this.canvas);
    if (list[0] !== this.first || this.painted > list.length) {
      c.clearRect(0, 0, 960, 560);
      this.painted = 0;
      this.first = list[0] as Decal;
    }
    for (; this.painted < list.length; this.painted++) paintDecal(c, list[this.painted] as Decal);
    g.drawImage(this.canvas, 0, 0);
  }
}

// Chain lightning: a wide glow and a white-hot core along each bolt's kinks.
function drawBolts(g: Ctx, fx: FxLayer, alpha: number): void {
  if (!fx.bolts.length) return;
  g.save();
  for (const b of fx.bolts) {
    const f = Math.max(0, b.t / b.max);
    for (const [width, color, a] of [[7, b.color, 0.45], [2, '#f4fbff', 0.95]] as const) {
      g.globalAlpha = alpha * a * f; g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(b.points[0] ?? 0, b.points[1] ?? 0);
      for (let i = 2; i + 1 < b.points.length; i += 2) g.lineTo(b.points[i] ?? 0, b.points[i + 1] ?? 0);
      g.stroke();
    }
  }
  g.restore();
}

// Minigun tracers, lightning, flame puffs, and the flames on burning enemies.
export function drawFireLayer(g: Ctx, w: World, sc: Scene): void {
  const fx = sc.fx, alpha = g.globalAlpha;
  for (const q of fx.tracers) {
    g.globalAlpha = alpha * Math.min(0.45, q.t / q.max * 0.45); line(g, q.x, q.y, q.ex, q.ey, q.color, 1);
  }
  drawBolts(g, fx, alpha);
  for (const q of fx.flames) {
    const f = 1 - q.t / q.max, size = q.size * (0.7 + f * 2.2);
    g.globalAlpha = alpha * Math.min(0.78, q.t / 0.08);
    rect(g, q.x - size * 0.55, q.y - size * 0.55, size * 1.1, size * 1.1, f > 0.7 ? '#a94327' : '#ff773c');
    rect(g, q.x - size * 0.35, q.y - size * 0.35, size * 0.7, size * 0.7, f > 0.65 ? '#ed7b36' : '#ffc163');
    if (f < 0.55) rect(g, q.x - size * 0.18, q.y - size * 0.18, size * 0.36, size * 0.36, '#fff0b2');
  }
  g.globalAlpha = alpha;
  for (const e of w.enemies) {
    if (e.dead || e.claimable || e.burnT <= 0) continue;
    sc.up(g, e.x, e.y);
    for (let i = 0; i < 2; i++) {
      const x = e.x + (i ? 8 : -7), y = e.y - 8 - Math.sin(sc.t * 17 + e.id + i) * 7;
      rect(g, x - 3, y - 4, 6, 10, '#f0803b'); rect(g, x - 1, y - 6, 3, 9, '#ffd27b');
    }
    sc.down(g);
  }
}

const shifts: number[] = [], drops: number[] = [];

// Where floating text may sit on screen: inside the visible canvas and its safe insets, clear of the page HUD
// (src/ui/hud/hud-layer.css): the top strip (the show's banners and the map button), the left column (score,
// weapon, bonuses, the objective and secret lines) and the right one (the pause and view buttons).
export function floaterArea(v: {w: number; h: number; safe: ViewState['safe']}): Pick<FloaterView, 'box' | 'avoid'> {
  const {w, h, safe} = v;
  return {box: {l: safe.l + 4, t: safe.t + 4, r: w - safe.r - 4, b: h - safe.b - 4},
    avoid: [{l: 0, t: 0, r: w, b: safe.t + 58}, {l: 0, t: 0, r: safe.l + 300, b: safe.t + 128},
      {l: w - safe.r - 64, t: 0, r: w, b: safe.t + 108}]};
}

// Explosions, wipe shock rings, sparks and floating text.
export function drawBurstLayer(g: Ctx, sc: Scene): void {
  const fx = sc.fx, alpha = g.globalAlpha;
  for (const e of fx.bursts) {
    const f = e.t / e.max;
    if (e.shock) {
      g.globalAlpha = alpha * (1 - f) * 0.7;
      ring(g, e.x, e.y, Math.max(8, e.r * f), e.color, Math.max(2, 14 * (1 - f)));
      continue;
    }
    const r = e.r * (0.3 + f * 0.9);
    g.globalAlpha = alpha * (1 - f); ring(g, e.x, e.y, r, '#f5ac62', Math.max(2, 9 * (1 - f)));
    if (f < 0.6) {
      g.globalAlpha = alpha * (1 - f) * 0.9;
      ellipse(g, e.x, e.y, r * 0.8, r * 0.8, e.color); ellipse(g, e.x - 3, e.y - 3, r * 0.48, r * 0.48, '#fff1b4');
    }
  }
  for (const q of fx.particles) {
    g.globalAlpha = alpha * Math.min(1, q.t / 0.13); rect(g, q.x, q.y, q.size, q.size, q.color);
  }
  if (fx.floaters.length) {
    const v = sc.camera.view;
    placeFloaters(fx.floaters, {scale: v.scale, ...floaterArea(v), toScreen: (x, y) => sc.camera.worldToScreen(x, y)},
      shifts, drops);
  }
  fx.floaters.forEach((f, i) => {
    g.globalAlpha = alpha * Math.max(0, Math.min(1, f.t / 0.25));
    sc.up(g, f.x, f.y);
    sc.text.draw(g, f.text, f.x + (shifts[i] as number), f.y + (drops[i] as number), f.size, f.color, 'center');
    sc.down(g);
  });
  g.globalAlpha = alpha;
}

// Dev Mode's floating damage numbers, in fan-out columns; readable at any zoom.
export function drawDamageNumbers(g: Ctx, sc: Scene): void {
  const list = sc.fx.damage;
  if (!list.length) return;
  const size = Math.max(12, 11 / sc.scale), alpha = g.globalAlpha;
  g.save();
  g.font = `bold ${size}px monospace`; g.textAlign = 'center'; g.textBaseline = 'bottom';
  g.lineWidth = 3; g.strokeStyle = '#071321'; g.lineJoin = 'round';
  for (const f of list) {
    g.globalAlpha = alpha * Math.max(0, Math.min(1, f.t / 0.22));
    g.fillStyle = f.color;
    sc.up(g, f.x, f.y);
    const x = f.x + f.lane * size * 4.5;
    const y = f.y - f.offset - (f.max - f.t) * 38 - f.stack * size * 1.35 - Math.abs(f.lane) * 6;
    g.strokeText(f.text, x, y); g.fillText(f.text, x, y);
    sc.down(g);
  }
  g.restore();
}
