// Presentation effects driven by the simulation's events: sparks, explosions, wipe shock rings, floating text,
// Dev Mode damage numbers, scorch marks, flame puffs, minigun tracers, lightning bolts, screen shake and flash. None of
// it is in the World; randomness comes from its own seeded presentation stream. Caps follow the legacy game.
import {PresentationRng} from '../../core/core-api.ts';
import {lineText} from '../../lang/lang-api.ts';
import type {FxEvent} from '../../sim/sim-api.ts';
import {addFloater, FLOAT_RULES, type Floater} from './floater-rules.ts';

// gravity: downward pull per second (sparks fall at 100; smoke has a negative pull and rises).
export interface Particle {
  x: number; y: number; vx: number; vy: number; t: number; size: number; color: string; gravity: number;
}
export interface DamageNumber {
  x: number; y: number; text: string; color: string; t: number; max: number; lane: number; stack: number;
  offset: number;
}
export interface Burst { x: number; y: number; r: number; t: number; max: number; color: string; shock: boolean }
export interface Decal { x: number; y: number; kind: number; rot: number; size: number }
export interface FlamePuff { x: number; y: number; vx: number; vy: number; t: number; max: number; size: number }
export interface Tracer { x: number; y: number; ex: number; ey: number; t: number; max: number; color: string }
// Heretic's chain lightning: a jagged line through `points` (x, y pairs), fading over its life.
export interface Bolt { points: number[]; t: number; max: number; color: string }

export const FX_CAPS = {particles: 650, floaters: 35, damage: 20, decals: 140, flames: 160, tracers: 12, bursts: 64,
  bolts: 16};
const BOLT_LIFE = 0.36, BOLT_KINKS = 6, BOLT_JITTER = 9;
// The studio floor flames die outside of.
const FLOOR = {l: 56, r: 904, t: 63, b: 493};

function capOldest<T>(list: T[], cap: number): void { if (list.length > cap) list.splice(0, list.length - cap); }

export class FxLayer {
  readonly particles: Particle[] = [];
  readonly floaters: Floater[] = [];
  readonly damage: DamageNumber[] = [];
  readonly bursts: Burst[] = [];
  readonly decals: Decal[] = [];
  readonly flames: FlamePuff[] = [];
  readonly tracers: Tracer[] = [];
  readonly bolts: Bolt[] = [];
  shake = 0;                  // world units, decays 20 per second
  flash = 0;                  // seconds, decays 1 per second
  particleScale = 1;          // Dev Mode's spark count multiplier
  private readonly rng: PresentationRng;

  constructor(seed = 1) { this.rng = new PresentationRng(seed, 'render-fx'); }

  handle(e: FxEvent, damageNumbers: boolean): void {
    switch (e.fx) {
      case 'spark': this.spark(e.x, e.y, e.color, e.count, e.speed); break;
      case 'smoke': this.smoke(e.x, e.y, e.color, e.size, e.life, e.rise); break;
      case 'explode': this.explode(e.x, e.y, e.r, e.color); break;
      case 'decal': this.decal(e.x, e.y, e.kind); break;
      case 'float': this.float(e.x, e.y, lineText(e.text), e.color, e.size); break;
      case 'damage': if (damageNumbers) this.damageNumber(e.x, e.y, e.r, e.amount, e.shield); break;
      case 'shake': this.shake = Math.max(this.shake, e.amount); break;
      case 'flash': this.flash = Math.max(this.flash, e.amount); break;
      case 'wipe': this.bursts.push({x: e.x, y: e.y, r: 1000, t: 0, max: 0.8, color: e.color, shock: true}); break;
      case 'tracer': this.tracers.push({x: e.x, y: e.y, ex: e.ex, ey: e.ey, t: 0.055, max: 0.055, color: e.color});
      break;
      case 'bolt': this.bolt(e.x, e.y, e.ex, e.ey, e.color); break;
      case 'flame': this.flame(e.x, e.y, e.angle, e.spread, e.reach); break;
      case 'muzzle': this.spark(e.x, e.y, e.color, e.count, 60); break;
      default: break;
    }
    capOldest(this.tracers, FX_CAPS.tracers);
    capOldest(this.bursts, FX_CAPS.bursts);
  }

