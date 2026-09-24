// Neon particles and wave rings (presentation only): spark streaks, outline fragments that tumble away from a dead
// shape, orbiting motes, and expanding rings. Bursts are seeded, so every screen shows the same explosion.
// Legacy: geoParticle 503-508, geoBurst 513-535, the particle step 679-682, drawGeoParticles 884-901.
import {atan2, cos, exp, sin, TAU} from '../../../core/core-api.ts';
import {GEO_ART, GEO_SHAPES, GEO_SPECS, type GeoType} from '../geometry.data.ts';

export interface GeoSpark {
  x: number; y: number; vx: number; vy: number; c: string; t: number; max: number; size: number;
  kind: number; angle: number; spin: number; // kind 0 streak, 1 outline fragment, 2 mote
}
export interface GeoWave { x: number; y: number; c: string; t: number; max: number; r: number }

// Mulberry32, as the legacy geoRandom: a small seeded generator for presentation.
export function geoRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// size: the body's radius when it died (0: the type's usual radius).
export interface GeoBurstOpts { effects: boolean; sparks: number; size: number }

export class GeoParticles {
  list: GeoSpark[] = [];
  waves: GeoWave[] = [];
  cap = 1900;
  life = 1;
  readonly rnd = geoRandom(0x5eed);

  clear(): void { this.list.length = 0; this.waves.length = 0; }
  range(lo: number, hi: number): number { return lo + this.rnd() * (hi - lo); }

  add(x: number, y: number, vx: number, vy: number, c: string, life = 0.6, size = 1, kind = 0, angle = 0,
    spin = 0): void {
    if (this.list.length >= this.cap) return;
    const t = life * this.life;
    this.list.push({x, y, vx, vy, c, t, max: t, size, kind, angle, spin});
  }

