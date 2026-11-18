// Paint the Town's cel-shaded drawing kit: outlined polygons, rounded rects, ellipses, arcs and strokes from the
// room's vector data, the seven ink weapons, the contestant (a teal player or a pink enemy), the squid, a star and
// the room's lettering. Legacy inkPath/inkEllipse/inkRound/inkDrawWeapon/inkDrawContestant/xText (game.js 1753-1777,
// 2280). Presentation only.
import {upper} from '../../../lang/lang-api.ts';
import type {KitCtx} from '../../kit/kit-view.ts';
import {INK_BODY, INK_GUN_ART, INK_TRIM, INK_WEAPONS, type InkShape} from '../paint.data.ts';

const TAU = Math.PI * 2;
const OUTLINE = '#11182d';
export interface InkColors { ink?: string; body?: string; shade?: string }

function tint(color: string, c: InkColors): string {
  if (color === '$ink') return c.ink ?? '#24d7c4';
  if (color === '$body') return c.body ?? '#25d6c3';
  if (color === '$shade') return c.shade ?? INK_TRIM.player;
  return color;
}

function finish(g: KitCtx, fill: string, line: string, width: number): void {
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (line) { g.strokeStyle = line; g.lineWidth = width; g.lineJoin = 'round'; g.stroke(); }
}

export function inkRound(g: KitCtx, x: number, y: number, w: number, h: number, r: number, fill: string,
  line = OUTLINE, width = 3): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  finish(g, fill, line, width);
}

export function inkEllipse(g: KitCtx, x: number, y: number, rx: number, ry: number, fill: string, line = OUTLINE,
  width = 2.5): void {
  g.beginPath();
  g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
  finish(g, fill, line, width);
}

export function inkPath(g: KitCtx, pts: readonly number[], fill: string, line = OUTLINE, width = 3): void {
  g.beginPath();
  for (let i = 0; i + 1 < pts.length; i += 2) {
    if (i) g.lineTo(pts[i] as number, pts[i + 1] as number); else g.moveTo(pts[i] as number, pts[i + 1] as number);
  }
  g.closePath();
  finish(g, fill, line, width);
}

// Draw a shape list at the current origin, with the colour tokens filled in.
export function drawInk(g: KitCtx, shapes: readonly InkShape[], c: InkColors = {}): void {
  for (const s of shapes) {
    if (s[0] === 'p') inkPath(g, s[1], tint(s[2], c), s[3], s[4]);
    else if (s[0] === 'rr') inkRound(g, s[1], s[2], s[3], s[4], s[5], tint(s[6], c), s[7], s[8]);
    else if (s[0] === 'el') inkEllipse(g, s[1], s[2], s[3], s[4], tint(s[5], c), s[6], s[7]);
    else if (s[0] === 'arc') {
      g.beginPath();
      g.arc(s[1], s[2], s[3], s[4], s[5]);
      finish(g, '', s[6], s[7]);
    } else {
      g.beginPath();
      for (let i = 0; i + 1 < s[1].length; i += 2) {
        const x = s[1][i] as number, y = s[1][i + 1] as number;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      finish(g, '', s[2], s[3]);
    }
  }
}

const kindOf = (type: string) =>
  (Object.hasOwn(INK_WEAPONS, type) ? INK_WEAPONS[type as keyof typeof INK_WEAPONS].kind : 'shooter');

// An ink weapon at (x, y), turned by `a` and scaled.
export function inkWeaponArt(g: KitCtx, type: string, x: number, y: number, a = 0, scale = 1,
  color = '#24d7c4'): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(scale, scale);
  drawInk(g, INK_GUN_ART[kindOf(type)] ?? [], {ink: color});
  g.restore();
}

// The contestant at the current origin (already upright): shadow, striding legs, body, hair and face, then the
// weapon toward `aim` (a screen angle) with a hand.
export function inkContestant(g: KitCtx, body: string, enemy: boolean, weapon: string, aim: number,
  stride: number): void {
  inkEllipse(g, 2, 13, 17, 7, INK_TRIM.shadow, '');
  inkRound(g, -11, 9 + stride, 10, 11, 4, INK_TRIM.leg);
  inkRound(g, 2, 9 - stride, 12, 11, 4, INK_TRIM.leg);
  drawInk(g, INK_BODY, {body, shade: enemy ? INK_TRIM.enemy : INK_TRIM.player});
  inkWeaponArt(g, weapon, 5, 0, aim, 0.66, body);
  inkEllipse(g, 10 * Math.cos(aim), 2 + 10 * Math.sin(aim), 4, 4, INK_TRIM.hand);
}

// A five-pointed star (the mural stencils).
export function inkStar(g: KitCtx, x: number, y: number, r: number, fill: string): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
  finish(g, fill, OUTLINE, 2);
}

// The room's lettering: small text in a heavy sans, large text in the show face with a drop shadow; player tags get
// a dark outline. Drawn as given (callers set any upright frame).
// The room's lettering, in capitals (lines keep their natural case).
export function inkText(g: KitCtx, words: string, x: number, y: number, size: number, color: string): void {
  const text = upper(words);
  g.save();
  g.font = size < 15 ? `800 ${size}px system-ui, sans-serif` : `${size}px Showtime, Impact, sans-serif`;
  g.textAlign = 'center';
  if (size >= 15) { g.fillStyle = '#081320'; g.fillText(text, x + 1, y + 1); }
  if (/^P[1-4]$/.test(text)) { g.strokeStyle = OUTLINE; g.lineWidth = 2.5; g.strokeText(text, x, y); }
  g.fillStyle = color;
  g.fillText(text, x, y);
  g.restore();
}