  spark(x: number, y: number, color: string, count: number, speed: number): void {
    // Never more than the list keeps: an explosion's count follows its radius, which a co-op host may make huge.
    const n = Math.min(FX_CAPS.particles, Math.round(count * this.particleScale)), r = this.rng;
    for (let i = 0; i < n; i++) {
      const a = r.range(0, Math.PI * 2), v = r.range(speed * 0.3, speed);
      this.particles.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - r.range(0, 15), t: r.range(0.16, 0.45),
        size: r.int(2, 4), color, gravity: 100});
    }
    capOldest(this.particles, FX_CAPS.particles);
  }

  // One smoke puff: it drifts up to 10 units a second sideways; with rise it floats up and speeds up by half that
  // each second (legacy wreck smoke: 25 and 12), without it drifts any way. Not scaled by the spark multiplier.
  smoke(x: number, y: number, color: string, size: number, life: number, rise: number): void {
    const r = this.rng;
    this.particles.push({x, y, vx: r.range(-10, 10), vy: rise > 0 ? -rise : r.range(-10, 10), t: life, size, color,
      gravity: -rise / 2});
    capOldest(this.particles, FX_CAPS.particles);
  }

  // A jagged bolt from (x, y) to (ex, ey): straight ends, the kinks in between pushed sideways at random.
  bolt(x: number, y: number, ex: number, ey: number, color: string): void {
    const dx = ex - x, dy = ey - y, d = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / d, ny = dx / d;
    const points = [x, y];
    for (let i = 1; i < BOLT_KINKS; i++) {
      const f = i / BOLT_KINKS, off = this.rng.range(-BOLT_JITTER, BOLT_JITTER);
      points.push(x + dx * f + nx * off, y + dy * f + ny * off);
    }
    points.push(ex, ey);
    this.bolts.push({points, t: BOLT_LIFE, max: BOLT_LIFE, color});
    capOldest(this.bolts, FX_CAPS.bolts);
    this.spark(ex, ey, color, 5, 90);
  }

  explode(x: number, y: number, r: number, color: string): void {
    this.bursts.push({x, y, r, t: 0, max: 0.48, color, shock: false});
    this.spark(x, y, color, Math.ceil(r * 0.45), r * 3);
    this.spark(x, y, '#f7e5a2', Math.ceil(r * 0.14), r * 2);
  }

  decal(x: number, y: number, kind: number): void {
    this.decals.push({x, y, kind, rot: this.rng.range(0, Math.PI * 2), size: this.rng.range(5, 11)});
    capOldest(this.decals, FX_CAPS.decals);
  }

  // Floating text merges and stacks by the floater rules (a pile of pickups shows one money amount).
  float(x: number, y: number, text: string, color: string, size: number): void {
    const life = FLOAT_RULES.life;
    if (addFloater(this.floaters, {x, y, text, color, size, t: life, max: life, rise: 0})) {
      capOldest(this.floaters, FX_CAPS.floaters);
    }
  }

  // Rapid hits on one target fan out into three columns and lift older numbers (legacy floatDamage).
  damageNumber(x: number, y: number, r: number, amount: number, shield: boolean): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const near = this.damage.filter(f => Math.abs(f.x - x) < 40 && Math.abs(f.y - y) < 40);
    const last = near[near.length - 1], lane = !last ? 0 : last.lane === 0 ? -1 : last.lane === -1 ? 1 : 0;
    for (const f of near) if (f.lane === lane) f.stack++;
    this.damage.push({x, y, text: amount < 0.01 ? '<0.01' : String(Number(amount.toFixed(2))),
      color: shield ? '#83e7ff' : '#ffe6a1', t: 0.85, max: 0.85, lane, stack: 0, offset: Math.max(12, r) + 14});
    capOldest(this.damage, FX_CAPS.damage);
  }

  // Seven flame puffs fanned across the cone, reaching as far as the flame does. (x, y) is the nozzle: the flame
  // event already sits 22 units ahead of the player (sim MUZZLE.flame), where legacy puffs started.
  flame(x: number, y: number, angle: number, spread: number, reach: number): void {
    const r = this.rng;
    for (let i = 0; i < 7; i++) {
      const a = angle + r.range(-spread, spread), v = r.range(300, 410) * reach / 172, life = r.range(0.28, 0.43);
      this.flames.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life, max: life, size: r.range(5, 10)});
    }
    capOldest(this.flames, FX_CAPS.flames);
  }

  // Advance by presentation time; called only while the World is advancing, so a paused show holds still.
  step(dt: number): void {
    const drag = Math.pow(0.985, dt * 60), flameDrag = Math.pow(0.99, dt * 60);
    for (const p of this.particles) {
      p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.vx *= drag;
    }
    for (const f of this.floaters) { f.t -= dt; f.rise += 28 * dt; }
    for (const f of this.damage) f.t -= dt;
    for (const b of this.bursts) b.t += dt;
    for (const f of this.flames) {
      f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= flameDrag; f.vy *= flameDrag;
    }
    for (const q of this.tracers) q.t -= dt;
    for (const b of this.bolts) b.t -= dt;
    this.shake = Math.max(0, this.shake - dt * 20);
    this.flash = Math.max(0, this.flash - dt);
    this.prune();
  }

  private prune(): void {
    keep(this.particles, p => p.t > 0);
    keep(this.floaters, f => f.t > 0);
    keep(this.damage, f => f.t > 0);
    keep(this.bursts, b => b.t < b.max);
    keep(this.flames, f => f.t > 0 && f.x >= FLOOR.l && f.x <= FLOOR.r && f.y >= FLOOR.t && f.y <= FLOOR.b);
    keep(this.tracers, q => q.t > 0);
    keep(this.bolts, b => b.t > 0);
  }

  // A shake offset in screen pixels, fresh each frame.
  shakeOffset(scale: number): {x: number; y: number} {
    const s = this.shake * scale;
    return {x: Math.round(this.rng.range(-s, s)), y: Math.round(this.rng.range(-s, s))};
  }

  // Everything drawn in the arena goes when the show moves to another room; shake and flash fade on their own.
  clearRoom(): void {
    this.particles.length = 0; this.floaters.length = 0; this.damage.length = 0; this.bursts.length = 0;
    this.decals.length = 0; this.flames.length = 0; this.tracers.length = 0; this.bolts.length = 0;
  }

  clearAll(): void { this.clearRoom(); this.shake = 0; this.flash = 0; }
}

function keep<T>(list: T[], test: (item: T) => boolean): void {
  let n = 0;
  for (const item of list) if (test(item)) list[n++] = item;
  list.length = n;
}
