// Drawing the rest of the neon arena (presentation only): the vector ship, pickups as glowing diamonds, shots as
// light streaks, the doors and double border along the real walls, and arrivals marked on the floor.
// Legacy: drawGeoPlayer 778-855 (ship verbatim), drawGeoPickup 856-870, drawGeoShots 871-883, drawGeoDoors 732-751.
import {sin, TAU} from '../../../core/core-api.ts';
import type {Bullet, Pickup, Player, Shot, World} from '../../../sim/sim-api.ts';
import {
  GEO_ART, GEO_COLORS, GEO_PICKUP_GLYPHS, GEO_PICKUP_ITEMS, GEO_PICKUP_SHAPE, GEO_PLAYER_COLORS, GEO_SHAPES, GEO_SHIP,
  GEO_WEAPON_COLORS, type GeoType,
} from '../geometry.data.ts';
import type {GeoMark} from '../geometry-state.ts';
import {geoNeon, geoPath} from './geo-enemy-art.ts';
import {geoRing} from './geo-particles.ts';

type G = CanvasRenderingContext2D;
type Pts = readonly (readonly [number, number])[];
// What the stage art borrows from the shared renderer: upright text and the protection rings.
export interface GeoPainter {
  t: number;
  coop: boolean;
  upright(g: G, x: number, y: number, paint: () => void): void;
  text(g: G, text: string, x: number, y: number, color: string): void;
  say(id: string): string;                  // a line in the player's language
  protection(g: G, p: Player): void;
}

