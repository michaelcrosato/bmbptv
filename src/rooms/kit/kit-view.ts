// The room kit's drawing side: what kit rooms' views share. Shapes as data, labels, cached floor layers, the studio
// doors once exits open, the small human enemies, the contestant with room props, windup lines, the get-ready line and
// protection rings. Room views
// import this instead of render-api (the Kit* types are the renderer's). Presentation only: normal Math is fine.
import {t, upper} from '../../lang/lang-api.ts';
import type {Ctx, DrawInfo, RoomView} from '../../render/render-api.ts';
import type {Enemy, Player, World} from '../../sim/sim-api.ts';
import type {KitEnemy, KitState, Shape} from './kit-api.ts';

export type KitCtx = Ctx;
export type KitDrawInfo = DrawInfo;
export type KitRoomView = RoomView;

const TAU = Math.PI * 2;

export function fill(g: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

export function oval(g: Ctx, x: number, y: number, rx: number, ry: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
  g.fill();
}

export function stroke(g: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, width = 1): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

export function hoop(g: Ctx, x: number, y: number, r: number, color: string, width = 2): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, TAU);
  g.stroke();
}

// Show text: bold monospace with a dark drop shadow, centred. With `d` it is drawn upright for the camera.
export function label(g: Ctx, text: string, x: number, y: number, size: number, color: string,
  d: DrawInfo | null = null, maxWidth?: number): void {
  const shown = upper(text); // labels show in capitals; lines keep their natural case
  const paint = () => {
    g.font = `bold ${size}px "Courier New", monospace`;
    g.textAlign = 'center';
    g.fillStyle = '#081320';
    g.fillText(shown, x + 1, y + 1, maxWidth);   // a longer translation is squeezed to fit, never cut
    g.fillStyle = color;
    g.fillText(shown, x, y, maxWidth);
  };
  if (d) d.upright(g, x, y, paint); else paint();
}

// Draw vector art (a Shape list) around (x, y). `swap` replaces colours (a hit flash).
export function drawShapes(g: Ctx, shapes: readonly Shape[], x: number, y: number,
  swap: Readonly<Record<string, string>> | null = null): void {
  const c = (color: string) => swap?.[color] ?? color;
  g.save();
  g.translate(x, y);
  for (const s of shapes) {
    if (s[0] === 'r') fill(g, s[1], s[2], s[3], s[4], c(s[5]));
    else if (s[0] === 'e') oval(g, s[1], s[2], s[3], s[4], c(s[5]));
    else if (s[0] === 'l') stroke(g, s[1], s[2], s[3], s[4], c(s[5]), s[6]);
    else if (s[0] === 'o') hoop(g, s[1], s[2], s[3], c(s[4]), s[5]);
    else label(g, s[1], s[2], s[3], s[4], c(s[5]));
  }
  g.restore();
}

// The studio doors, only once an exit opens: until then the room's own floor art shows through (its title and
// signage sit where the doors are). Legacy drew doors only on sides with a live portal.
export function exitDoors(g: Ctx, w: World, d: DrawInfo): boolean {
  if (w.circuit.portals.length) d.kit.doors(g, w);
  return true;
}

// A layer painted once and reused (floors): repainted only when `key` changes.
const layers: Record<string, {key: string; canvas: HTMLCanvasElement}> = {};
export function cachedLayer(name: string, key: string, w: number, h: number, scale: number,
  paint: (g: Ctx) => void): HTMLCanvasElement {
  const have = layers[name];
  if (have && have.key === key) return have.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const g = canvas.getContext('2d') as Ctx;
  g.scale(scale, scale);
  paint(g);
  layers[name] = {key, canvas};
  return canvas;
}

// The kit room's state in a World, or null.
export function kitWorld<R extends KitState>(w: World): R | null {
  const st = w.room as R | null;
  return st && typeof st === 'object' && 'stage' in st && 'stats' in st ? st : null;
}
export const kitEnemyOf = <E extends KitEnemy>(e: Enemy): E | null => e.room as E | null;

// An actor's frame: pulsing while it fades in, with a shadow. The renderer already stands every actor upright for
// the camera (a second upright turn laid actors on their side in the turned portrait view).
export function actorFrame(g: Ctx, e: Enemy, _d: DrawInfo, paint: () => void): void {
  g.save();
  g.translate(e.x, e.y);
  if (e.spawn > 0) g.globalAlpha = 0.45 + 0.4 * Math.sin(e.spawn * 20) ** 2;
  oval(g, 3, e.r * 0.65, e.r * 0.92, e.r * 0.4, '#07132270');
  paint();
  g.restore();
}

