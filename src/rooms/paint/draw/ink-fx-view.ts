// Paint the Town's flying ink and floor items: ink blobs for every shot (teal for the players, pink for the enemy,
// sloshes bigger), the charger's fading line, ink bursts (a deterministic splash of blobs), and pickups as ink
// weapon cards or cel badges (BUBBLER, INK ARMOR...), blinking before they vanish. Legacy inkDrawEffects,
// inkDrawPickup and inkBurst (game.js 1706-1709, 1841-1853). Presentation only.
import {t, upper} from '../../../lang/lang-api.ts';
import type {Pickup, World} from '../../../sim/sim-api.ts';
import type {KitCtx, KitDrawInfo} from '../../kit/kit-view.ts';
import {INK_CHARGER, INK_PICKUP_NAMED, INK_PICKUP_SIGNS, INK_WEAPONS} from '../paint.data.ts';
import {inkEllipse, inkRound, inkText, inkWeaponArt} from './ink-shapes-view.ts';

const TAU = Math.PI * 2;
const BLOB_CAP = 650, BLINK = 3;

interface Blob { x: number; y: number; vx: number; vy: number; t: number; size: number; color: string }
interface Line { x: number; y: number; ex: number; ey: number; t: number }
const blobs: Blob[] = [], lines: Line[] = [];

// A burst of `count` blobs at golden-ratio angles (the same on every screen).
export function inkBurstFx(x: number, y: number, color: string, count: number): void {
  for (let i = 0, n = Math.min(count, BLOB_CAP); i < n; i++) {   // the count comes by event (a co-op host's too)
    const a = (i * 0.6180339 % 1) * TAU, v = 55 + (i % 4) * 28;
    blobs.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.28 + (i % 3) * 0.08, size: 3 + i % 4, color});
  }
  if (blobs.length > BLOB_CAP) blobs.splice(0, blobs.length - BLOB_CAP);
}

export function chargerFx(x: number, y: number, ex: number, ey: number): void {
  lines.push({x, y, ex, ey, t: INK_CHARGER.lineTime});
}

// Every player bullet and enemy shot as an ink blob along its flight.
export function drawInkShots(g: KitCtx, w: World): void {
  for (const b of w.bullets) if (!b.dead) inkBlob(g, b.x, b.y, b.vx, b.vy, b.r, b.type.endsWith('slosher'), false);
  for (const s of w.shots) if (!s.dead) inkBlob(g, s.x, s.y, s.vx, s.vy, s.r, s.type.endsWith('slosher'), true);
}

function inkBlob(g: KitCtx, x: number, y: number, vx: number, vy: number, r: number, slosh: boolean,
  hostile: boolean): void {
  g.save();
  g.translate(x, y);
  g.rotate(Math.atan2(vy, vx));
  inkEllipse(g, 0, 0, slosh ? 13 : Math.max(8, r * 1.6), slosh ? 9 : Math.max(4, r), hostile ? '#f048a7' : '#26debf',
    '#172038', 1.5);
  inkEllipse(g, 2, -2, 3, 1.6, hostile ? '#ffb4db' : '#b5ffdf', '');
  g.restore();
}

// Blobs fly and fade; charger lines fade. Advanced by presentation time.
export function drawInkEffects(g: KitCtx, d: KitDrawInfo): void {
  const dt = Math.min(0.1, d.dt);
  for (const l of lines) {
    l.t -= dt;
    if (l.t <= 0) continue;
    g.save();
    g.globalAlpha = l.t / INK_CHARGER.lineTime;
    g.lineCap = 'round';
    g.strokeStyle = '#173645';
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(l.x, l.y);
    g.lineTo(l.ex, l.ey);
    g.stroke();
    g.strokeStyle = '#39eaca';
    g.lineWidth = 7;
    g.stroke();
    g.restore();
  }
  for (const b of blobs) {
    b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.t <= 0) continue;
    g.save();
    g.globalAlpha = Math.min(1, b.t / 0.2);
    inkEllipse(g, b.x, b.y, b.size, b.size * 0.7, b.color, '');
    g.restore();
  }
  prune(lines);
  prune(blobs);
}

function prune(list: {t: number}[]): void {
  let n = 0;
  for (const item of list) if (item.t > 0) list[n++] = item;
  list.length = n;
}

export function clearInkEffects(): void { blobs.length = 0; lines.length = 0; }

// A pickup: an ink weapon card with its name, or a small badge; it bobs, and blinks in its last seconds.
export function drawInkPickup(g: KitCtx, item: Pickup, d: KitDrawInfo): void {
  if (item.t < BLINK && Math.floor(d.t * 8) % 2 === 0) return;
  const bob = d.effects ? Math.sin(d.t * 4 + item.bob) * 3 : 0, x = item.x, y = item.y + bob;
  d.upright(g, item.x, item.y, () => {
    const w = Object.hasOwn(INK_WEAPONS, item.type) ? INK_WEAPONS[item.type as keyof typeof INK_WEAPONS] : null;
    if (w) {
      inkEllipse(g, x, y + 16, 29, 10, '#11172d44', '');
      inkRound(g, x - 29, y - 26, 58, 49, 9, '#fff2cd', '#151a32', 3);
      inkWeaponArt(g, item.type, x - 17, y - 2, -0.28, 0.8);
      inkText(g, t(`room.paint.ink.${item.type}`), x, y + 37, 12, '#15213c');
      return;
    }
    // Money shows its dollar signs on the badge; anything else a plus, with its name below.
    const sign = INK_PICKUP_SIGNS[item.type];
    const named = (INK_PICKUP_NAMED as readonly string[]).includes(item.type);
    inkRound(g, x - 15, y - 14, 30, 28, 7, item.type === 'shield' ? '#5cf0d7' : '#ffdb3c');
    inkText(g, sign ?? '+', x, y + 6, 16, '#151a32');
    if (!sign) inkText(g, named ? t(`room.paint.pickup.${item.type}`) : upper(item.type), x, y + 30, 10, '#25334f');
  });
}
