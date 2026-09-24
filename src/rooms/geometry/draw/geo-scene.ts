// The Wars of Geometry presentation state (never part of the World): the grid, particles, motion trails, ship
// thrusters, black-hole motes, and the room's neon effect events. It advances only while the World does, clears
// itself for each new visit, and follows the effects setting (effects off: flat grid, fewer sparks, no rings).
// Legacy: updateGeometryVisual 677-712, geoHit 536-541, geoFrontShield 663, geoTailBlocks 670.
import {atan2, cos, sin, TAU} from '../../../core/core-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {GEO_ART, GEO_COLORS, type GeoType} from '../geometry.data.ts';
import type {GeoEnemy, GeoLook, GeoRoom} from '../geometry-state.ts';
import {GeoGrid} from './geo-grid.ts';
import {GeoParticles} from './geo-particles.ts';

type Pt = [number, number];
interface Trail { pts: Pt[]; x: number; y: number; t: number; seen: number }
export interface GeoFxEvent { name: string; x: number; y: number; seed: number; a: number; b: number; color: string }

const NO_TRAIL: readonly Pt[] = [];
const PAUSE_AFTER = 0.1; // seconds without a new step before the effects hold still

export class GeoScene {
  readonly grid = new GeoGrid();
  readonly fx = new GeoParticles();
  time = 0;
  effects = true;
  look: GeoLook = {cap: 1900, life: 1, grid: 1, glow: 1, sparks: 1};
  private trails: Record<string, Trail> = {};
  private key = '';
  private lastTick = -1;
  private stall = 0;
  private frameNo = 0;
  private moteCarry = 0;

  // Once per frame, before anything is drawn.
  frame(w: World, dt: number, effects: boolean): void {
    const r = w.room as GeoRoom | null, key = `${w.seed}:${r?.epoch ?? -1}`;
    if (key !== this.key || w.tick < this.lastTick) this.reset(key);
    if (r?.look) this.look = r.look;
    this.effects = effects;
    this.fx.cap = effects ? this.look.cap : Math.min(this.look.cap, 420);
    this.fx.life = this.look.life;
    if (w.tick !== this.lastTick) { this.lastTick = w.tick; this.stall = 0; } else this.stall += dt;
    if (this.stall >= PAUSE_AFTER || dt <= 0) return;
    this.time += dt;
    this.frameNo++;
    this.track(w, dt);
    this.motes(w, dt);
    const stride = Math.max(1, Math.ceil(w.bullets.length / 8));
    for (let i = 0; i < w.bullets.length; i += stride) {
      const b = w.bullets[i];
      if (b) this.push(b.x, b.y, 9 * dt * 60, 26);
    }
    this.fx.step(dt, effects);
    this.grid.step(dt, effects);
  }

  private reset(key: string): void {
    this.key = key; this.trails = {}; this.time = 0; this.moteCarry = 0;
    this.fx.clear(); this.grid.reset();
  }

  // Grid pushes follow the effects setting and the Dev Mode grid strength.
  push(x: number, y: number, strength: number, radius: number): void {
    if (this.effects) this.grid.impulse(x, y, strength * this.look.grid, radius);
  }

  trail(id: string): readonly Pt[] { return this.trails[id]?.pts ?? NO_TRAIL; }

  // Motion trails for every enemy and living ship, and thruster sparks behind a moving ship.
  private track(w: World, dt: number): void {
    for (const e of w.enemies) if (!e.dead) this.sample(`e${e.id}`, e.x, e.y, dt, 5);
    for (const p of w.players) {
      if (!p.connected || p.deadT > 0 || p.lives <= 0) continue;
      const tr = this.trails[`p${p.pid}`], mx = tr ? p.x - tr.x : 0, my = tr ? p.y - tr.y : 0;
      if (Math.sqrt(mx * mx + my * my) / dt > 10) this.thrust(p.x, p.y, mx, my, dt);
      this.sample(`p${p.pid}`, p.x, p.y, dt, 14);
    }
    for (const id of Object.keys(this.trails)) if (this.trails[id]?.seen !== this.frameNo) delete this.trails[id];
  }