function poly(g: G, pts: Pts, close = true): void {
  g.beginPath();
  pts.forEach((p, i) => { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
  if (close) g.closePath();
}

export function drawGeoShip(g: G, p: Player, trail: Pts, hit: boolean, pt: GeoPainter): void {
  const col = (pt.coop ? GEO_PLAYER_COLORS[p.pid] : undefined) ?? GEO_PLAYER_COLORS[0], t = pt.t;
  pt.protection(g, p);
  if (trail.length > 1) {
    g.globalAlpha = 0.4; geoPath(g, trail, 0, 0, 1, 0, false); g.strokeStyle = GEO_SHIP.trail; g.lineWidth = 2.4;
    g.stroke();
  }
  const outline = hit ? '#ffffff' : col;
  if (p.invuln > 0 || p.shield > 0) {
    g.globalAlpha = 0.25 + 0.13 * sin(t * 5); geoRing(g, p.x, p.y, 24, col, 1.2);
    if (p.shield > 0) geoRing(g, p.x, p.y, 28, GEO_SHIP.shield, 1);
  }
  g.globalAlpha = 1;
  g.save(); g.translate(p.x, p.y); g.rotate(p.aim);
  shipBody(g, outline, t, p.pid);
  g.restore();
  g.globalAlpha = 0.24; geoPath(g, GEO_PICKUP_SHAPE, p.x, p.y, 16.5, 0.78539816339 + p.aim);
  g.fillStyle = outline; g.fill();
  g.globalAlpha = 1;
  if (pt.coop) pt.upright(g, p.x, p.y, () => pt.text(g, `P${p.pid + 1}`, p.x, p.y - 32, col));
}

function shipBody(g: G, outline: string, t: number, pid: number): void {
  const pulse = 0.86 + 0.14 * sin(t * 6.2);
  poly(g, GEO_SHIP.body); g.fillStyle = GEO_SHIP.core; g.fill();
  g.strokeStyle = outline; g.lineWidth = 2.2; g.stroke();
  g.beginPath(); g.arc(-3.5, 0, 4.3, 0, TAU); g.fillStyle = GEO_SHIP.cockpit; g.fill(); g.stroke();
  g.beginPath();
  for (const fin of GEO_SHIP.fins) fin.forEach((q, i) => { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
  g.lineWidth = 1.4; g.stroke();
  poly(g, GEO_SHIP.barrel); g.fillStyle = GEO_SHIP.barrelFill; g.fill(); g.stroke();
  poly(g, GEO_SHIP.muzzle); g.fillStyle = GEO_SHIP.muzzleFill; g.globalAlpha = 0.45 * pulse; g.fill();
  g.globalAlpha = 1; g.stroke();
  g.beginPath(); g.moveTo(9.5, 0); g.lineTo(21.5, 0); g.strokeStyle = GEO_SHIP.beam; g.lineWidth = 1.1;
  g.globalAlpha = 0.55 + 0.2 * sin(t * 8.5); g.stroke(); g.globalAlpha = 1;
  poly(g, GEO_SHIP.engine); g.fillStyle = GEO_SHIP.engineFill; g.fill();
  g.strokeStyle = outline; g.lineWidth = 1.4; g.stroke();
  g.beginPath(); g.moveTo(-17.2, 0); g.lineTo(-21.5, 0); g.strokeStyle = GEO_SHIP.exhaust; g.lineWidth = 1.2;
  g.globalAlpha = 0.6 + 0.24 * sin(t * 10 + pid); g.stroke(); g.globalAlpha = 1;
}

function pickupColor(type: string): string {
  if (type === 'geom') return GEO_ART.gem;
  if (type === 'invulnerability') return GEO_ART.star;
  return GEO_WEAPON_COLORS[type] ?? (type === 'nuke' ? GEO_ART.nuke : type === 'shield' ? GEO_ART.shieldItem :
    GEO_ART.prize);
}

// Pickups blink in their last 1.5 seconds. Gems are small filled diamonds; everything else is labelled.
export function drawGeoPickup(g: G, item: Pickup, pt: GeoPainter): void {
  if (item.t < 1.5 && Math.floor(pt.t * 6) % 2) return;
  const gem = item.type === 'geom', col = pickupColor(item.type);
  const y = item.y + sin(pt.t * 3 + item.bob) * (gem ? 1.5 : 3);
  g.globalAlpha = gem ? 0.9 : 0.82;
  geoPath(g, GEO_PICKUP_SHAPE, item.x, y, gem ? 3.3 : 10);
  geoNeon(g, col, gem ? 1.2 : 1.5, false);
  if (gem) { g.globalAlpha = 0.65; g.fillStyle = col; g.fill(); g.globalAlpha = 1; return; }
  const glyph = GEO_PICKUP_GLYPHS[item.type] ?? '$';
  const named = (GEO_PICKUP_ITEMS as readonly string[]).includes(item.type);
  const label = pt.say(named ? `room.geometry.pickup.${item.type}` : glyph === '+' ? `weapon.${item.type}.short`
    : 'room.geometry.pickup.prize');
  g.globalAlpha = 1;
  pt.upright(g, item.x, y, () => { pt.text(g, label, item.x, y - 19, col); pt.text(g, glyph, item.x, y - 3, col); });
}

// Player shots as twin light streaks with a white tip; enemy shots as rings.
export function drawGeoShots(g: G, w: World): void {
  for (const b of w.bullets) if (!b.dead) shotStreak(g, b);
  g.globalAlpha = 1;
  for (const s of w.shots as readonly Shot[]) { if (!s.dead) geoRing(g, s.x, s.y, s.r, GEO_ART.enemyShot, 1.8); }
}

function shotStreak(g: G, b: Bullet): void {
  const l = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1, nx = b.vx / l, ny = b.vy / l;
  const color = GEO_WEAPON_COLORS[b.weapon] ?? GEO_ART.shot, laser = b.weapon === 'laser';
  const len = laser ? 32 : b.weapon === 'rocket' ? 20 : 16, width = laser ? (b.r || 3) / 3 : 1;
  g.globalAlpha = 0.22; g.strokeStyle = color; g.lineWidth = 5 * width;
  g.beginPath(); g.moveTo(b.x - nx * len, b.y - ny * len); g.lineTo(b.x, b.y); g.stroke();
  g.globalAlpha = 1; g.lineWidth = 1.3 * width; g.strokeStyle = b.weapon === 'blaster' ? GEO_ART.blaster : color;
  g.beginPath();
  for (const side of [-1, 1]) {
    const ox = -ny * 2 * side * width, oy = nx * 2 * side * width;
    g.moveTo(b.x - nx * len + ox, b.y - ny * len + oy); g.lineTo(b.x + ox, b.y + oy);
  }
  g.stroke();
  g.fillStyle = GEO_ART.tip; g.fillRect(b.x - 1, b.y - 1, 2, 2);
}

const DOORS = [{x: 480, y: 16, a: 0}, {x: 954, y: 280, a: TAU / 4}, {x: 480, y: 544, a: TAU / 2},
  {x: 6, y: 280, a: -TAU / 4}] as const;

// Door brackets (green with a chevron when open, pink while an arrival is coming, blue otherwise) and a thin double
// border along the real walls, open at each door.
export function drawGeoDoors(g: G, w: World, open: readonly boolean[]): void {
  DOORS.forEach((d, i) => {
    const door = w.doors[i as 0 | 1 | 2 | 3], isOpen = !!open[i];
    const col = isOpen ? GEO_ART.doorOpen : door.warn > 0 ? GEO_ART.doorWarn : GEO_ART.doorIdle;
    g.save(); g.translate(d.x, d.y); g.rotate(d.a); g.globalAlpha = isOpen ? 1 : 0.85;
    poly(g, [[-44, 15], [-44, -15], [44, -15], [44, 15]], false); geoNeon(g, col, 1.4, false);
    if (!isOpen) {
      g.globalAlpha = 0.5; g.beginPath(); g.moveTo(-40 + 36 * door.open, 3); g.lineTo(40 - 36 * door.open, 3);
      g.strokeStyle = col; g.lineWidth = 1.2; g.stroke();
    } else { g.globalAlpha = 0.9; poly(g, [[-8, 10], [0, 0], [8, 10]], false); geoNeon(g, col, 2, false); }
    g.restore();
  });
  for (const inset of [0, 4]) {
    const l = 3 + inset, t = 13 + inset, r = 957 - inset, b = 547 - inset;
    g.globalAlpha = inset ? 0.26 : 0.75; g.strokeStyle = GEO_ART.border; g.lineWidth = inset ? 0.7 : 1.3;
    g.beginPath();
    g.moveTo(437, t); g.lineTo(l, t); g.lineTo(l, 237); g.moveTo(l, 323); g.lineTo(l, b); g.lineTo(437, b);
    g.moveTo(523, b); g.lineTo(r, b); g.lineTo(r, 323); g.moveTo(r, 237); g.lineTo(r, t); g.lineTo(523, t);
    g.stroke();
  }
  g.globalAlpha = 1;
}

// A marked arrival: a closing ring and the faint shape of what is about to form there.
export function drawGeoMarks(g: G, marks: readonly GeoMark[], t: number): void {
  for (const m of marks) {
    const type = (Object.hasOwn(GEO_COLORS, m.type) ? m.type : 'geoBlackhole') as GeoType;
    const col = Object.hasOwn(GEO_COLORS, m.type) ? GEO_COLORS[type] : GEO_ART.doorWarn;
    const f = Math.max(0, Math.min(1, m.t / 0.6));
    g.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * sin(t * 18));
    geoRing(g, m.x, m.y, 10 + 30 * f, col, 1);
    g.globalAlpha = 0.3;
    geoPath(g, GEO_SHAPES[type], m.x, m.y, 7 + 5 * (1 - f), t * 3);
    geoNeon(g, col, 1, false);
    g.beginPath(); g.moveTo(m.x - 5, m.y); g.lineTo(m.x + 5, m.y); g.moveTo(m.x, m.y - 5); g.lineTo(m.x, m.y + 5);
    g.lineWidth = 0.8; g.stroke();
  }
  g.globalAlpha = 1;
}
