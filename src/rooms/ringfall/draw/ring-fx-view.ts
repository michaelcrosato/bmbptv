// Ringfall's presentation effects (legacy hBurst, hRing, hFX): additive streak bursts and expanding rings started
// by the room's seeded fx events (so every screen shows the same burst), the shots with glowing trails, and the
// motion tracker's sweep. Module state here is presentation only; it never touches the World.
import type {Ctx, DrawInfo} from '../../../render/render-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {RING_GUNS} from '../ringfall.data.ts';
import type {RingRoom, RingShot} from '../ringfall-state.ts';
import {rfCircle, rfDisc, rfLine} from './ring-paint-view.ts';

interface Streak { x: number; y: number; vx: number; vy: number; t: number; max: number; size: number; a: number;
  spin: number; color: string }
interface Pulse { x: number; y: number; color: string; r: number; t: number; max: number }

const layer = {streaks: [] as Streak[], pulses: [] as Pulse[], tick: -1};
const CAP = 450;
const ENEMY_COLOR: Readonly<Record<string, string>> = {eNeedle: '#f68fde', fuel: '#b8f06e', beam: '#ff9dce'};
const TRAIL: Readonly<Record<string, number>> = {beam: 65, needle: 16, eNeedle: 16};

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function ringFxPulse(x: number, y: number, color: string, r: number, life: number): void {
  layer.pulses.push({x, y, color, r, t: life, max: Math.max(0.01, life)});
  if (layer.pulses.length > 28) layer.pulses.shift();
}

export function ringFxBurst(x: number, y: number, color: string, power: number, seed: number, effects: boolean): void {
  const rnd = seeded(seed), count = Math.min(CAP, Math.round((effects ? 19 : 5) * power)); // power comes by event
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, v = (40 + rnd() * 140) * Math.sqrt(power), life = 0.18 + rnd() * 0.42;
    layer.streaks.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life, max: life,
      size: 0.8 + rnd() * 1.7, a, spin: rnd() * 16 - 8, color});
  }
  if (layer.streaks.length > CAP) layer.streaks.splice(0, layer.streaks.length - CAP);
}

// Clear leftovers when a new run or replay starts (the World's tick went back).
export function ringFxWatch(w: World): void {
  if (w.tick < layer.tick) { layer.streaks.length = 0; layer.pulses.length = 0; }
  layer.tick = w.tick;
}

export function drawRingFx(g: Ctx, w: World, r: RingRoom, d: DrawInfo): void {
  const dt = Math.min(0.1, d.dt), drag = Math.exp(-3 * dt);
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const f of layer.streaks) {
    f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= drag; f.vy *= drag; f.a += f.spin * dt;
    if (f.t <= 0) continue;
    g.globalAlpha = Math.max(0, f.t / f.max);
    rfLine(g, f.x, f.y, f.x - Math.cos(f.a) * f.size * 4, f.y - Math.sin(f.a) * f.size * 4, f.color, f.size);
  }
  g.restore();
  layer.streaks = layer.streaks.filter(f => f.t > 0);
  for (const p of layer.pulses) {
    p.t -= dt;
    if (p.t <= 0) continue;
    g.globalAlpha = p.t / p.max * 0.65;
    rfCircle(g, p.x, p.y, p.r * (1 - p.t / p.max), p.color, 2);
  }
  g.globalAlpha = 1;
  layer.pulses = layer.pulses.filter(p => p.t > 0);
  radar(g, w, r, d);
}

// The motion tracker: a ring sweeping out from the local player for 0.5 s of every 2.8 s.
function radar(g: Ctx, w: World, r: RingRoom, d: DrawInfo): void {
  const me = w.players[d.localPid], sweep = r.time % 2.8;
  if (!r.radar || !me || sweep >= 0.5 || w.phase !== 'combat') return;
  g.globalAlpha = (1 - sweep / 0.5) * 0.11;
  rfCircle(g, me.x, me.y, sweep * 1000, '#b9edac', 1.3);
  g.globalAlpha = 1;
}

// Every Ringfall projectile: a faint wide trail and a bright core; plasma balls glow.
export function drawRingShots(g: Ctx, r: RingRoom): void {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const b of r.shots) shot(g, b, b.gun === 'none' ? '#cce3b2' : RING_GUNS[b.gun].color);
  for (const b of r.bolts) shot(g, b, ENEMY_COLOR[b.kind] ?? '#6de4ff');
  g.restore();
}

function shot(g: Ctx, b: RingShot, col: string): void {
  const speed = Math.hypot(b.vx, b.vy) || 1, nx = b.vx / speed, ny = b.vy / speed;
  const len = b.gun === 'sniper' ? 80 : TRAIL[b.kind] ?? 18;
  rfLine(g, b.x - nx * len, b.y - ny * len, b.x, b.y, `${col}55`, b.kind === 'fuel' ? 9 : 4);
  rfLine(g, b.x - nx * len * 0.65, b.y - ny * len * 0.65, b.x, b.y, col, b.r);
  if (b.kind !== 'overcharge' && b.kind !== 'fuel') return;
  rfDisc(g, b.x, b.y, b.r + 2, b.r + 2, `${col}66`);
  rfDisc(g, b.x, b.y, b.r * 0.6, b.r * 0.6, '#efffc7');
}
