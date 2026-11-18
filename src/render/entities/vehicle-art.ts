// Tanks, jeeps and Hueys, for enemies, for the player's own ride and for rides left behind (legacy 3171,
// 3194-3267). Each body draws exactly one ground shadow. The claimable wreck shows the BOARD prompt and its
// countdown; a friendly ride shows its team ring and one armour pip per hit it can take.
import {t, upper} from '../../lang/lang-api.ts';
import {ellipse, line, rect, ring, type Ctx} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';

const CYAN = '#6ef1d2', PINK = '#ff678d', GOLD = '#ffd766';

// What drawing a vehicle reads; an Enemy has every field.
export interface VehiclePose {
  type: string; x: number; y: number; heading: number; aim: number; walk: number; hit: number; hp: number;
  maxHp: number; seed: number;
}

export function drawTank(g: Ctx, v: VehiclePose, muzzle: boolean, sc: Scene): void {
  const x = Math.round(v.x), y = Math.round(v.y), s = Math.floor(v.walk) % 2 * 3;
  g.drawImage(sc.sprites.shadow(24, 7, '#08151d78'), x - 24, y + 14);
  for (const side of [-1, 1]) {
    const tx = x + side * 20 - 6;
    rect(g, tx - 2, y - 22, 16, 44, '#081821'); rect(g, tx, y - 21, 12, 42, '#46535a');
    for (let n = 0; n < 7; n++) {
      rect(g, tx, y - 19 + n * 6 + s, 12, 2, '#9eaa9d'); rect(g, tx + 2, y - 17 + n * 6 + s, 8, 2, '#243842');
    }
  }
  rect(g, x - 19, y - 21, 38, 41, '#664936'); rect(g, x - 17, y - 20, 34, 35, v.hit > 0 ? '#ffffd4' : '#a67544');
  rect(g, x - 15, y - 19, 30, 4, '#e5b46e'); rect(g, x - 13, y + 9, 26, 7, '#4d4140');
  rect(g, x - 13, y - 10, 26, 21, '#c89755');
  rect(g, x - 10, y - 10, 20, 3, '#f5d296'); rect(g, x - 9, y - 5, 18, 10, '#3b484b');
  rect(g, x - 6, y - 3, 12, 3, '#faac65');
  sc.guns.draw(g, x, y - 1, v.aim + sc.rot, GOLD, muzzle, true);
  for (const xx of [-14, 12]) rect(g, x + xx, y + 15, 3, 3, PINK);
  if (v.hp < v.maxHp) {
    rect(g, x - 23, y - 29, 46, 4, '#0c1720'); rect(g, x - 23, y - 29, 46 * Math.max(0, v.hp) / v.maxHp, 4, GOLD);
  }
}

function jeepBody(g: Ctx, base: string, light: string, tail: string): void {
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      rect(g, sx * 18 - 5, sy * 14 - 7, 10, 15, '#08141c'); rect(g, sx * 18 - 3, sy * 14 - 5, 6, 11, '#38454a');
      rect(g, sx * 18 - 3, sy * 14 - 4, 6, 2, '#7c887d'); rect(g, sx * 18 - 3, sy * 14 + 3, 6, 2, '#7c887d');
    }
  }
  rect(g, -17, -25, 34, 49, '#101b21'); rect(g, -15, -23, 30, 44, base); rect(g, -14, -22, 28, 3, light);
  rect(g, -14, -21, 4, 16, light); rect(g, 10, -21, 4, 16, '#555e47'); rect(g, -9, -20, 18, 12, base);
  rect(g, -12, -8, 24, 4, '#172c31'); rect(g, -11, -7, 9, 2, '#9bc1b5'); rect(g, 2, -7, 9, 2, '#78aca8');
  rect(g, -11, -3, 22, 19, '#1d3030'); rect(g, -9, 6, 7, 8, '#535d47'); rect(g, 2, 6, 7, 8, '#535d47');
  rect(g, -12, -2, 3, 21, light); rect(g, 9, -2, 3, 21, light); rect(g, -10, 17, 20, 3, base);
  rect(g, -14, 2, 28, 3, '#142829'); rect(g, -13, 2, 26, 1, light); rect(g, -10, -1, 6, 5, '#bb9e76');
  rect(g, -6, 20, 12, 7, '#0c171d'); rect(g, -4, 21, 8, 5, '#59604c'); rect(g, -2, 22, 4, 3, '#a9ac83');
  rect(g, -18, -27, 36, 3, '#2a3b3f'); rect(g, -13, -24, 5, 3, '#fff0ad'); rect(g, 8, -24, 5, 3, '#fff0ad');
  for (let i = 0; i < 5; i++) rect(g, -6 + i * 3, -25, 1, 4, '#18292b');
  rect(g, -13, 20, 4, 2, tail); rect(g, 9, 20, 4, 2, tail);
}