  private sample(id: string, x: number, y: number, dt: number, keep: number): void {
    let tr = this.trails[id];
    if (!tr) { tr = {pts: [], x, y, t: 0, seen: 0}; this.trails[id] = tr; }
    tr.t += dt;
    if (tr.t > 0.025) { tr.t = 0; tr.pts.unshift([x, y]); if (tr.pts.length > keep) tr.pts.pop(); }
    tr.x = x; tr.y = y; tr.seen = this.frameNo;
  }

  private thrust(x: number, y: number, dx: number, dy: number, dt: number): void {
    const l = Math.sqrt(dx * dx + dy * dy) || 1, bx = -dx / l, by = -dy / l, base = atan2(by, bx);
    const n = this.effects ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const a = base + this.fx.range(-0.22, 0.22), v = this.fx.range(35, 100);
      this.fx.add(x + bx * 8, y + by * 8, cos(a) * v, sin(a) * v, GEO_ART.thrust[i ? 1 : 0] as string,
        this.fx.range(0.16, 0.42), 0.9);
    }
    this.push(x, y, 10 * dt * 60, 44);
  }

  // Awake black holes draw in orbiting motes (at a steady rate on any display) and pull the grid.
  private motes(w: World, dt: number): void {
    const rate = this.effects ? 65 : 12;
    for (const e of w.enemies) {
      const g = e.room as GeoEnemy | null;
      if (e.dead || e.type !== 'geoBlackhole' || !g?.active || e.spawn > 0) continue;
      this.moteCarry += rate * dt;
      for (; this.moteCarry >= 1; this.moteCarry--) {
        const a = this.fx.range(0, TAU), r = this.fx.range(26, 94), s = this.fx.range(50, 95);
        this.fx.add(e.x + cos(a) * r, e.y + sin(a) * r, -cos(a) * s - sin(a) * 55, -sin(a) * s + cos(a) * 55,
          GEO_COLORS.geoBlackhole, 0.55, 1, 2);
      }
      this.push(e.x, e.y, -16 * dt * 60, 150);
    }
  }

  // A room effect from the simulation: bursts, hit sparks, a hole waking, snake links, blocked shots, gems.
  handle(e: GeoFxEvent): void {
    const [kind, type, size] = e.name.split(':'), on = this.effects, fx = this.fx;
    if (kind === 'burst') {
      const color = e.color || GEO_COLORS[type as GeoType] || '#58dfff';
      const large = fx.burst(e.x, e.y, color, e.b || 24, type ?? 'geoDiamond', e.a, e.seed,
        {effects: on, sparks: this.look.sparks, size: Number(size) || 0});
      this.push(e.x, e.y, large ? 360 : 170, large ? 270 : 110);
    } else if (kind === 'hit') {
      fx.sparks(e.x, e.y, e.color, on ? 5 : 2, 35, 110, [0.1, 0.26]);
      this.push(e.x, e.y, 35, 45);
    } else if (kind === 'holeOn') {
      this.push(e.x, e.y, -150, 190);
      if (fx.waves.length < 22) fx.waves.push({x: e.x, y: e.y, c: GEO_ART.holeActive, t: 0, max: 0.5, r: 60});
    } else if (kind === 'link') fx.sparks(e.x, e.y, e.color, on ? 6 : 2, 40, 150, [0.25, 0.75], 1.2);
    else if (kind === 'tail') fx.sparks(e.x, e.y, e.color, 3, 20, 90, [0.18, 0.18]);
    else if (kind === 'shield') this.shieldSparks(e, on ? 7 : 2);
    else if (kind === 'gem') fx.sparks(e.x, e.y, e.color, 3, 10, 40, [0.2, 0.2], 0.8);
    else if (kind === 'clear') fx.clear();
  }

  private shieldSparks(e: GeoFxEvent, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = e.a + this.fx.range(-0.8, 0.8), v = this.fx.range(80, 160);
      this.fx.add(e.x, e.y, cos(a) * v, sin(a) * v, e.color, 0.26, 1);
    }
  }
}
