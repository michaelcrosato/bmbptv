// Arrows at the screen edge pointing to what matters off screen: teammates, open exits, your gifts, the room's
// own targets (relays, humans, balls...) and the last few enemies (legacy adaptiveMarkers 7277-7301). Labels use
// the pixel font now, like the rest of the canvas HUD.
import {lineText, t, upper} from '../../lang/lang-api.ts';
import type {Portal, RoomMarker, World} from '../../sim/sim-api.ts';
import {line, type Ctx} from '../sprites/pixel-kit.ts';
import type {TextCache} from '../sprites/text-cache.ts';
import {EXIT_RING_SPOTS} from '../arena/arena-art.data.ts';

export interface MarkerTarget { x: number; y: number; label: string; color: string; priority: number }
export interface PlacedMarker { x: number; y: number; angle: number; label: string; color: string }
export interface MarkerBox { w: number; h: number; safe: {t: number; r: number; b: number; l: number} }

const CYAN = '#6ef1d2', PINK = '#ff678d';
export const MARKER_LIMIT = 6;
const SPACING = 37;

// exits: the room's own exit ring points by door side (RoomView.exitPoints), else the studio's.
export function markerTargets(w: World, localPid: number, portals: readonly Portal[], room: readonly RoomMarker[],
  seatColors: readonly string[], unmarked: readonly string[] = [],
  exits: readonly {x: number; y: number}[] | null = null): MarkerTarget[] {
  const out: MarkerTarget[] = [];
  if (w.players.length > 1) {
    for (const q of w.players) {
      if (q.pid === localPid || !q.connected || q.hp <= 0 || q.deadT > 0) continue;
      out.push({x: q.x, y: q.y, label: upper(t('arena.marker.player', {seat: String(q.pid + 1)})),
        color: seatColors[q.pid] ?? CYAN, priority: 0});
    }
  }
  // Exits point at their ring just inside the door, so an exit already in view gets no arrow.
  for (const port of portals) {
    const [sx, sy] = EXIT_RING_SPOTS[port.side] as readonly [number, number];
    const at = exits?.[port.side], secret = port.kind === 'secret';
    const label = upper(t(secret ? 'arena.marker.secret' : 'arena.marker.exit'));
    out.push({x: at?.x ?? sx, y: at?.y ?? sy, label, color: secret ? PINK : CYAN, priority: 1});
  }
  if (w.phase === 'intermission') {
    for (const gift of w.team.gifts) {
      if (gift.owner !== localPid || gift.taken) continue;
      out.push({x: gift.x, y: gift.y, label: upper(t('arena.marker.gift')), color: CYAN, priority: 1});
    }
  }
  for (const m of room) out.push({x: m.x, y: m.y, label: lineText(m.label), color: m.color || CYAN, priority: 2});
  const left = w.enemies.filter(e => !e.dead && !e.claimable && !unmarked.includes(e.type));
  if (left.length <= 3) for (const e of left) out.push({x: e.x, y: e.y, label: '!', color: PINK, priority: 3});
  const me = w.players[localPid];
  const d2 = (t: MarkerTarget) => me ? (t.x - me.x) * (t.x - me.x) + (t.y - me.y) * (t.y - me.y) : 0;
  return out.sort((a, b) => a.priority - b.priority || d2(a) - d2(b));
}

// Screen spots for the targets that are off screen, kept inside the HUD-free band and apart from each other.
export function placeMarkers(targets: readonly MarkerTarget[],
  project: (x: number, y: number) => {x: number; y: number}, box: MarkerBox, limit = MARKER_LIMIT): PlacedMarker[] {
  const {w, h, safe} = box, placed: PlacedMarker[] = [];
  const l = safe.l + 27, r = w - safe.r - 27, t = safe.t + 122, b = h - safe.b - 90;
  for (const q of targets) {
    const v = project(q.x, q.y);
    if (v.x >= safe.l + 10 && v.x <= w - safe.r - 10 && v.y >= safe.t + 10 && v.y <= h - safe.b - 10) continue;
    const x = Math.max(l, Math.min(r, v.x)), y = Math.max(t, Math.min(b, v.y));
    if (placed.some(a => (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y) < SPACING * SPACING)) continue;
    placed.push({x, y, angle: Math.atan2(v.y - y, v.x - x), label: q.label, color: q.color});
    if (placed.length >= limit) break;
  }
  return placed;
}

export function drawMarkers(g: Ctx, placed: readonly PlacedMarker[], text: TextCache): void {
  for (const m of placed) {
    const c = Math.cos(m.angle), s = Math.sin(m.angle);
    const px = (x: number, y: number) => m.x + x * c - y * s, py = (x: number, y: number) => m.y + x * s + y * c;
    line(g, px(-4, -4), py(-4, -4), px(2, 0), py(2, 0), m.color, 1.5);
    line(g, px(2, 0), py(2, 0), px(-4, 4), py(-4, 4), m.color, 1.5);
    text.draw(g, m.label, m.x, m.y + 9, 1, m.color, 'center');
  }
}
