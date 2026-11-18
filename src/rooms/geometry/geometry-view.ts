// Wars of Geometry: the drawing side. A dark field with the stretchy grid, then every neon line (doors, marks,
// pickups, enemies, ships, shots and sparks) on a light layer at screen resolution, bloomed additively when the
// neon glow setting is on. Effects off: flat grid, fewer sparks, no colour rings and a softer glow.
// Legacy: drawGeometryWorld 902-922 (layer order and bloom); the art itself lives in draw/.
import {t} from '../../lang/lang-api.ts';
import type {Ctx, DrawInfo, RoomView} from '../../render/render-api.ts';
import {makeCanvas} from '../../render/render-api.ts';
import type {Enemy, Pickup, Player, World} from '../../sim/sim-api.ts';
import './geometry.css';
import {GEO_ART} from './geometry.data.ts';
import {geoPart, type GeoRoom} from './geometry-state.ts';
import {drawGeoEnemy} from './draw/geo-enemy-art.ts';
import {GEO_FIELD} from './draw/geo-grid.ts';
import {GeoScene} from './draw/geo-scene.ts';
import {drawGeoDoors, drawGeoMarks, drawGeoPickup, drawGeoShip, drawGeoShots, type GeoPainter} from
  './draw/geo-stage-art.ts';

// The light layer: neon lines drawn with the world transform, then composited with a downsampled bloom.
class GeoLight {
  private canvas: HTMLCanvasElement | null = null;
  private bloom: HTMLCanvasElement | null = null;
  private wide: HTMLCanvasElement | null = null;
  private filters = false;
  g: CanvasRenderingContext2D | null = null;

