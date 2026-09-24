// Robotron's presentation effects: pixel bursts and square rings (started by the room's seeded fx events, so every
// screen shows the same burst), and the room's look for enemy shots and pulse-rifle bolts.
import {line, rect, type Ctx} from '../../../render/render-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {ROB_SHOTS} from '../robotron.data.ts';
import type {RobotronState} from '../play/robotron-state.ts';

interface Bit { x: number; y: number; vx: number; vy: number; t: number; max: number; size: number; color: string }
interface Ring { x: number; y: number; color: string; radius: number; t: number; max: number }

const layer = {bits: [] as Bit[], rings: [] as Ring[], cap: 650, particles: 1};
// The presentation clock: effects hold still while the World is paused (no new step for 0.1 s).
const clock = {seed: -1, tick: -1, stall: 0, dt: 0};

// A small seeded generator (mulberry32), so a burst looks the same wherever it is drawn.
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function robFxClear(): void { layer.bits.length = 0; layer.rings.length = 0; }

// Once per frame, before drawing: a new run, a replay or a return after time away starts with no leftovers.
export function robFxFrame(w: World, dt: number): void {
  if (w.seed !== clock.seed || w.tick < clock.tick || w.tick - clock.tick > 120) robFxClear();
  clock.seed = w.seed;
  if (w.tick !== clock.tick) { clock.tick = w.tick; clock.stall = 0; } else clock.stall += dt;
  clock.dt = clock.stall >= 0.1 ? 0 : Math.min(0.1, Math.max(0, dt));
}

export function robFxSettings(r: RobotronState): void {
  layer.cap = r.look.particleCap;
  layer.particles = r.look.particles;
}

export function robRingFx(x: number, y: number, color: string, radius: number, life: number): void {
  layer.rings.push({x, y, color, radius, t: life, max: Math.max(0.01, life)});
  if (layer.rings.length > 24) layer.rings.shift();
}

export function robBurstFx(x: number, y: number, color: string, power: number, amount: number, seed: number,
  effects: boolean): void {
  const rnd = seeded(seed), count = Math.min(layer.cap, Math.round((effects ? 20 : 5) * power * amount)); // by event
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, v = (38 + rnd() * 172) * Math.sqrt(power), life = 0.22 + rnd() * 0.36;
    const size = 1 + Math.floor(rnd() * 3);
    layer.bits.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life, max: life, size, color});
  }
  if (layer.bits.length > layer.cap) layer.bits.splice(0, layer.bits.length - layer.cap);
  if (power >= 1.1) robRingFx(x, y, color, 25 + power * 13, 0.22 + power * 0.1);
}

// Move and draw the bursts and rings (world space).
export function robDrawFx(g: Ctx): void {
  const dt = clock.dt, damp = Math.pow(0.975, dt * 60);
  for (const b of layer.bits) {
    b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= damp; b.vy *= damp;
    if (b.t <= 0) continue;
    g.globalAlpha = Math.max(0, Math.min(1, b.t / b.max));
    rect(g, b.x, b.y, b.size * 2, b.size * 2, b.color);
  }
  g.globalAlpha = 1;
  layer.bits = layer.bits.filter(b => b.t > 0);
  for (const ring of layer.rings) {
    ring.t -= dt;
    if (ring.t <= 0) continue;
    const f = 1 - ring.t / ring.max, size = ring.radius * f;
    g.globalAlpha = (1 - f) * 0.65;
    g.strokeStyle = ring.color;
    g.lineWidth = f < 0.15 ? 3 : 1;
    g.strokeRect(ring.x - size, ring.y - size, size * 2, size * 2);
  }
  g.globalAlpha = 1;
  layer.rings = layer.rings.filter(ring => ring.t > 0);
}

// Enemy shots in the room's look.
export function robDrawShots(g: Ctx, w: World, time: number): void {
  for (const s of w.shots) {
    if (s.dead || !Object.hasOwn(ROB_SHOTS, s.type)) continue;
    const color = ROB_SHOTS[s.type as keyof typeof ROB_SHOTS].color;
    g.save();
    g.translate(s.x, s.y);
    if (s.type === 'rCruise') {
      const len = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1;
      line(g, -s.vx / len * 13, -s.vy / len * 13, 0, 0, color, 2);
      rect(g, -3, -3, 6, 6, '#ffe9ff');
    } else if (s.type === 'rShell') {
      g.rotate(time * 3);
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.strokeRect(-5, -5, 10, 10);
      rect(g, -2, -2, 4, 4, '#f0f4ff');
    } else {
      rect(g, -6, -1, 12, 2, color); rect(g, -1, -6, 2, 12, color); rect(g, -2, -2, 4, 4, '#fffae2');
    }
    g.restore();
  }
}

// Pulse-rifle bolts, and a gold streak on every bullet while rescue overdrive runs.
export function robDrawBolts(g: Ctx, w: World, overdrive: boolean): void {
  for (const b of w.bullets) {
    if (b.dead) continue;
    if (b.type === 'pulse') {
      line(g, b.px, b.py, b.x, b.y, overdrive ? '#ffd967' : '#bafff5', 3);
      rect(g, b.x - 2, b.y - 2, 4, 4, '#fcfff1');
    } else if (overdrive) {
      g.globalAlpha = 0.6;
      line(g, b.px, b.py, b.x, b.y, '#ffd967', 2);
      g.globalAlpha = 1;
    }
  }
}