export function drawJeep(g: Ctx, v: VehiclePose, friendly: boolean, muzzle: boolean, sc: Scene): void {
  const x = Math.round(v.x), y = Math.round(v.y);
  g.drawImage(sc.sprites.shadow(28, 9, '#050f188c'), x - 28, y + 5);
  g.save(); g.translate(x, y); g.rotate(v.heading + sc.rot + Math.PI / 2);
  jeepBody(g, v.hit > 0 ? '#fff6c2' : friendly ? '#549277' : '#77754c', friendly ? '#a6d5a3' : '#b6b176',
    friendly ? CYAN : PINK);
  g.restore();
  // The turret aims on its own, like the twin-stick player.
  sc.guns.draw(g, x, y - 2, v.aim + sc.rot, PINK, muzzle, true);
}

function heliBody(g: Ctx, base: string, light: string, tail: string, t: number): void {
  rect(g, -35, -3, 24, 6, '#0a1921'); rect(g, -34, -2, 22, 4, base); rect(g, -34, -2, 18, 1, light);
  rect(g, -33, -7, 4, 14, base); rect(g, -34, -8, 6, 3, light);
  line(g, -34, -9, -34, 9, '#d3dbc08c', 2); line(g, -39, 0, -29, 0, '#e2ddc18c', 2);
  rect(g, -14, -12, 30, 25, '#0b1b22'); rect(g, -15, -8, 37, 17, '#0a1720');
  rect(g, -13, -10, 28, 21, base); rect(g, -13, -9, 23, 3, light); rect(g, -14, -5, 35, 11, base);
  rect(g, 12, -8, 9, 16, '#273d40'); rect(g, 15, -6, 7, 12, '#5c9b9c'); rect(g, 17, -5, 4, 6, '#b4e6cc');
  rect(g, 10, -8, 2, 16, '#a9b381'); rect(g, -8, -8, 12, 15, '#1d3a35'); rect(g, -7, -7, 10, 13, '#3c6754');
  rect(g, -7, -6, 5, 10, '#8b9e65'); rect(g, -3, -5, 4, 5, '#c2ac83'); rect(g, 2, -7, 3, 13, '#c0bc7c');
  rect(g, -15, -6, 4, 12, '#4e6142'); rect(g, -12, 7, 23, 3, '#455942');
  for (const side of [-1, 1]) {
    line(g, -7, side * 9, -8, side * 16, '#344b47', 2); line(g, 10, side * 8, 11, side * 16, '#344b47', 2);
    rect(g, -15, side * 16 - 1, 38, 3, '#10232b'); rect(g, -13, side * 16 - 1, 33, 1, '#b7c3a1');
  }
  rect(g, -12, -14, 16, 4, '#4d5b41'); rect(g, -11, -14, 13, 1, '#c3c48c'); rect(g, -6, -4, 5, 8, '#162a2f');
  g.save(); g.translate(-4, 0); g.rotate(t * 39);
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * 0.25; rect(g, -30, -3, 60, 6, '#d5ddc0');
  g.globalAlpha = alpha * 0.85; rect(g, -29, -1, 58, 2, '#a8b5a2'); rect(g, -28, -1, 7, 2, '#f4e8a7');
  rect(g, 22, -1, 6, 2, '#f4e8a7');
  g.globalAlpha = alpha;
  g.restore();
  rect(g, -7, -3, 6, 6, '#152830'); rect(g, -6, -2, 4, 4, '#d1d2ab');
  rect(g, -14, 8, 3, 2, tail); rect(g, 9, -12, 3, 2, GOLD);
}