  begin(main: Ctx): void {
    const w = main.canvas.width, h = main.canvas.height;
    if (!this.canvas) this.create();
    const c = this.canvas as HTMLCanvasElement, g = this.g as CanvasRenderingContext2D;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(main.getTransform());
    g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  private create(): void {
    this.canvas = makeCanvas(1, 1); this.bloom = makeCanvas(1, 1); this.wide = makeCanvas(1, 1);
    this.g = this.canvas.getContext('2d');
    const probe = this.bloom.getContext('2d');
    if (probe) { probe.filter = 'blur(1px)'; this.filters = probe.filter === 'blur(1px)'; probe.filter = 'none'; }
  }

  // Bloom (a blurred, downsampled copy added on top), then the sharp lines.
  compose(main: Ctx, d: DrawInfo, strength: number): void {
    const c = this.canvas;
    if (!c || !this.g) return;
    main.save();
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.imageSmoothingEnabled = true;
    if (d.glow && strength > 0) this.glow(main, c, d, strength);
    main.globalAlpha = 1; main.globalCompositeOperation = 'source-over';
    main.drawImage(c, 0, 0);
    main.restore();
  }

  private glow(main: Ctx, c: HTMLCanvasElement, d: DrawInfo, strength: number): void {
    const unit = Math.max(0.5, d.view.scale * d.view.dpr), bloom = shrink(this.bloom, c, 3);
    const wideA = Math.min(1, (d.effects ? 0.72 : 0.42) * strength), tightA = Math.min(1, 0.65 * strength);
    main.globalCompositeOperation = 'lighter';
    if (!bloom) return;
    if (this.filters) {
      main.filter = `blur(${(4.5 * unit).toFixed(1)}px)`; main.globalAlpha = wideA;
      main.drawImage(bloom, 0, 0, c.width, c.height);
      main.filter = `blur(${(1.5 * unit).toFixed(1)}px)`; main.globalAlpha = tightA;
      main.drawImage(bloom, 0, 0, c.width, c.height);
      main.filter = 'none';
      return;
    }
    // No canvas filters: a much smaller copy, stretched back up, makes the wide glow.
    const wide = shrink(this.wide, bloom, 4);
    main.globalAlpha = wideA;
    if (wide) main.drawImage(wide, 0, 0, c.width, c.height);
    main.globalAlpha = tightA;
    main.drawImage(bloom, 0, 0, c.width, c.height);
  }
}

// Copy `src` into `dst` at 1/n size; returns dst, or null when it cannot draw.
function shrink(dst: HTMLCanvasElement | null, src: HTMLCanvasElement, n: number): HTMLCanvasElement | null {
  const g = dst?.getContext('2d');
  if (!dst || !g) return null;
  const w = Math.max(1, Math.round(src.width / n)), h = Math.max(1, Math.round(src.height / n));
  if (dst.width !== w || dst.height !== h) { dst.width = w; dst.height = h; }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.imageSmoothingEnabled = true;
  g.drawImage(src, 0, 0, w, h);
  return dst;
}

const scene = new GeoScene(), light = new GeoLight();
let backdrop: {g: Ctx; fill: CanvasGradient} | null = null;
let paint: GeoPainter | null = null;

// What the stage art borrows from the shared renderer this frame.
function painter(d: DrawInfo): GeoPainter {
  if (!paint) {
    paint = {t: 0, coop: false, upright: (g, x, y, fn) => d.upright(g, x, y, fn),
      text: (g, text, x, y, color) => d.kit.text(g, text, x, y, 1, color, 'center'), say: id => t(id),
      protection: (g, p) => d.kit.protection(g, p, true)};
  }
  paint.t = scene.time; paint.coop = d.coop;
  return paint;
}

function drawFloor(g: Ctx, w: World, d: DrawInfo): boolean {
  scene.frame(w, d.dt, d.effects);
  painter(d);
  g.fillStyle = GEO_ART.surround; g.fillRect(-960, -560, 2880, 1680);
  if (backdrop?.g !== g) {
    const fill = g.createRadialGradient(480, 280, 50, 480, 280, 560);
    fill.addColorStop(0, GEO_ART.backdropIn); fill.addColorStop(1, GEO_ART.backdropOut);
    backdrop = {g, fill};
  }
  g.fillStyle = backdrop.fill; g.fillRect(GEO_FIELD.x, GEO_FIELD.y, GEO_FIELD.w, GEO_FIELD.h);
  scene.grid.draw(g);
  light.begin(g);
  return true;
}

// Exits are open where the circuit lists a portal.
function openSides(w: World): boolean[] {
  const portals = w.circuit.portals ?? [];
  return [0, 1, 2, 3].map(i => portals.some(p => p.side === i));
}

export const GEOMETRY_VIEW: RoomView = {
  id: 'geometry',
  rail: null,
  surround(g: Ctx, _w: World, d: DrawInfo): boolean {
    g.fillStyle = GEO_ART.surround; g.fillRect(0, 0, d.view.w, d.view.h);
    return true;
  },
  floor: drawFloor,
  doors(_g: Ctx, w: World): boolean {
    if (light.g) drawGeoDoors(light.g, w, openSides(w));
    return true;
  },
  below(_g: Ctx, w: World): void {
    const r = w.room as GeoRoom | null;
    if (light.g && r?.marks?.length) drawGeoMarks(light.g, r.marks, scene.time);
  },
  pickup(_g: Ctx, item: Pickup, _w: World, d: DrawInfo): boolean {
    if (light.g) drawGeoPickup(light.g, item, paint ?? painter(d));
    return true;
  },
  enemy(_g: Ctx, e: Enemy, w: World): boolean {
    const part = geoPart(e);
    if (!part) return false;
    if (light.g) drawGeoEnemy(light.g, e, part, scene.time, scene.trail(`e${e.id}`), w.t);
    return true;
  },
  player(_g: Ctx, p: Player, _w: World, d: DrawInfo): boolean {
    if (light.g && p.deadT <= 0) drawGeoShip(light.g, p, scene.trail(`p${p.pid}`), false, paint ?? painter(d));
    return true;
  },
  shots(_g: Ctx, w: World): boolean {
    if (light.g) drawGeoShots(light.g, w);
    return true;
  },
  above(g: Ctx, _w: World, d: DrawInfo): void {
    if (!light.g) return;
    scene.fx.draw(light.g, d.effects);
    light.compose(g, d, scene.look.glow);
  },
  fx(e): void { scene.handle(e); },
};