  // Sparks flying out in random directions from (x, y).
  sparks(x: number, y: number, c: string, n: number, lo: number, hi: number, life: [number, number], size = 1): void {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * TAU, v = this.range(lo, hi);
      this.add(x, y, cos(a) * v, sin(a) * v, c, this.range(life[0], life[1]), size);
    }
  }

  // A death explosion: streaks, the shape's outline breaking apart, and a ring. Returns whether it was large.
  burst(x: number, y: number, color: string, radius: number, shape: string, angle: number, seed: number,
    o: GeoBurstOpts): boolean {
    const random = geoRandom(seed), large = radius >= 65;
    const count = Math.round((o.effects ? (large ? 170 : 78) : large ? 34 : 14) * o.sparks);
    if (this.list.length + count + 20 > this.cap) this.list.splice(0, Math.min(this.list.length, count + 20));
    for (let i = 0; i < count; i++) {
      const a = random() * TAU, speed = (45 + random() * 255) * (large ? 1.6 : 1), life = 0.3 + random() * (large ?
        1.05 : 0.8);
      const c = i % 9 === 0 ? GEO_ART.burstWhite : i % 7 === 0 ? GEO_ART.burstCyan : color;
      const px = x + (random() - 0.5) * 5, py = y + (random() - 0.5) * 5;
      this.add(px, py, cos(a) * speed, sin(a) * speed, c, life, 0.7 + random() * 1.4, 0);
    }
    this.fragments(x, y, color, o.size, shape, angle, random);
    if (this.waves.length >= 22) this.waves.shift();
    this.waves.push({x, y, c: color, t: 0, max: large ? 1.05 : 0.65, r: radius * (large ? 3 : 3.4)});
    return large;
  }

  // One fragment per outline edge, at the body's own size (a grown black hole breaks up bigger).
  private fragments(x: number, y: number, color: string, size: number, shape: string, angle: number,
    random: () => number): void {
    const type = (Object.hasOwn(GEO_SHAPES, shape) ? shape : 'geoBlackhole') as GeoType;
    const outline = GEO_SHAPES[type], r = size > 0 ? size : GEO_SPECS[type][2];
    const c = cos(angle), s = sin(angle);
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i] as readonly [number, number], b = outline[(i + 1) % outline.length] as readonly [number,
        number];
      const mx = (a[0] + b[0]) * 0.5 * r, my = (a[1] + b[1]) * 0.5 * r;
      const rx = c * mx - s * my, ry = s * mx + c * my, dir = atan2(ry, rx), v = 80 + random() * 120;
      const ex = b[0] - a[0], ey = b[1] - a[1];
      this.add(x + rx, y + ry, cos(dir) * v, sin(dir) * v, color, 0.48 + random() * 0.5,
        Math.sqrt(ex * ex + ey * ey) * r * 0.5, 1, atan2(ey, ex) + angle, (random() - 0.5) * 11);
    }
  }

  step(dt: number, effects: boolean): void {
    if (!effects && this.list.length > 420) this.list.splice(0, this.list.length - 420);
    const d0 = exp(-dt * 2.05), d1 = exp(-dt * 1.6);
    let n = 0;
    for (const q of this.list) {
      q.t -= dt;
      if (q.t <= 0) continue;
      q.x += q.vx * dt; q.y += q.vy * dt;
      const drag = q.kind === 1 ? d1 : d0;
      q.vx *= drag; q.vy *= drag; q.angle += q.spin * dt;
      this.list[n++] = q;
    }
    this.list.length = n;
    for (const w of this.waves) w.t += dt;
    if (this.waves.some(w => w.t >= w.max)) this.waves = this.waves.filter(w => w.t < w.max);
  }

  // One path per colour and fade band, so a thousand sparks cost a few strokes.
  draw(g: CanvasRenderingContext2D, effects: boolean): void {
    const bands: Record<string, GeoSpark[]> = {};
    for (const q of this.list) {
      const key = `${q.c}|${Math.min(3, Math.floor(q.t / q.max * 4))}`;
      (bands[key] ??= []).push(q);
    }
    g.lineWidth = 1.1;
    for (const key of Object.keys(bands)) {
      const items = bands[key] as GeoSpark[], first = items[0] as GeoSpark;
      g.globalAlpha = (Math.min(3, Math.floor(first.t / first.max * 4)) + 1) * 0.24;
      g.strokeStyle = first.c;
      g.beginPath();
      for (const q of items) this.trace(g, q);
      g.stroke();
    }
    for (const w of this.waves) drawWave(g, w, effects);
    g.globalAlpha = 1;
  }

  private trace(g: CanvasRenderingContext2D, q: GeoSpark): void {
    if (q.kind === 1) {
      const x = cos(q.angle) * q.size, y = sin(q.angle) * q.size;
      g.moveTo(q.x - x, q.y - y); g.lineTo(q.x + x, q.y + y);
      return;
    }
    const len = Math.sqrt(q.vx * q.vx + q.vy * q.vy) || 1, trail = Math.min(22, 2 + len * 0.042);
    g.moveTo(q.x - q.vx / len * trail, q.y - q.vy / len * trail); g.lineTo(q.x, q.y);
  }
}

// An expanding colour ring (effects on), always with a quick white flash at its start.
function drawWave(g: CanvasRenderingContext2D, w: GeoWave, effects: boolean): void {
  const f = w.t / w.max;
  if (effects) {
    g.globalAlpha = (1 - f) * (w.r > 200 ? 0.7 : 0.5);
    geoRing(g, w.x, w.y, 4 + w.r * (1 - (1 - f) * (1 - f)), w.c, Math.max(0.45, 2.4 * (1 - f)));
  }
  if (f < 0.14) { g.globalAlpha = (1 - f / 0.14) * 0.6; geoRing(g, w.x, w.y, 4 + f * 20, '#ffffff', 2); }
}

export function geoRing(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string,
  width = 1.2): void {
  g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, TAU); g.strokeStyle = color; g.lineWidth = width; g.stroke();
}