export interface HumanLook { suit: string; skin: string; brim: string; crown: string; pack: boolean }

// The small human enemies (legacy "others"): suit, head, hat, legs, a gun line toward its aim, maybe a pack.
export function drawHuman(g: Ctx, e: Enemy, d: DrawInfo, look: HumanLook): void {
  actorFrame(g, e, d, () => {
    fill(g, -7, -9, 14, 21, e.hit > 0 ? '#ffe7b0' : look.suit);
    fill(g, -6, -20, 12, 12, look.skin);
    fill(g, -10, -24, 20, 5, look.brim);
    fill(g, -7, -29, 14, 7, look.crown);
    fill(g, -8, 12, 6, 8, '#29364b');
    fill(g, 2, 12, 6, 8, '#29364b');
    const a = e.aim + d.view.rotation;
    stroke(g, 6, 0, Math.cos(a) * 23, Math.sin(a) * 23, '#273647', 5);
    if (look.pack) { fill(g, -e.r, -5, e.r * 2, e.r, '#93806c'); fill(g, -4, -9, 8, 18, '#edc177'); }
  });
}

// A telegraphed attack: a faint line along the locked aim while the windup runs.
export function drawWindup(g: Ctx, e: Enemy, color: string, length = 100): void {
  const k = kitEnemyOf(e);
  if (!k || k.windup <= 0) return;
  g.save();
  g.globalAlpha = 0.4;
  stroke(g, e.x, e.y, e.x + Math.cos(e.heading) * length, e.y + Math.sin(e.heading) * length, color, 2);
  g.restore();
}

// A contestant: protection rings, shadow, a hop of `lift`, the flicker of hit protection, legs, body, head, visor,
// then the room's props and a two-tone gun line. Co-op players get a ring and their tag.
export function drawContestant(g: Ctx, p: Player, w: World, d: DrawInfo, body: string, lift: number,
  props: (g: Ctx) => void): void {
  drawProtection(g, p, d);
  g.save(); // already upright: the renderer's actor frame
  g.translate(p.x, p.y);
  oval(g, 2, 11, 13, 7, '#09162780');
  g.translate(0, -lift);
  if (p.invuln > 0 && Math.floor(w.t * 15) % 2 === 0) g.globalAlpha = 0.6;
  const stride = p.moving ? Math.sin(p.walk) * 3 : 0;
  fill(g, -8, 8 + stride, 6, 10, '#243c4e');
  fill(g, 2, 8 - stride, 6, 10, '#243c4e');
  fill(g, -9, -9, 18, 20, body);
  fill(g, -7, -21, 14, 14, '#edc294');
  fill(g, -5, -18, 10, 5, '#23394c');
  props(g);
  const a = p.aim + d.view.rotation, ex = Math.cos(a) * 21, ey = Math.sin(a) * 21;
  stroke(g, 4, -1, ex, ey, '#25384f', 6);
  stroke(g, 4, -3, ex, ey, body, 2);
  g.restore();
  if (w.players.filter(q => q.connected).length > 1) {
    hoop(g, p.x, p.y + 12, 20, PLAYER_COLORS[p.pid] ?? '#ffffff', 1.5);
    label(g, `P${p.pid + 1}`, p.x, p.y - 42, 9, PLAYER_COLORS[p.pid] ?? '#ffffff');
  }
}

const PLAYER_COLORS = ['#6ef1d2', '#ffd766', '#ff678d', '#b7a4ff'];

// A shield is a cyan ring; pickup protection a pulsing gold one.
export function drawProtection(g: Ctx, p: Player, d: DrawInfo): void {
  if (p.shield > 0) hoop(g, p.x, p.y - 4, 20, '#6ef1d2', 2);
  if (p.invulnerabilityT > 0) {
    const pulse = d.effects ? Math.sin(d.t * 8) * 2 : 0;
    hoop(g, p.x, p.y - 4, 24 + pulse, '#ffd766', 2);
  }
}

// The get-ready countdown above the local contestant, in the room's colour (the HUD prompt shows the controls).
export function drawReady(g: Ctx, w: World, d: DrawInfo, color: string): void {
  const st = kitWorld(w);
  if (!st || st.ready <= 0 || w.phase !== 'combat' || w.broadcast.briefing) return;
  const p = w.players[d.localPid], x = p && p.deadT <= 0 ? p.x : 480, y = p && p.deadT <= 0 ? p.y - 48 : 280;
  label(g, t('room.kit.get_ready', {seconds: Math.ceil(st.ready)}), x, y, 14, color, d);
}