export function drawHelicopter(g: Ctx, v: VehiclePose, friendly: boolean, muzzle: boolean, sc: Scene): void {
  const x = Math.round(v.x), y = Math.round(v.y), bob = Math.sin(sc.t * 5 + v.seed) * 2;
  g.drawImage(sc.sprites.shadow(31, 10, '#050e1766'), x - 31, y + 7);
  g.save(); g.translate(x, y - 7 + bob); g.rotate(v.heading + sc.rot);
  heliBody(g, v.hit > 0 ? '#fff6c2' : friendly ? '#5b9b78' : '#737a4e', friendly ? '#bad8a1' : '#b8bc84',
    friendly ? CYAN : PINK, sc.t);
  g.restore();
  if (!muzzle) return;
  const a = v.aim + sc.rot;
  g.save(); g.translate(x + Math.cos(a) * 25, y + Math.sin(a) * 25 - 5); g.rotate(a);
  rect(g, 0, -3, 9, 6, GOLD); rect(g, 4, -1, 10, 2, '#fff1bb');
  g.restore();
}

export function drawVehicleBody(g: Ctx, v: VehiclePose, friendly: boolean, muzzle: boolean, sc: Scene): void {
  if (v.type === 'tank') drawTank(g, v, muzzle, sc);
  else if (v.type === 'jeep') drawJeep(g, v, friendly, muzzle, sc);
  else drawHelicopter(g, v, friendly, muzzle, sc);
}

// A damaged enemy vehicle that can be boarded: the prompt, a pulsing ring and the seconds left.
export function drawBoardPrompt(g: Ctx, x: number, y: number, seconds: number, sc: Scene): void {
  const a = g.globalAlpha;
  g.globalAlpha = a * 0.16; ellipse(g, x, y + 13, 33, 16, CYAN); g.globalAlpha = a;
  ring(g, x, y, 29 + Math.sin(sc.t * 5) * 2, CYAN, 2);
  rect(g, x - 24, y - 47, 48, 13, '#07211fed');
  sc.text.draw(g, upper(t('arena.board')), x, y - 44, 1, CYAN, 'center');
  sc.text.draw(g, upper(t('arena.seconds', {seconds: Math.ceil(seconds)})), x, y + 38, 1, '#b6ffdb', 'center');
}

// The player's own ride: team ring and armour pips (one pip per hit it can still take).
export function drawRideMarks(g: Ctx, x: number, y: number, hp: number, maxHp: number, color: string): void {
  ring(g, x, y + 8, 28, `${color}99`, 2);
  const pips = Math.max(1, Math.min(10, Math.round(maxHp))), w = pips * 8 + 2, left = Math.round(x - w / 2);
  rect(g, left, y + 33, w, 5, '#18382f');
  for (let i = 0; i < pips; i++) if (i < hp) rect(g, left + 1 + i * 8, y + 34, 7, 3, color);
}

export function drawEnemyVehicle(g: Ctx, v: VehiclePose & {shootT: number; claimable: boolean; claimT: number},
  sc: Scene): void {
  drawVehicleBody(g, v, false, v.shootT < 0.08, sc);
  if (v.claimable) drawBoardPrompt(g, v.x, v.y, v.claimT, sc);
  else if (v.type !== 'tank' && v.hp < v.maxHp) {
    rect(g, v.x - 22, v.y - 42, 44, 3, '#0b1822');
    rect(g, v.x - 22, v.y - 42, 44 * Math.max(0, v.hp) / v.maxHp, 3, GOLD);
  }
}
