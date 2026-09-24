// Contestants: the walking body in the seat's jacket, the gun in its aim, the hit-grace blink, the shield bubble,
// the timed protection rings, the tactical roll, the player's own ride, a downed body with its revive ring, the
// Coherency glow and the team tag (legacy drawUnit 3165, drawTacticalRoll 1159, drawTimedProtection 1193,
// drawPlayerVehicle 3262, coopDrawPlayer 4197).
import {weaponColor, type Player, type World} from '../../sim/sim-api.ts';
import {ellipse, ellipseRing, rect, ring, star, type Ctx} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';
import {drawRideMarks, drawVehicleBody, type VehiclePose} from './vehicle-art.ts';

const ROLL_SECONDS = 0.38, TAU = Math.PI * 2;
const GOLD = '#ffd766', CYAN = '#6ef1d2';
const INVULN_SECONDS = 6, ENTRY_SECONDS = 1.5;

// Hit grace hides the body on alternate 1/18 s slices (never for the title demo, whose grace never ends).
export function graceHidden(invuln: number, timed: number, t: number, demo: boolean): boolean {
  return !demo && invuln > 0 && timed <= 0 && Math.floor(t * 18) % 2 === 0;
}

export function protectionLeft(p: Player): number {
  return Math.max(p.invulnerabilityT, p.vehicle?.entryInvulnT ?? 0);
}

// The roll replaces the body: three trailing ghosts, a spinning ball and a swoosh, pointed along the roll on
// screen whatever the camera's turn.
export function drawRoll(g: Ctx, p: Player, color: string, sc: Scene): boolean {
  if (!(p.rollT > 0) || p.deadT > 0) return false;
  const alpha = g.globalAlpha;
  g.save(); g.translate(p.x, p.y); g.rotate(p.rollAim + sc.rot);
  for (let i = 3; i > 0; i--) { g.globalAlpha = alpha * 0.12 * (4 - i); ellipse(g, -i * 10, 0, 13, 10, color); }
  g.globalAlpha = alpha;
  g.rotate((1 - p.rollT / ROLL_SECONDS) * TAU * 1.5);
  g.strokeStyle = '#11172b'; g.lineWidth = 3; g.fillStyle = color;
  g.beginPath(); g.ellipse(0, 0, 14, 11, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#ffe2a8'; g.beginPath(); g.arc(5, -5, 6, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = '#fff8cf'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 19, 0.2, 4.8); g.stroke();
  g.restore();
  return true;
}

function protectionArc(g: Ctx, x: number, y: number, r: number, fraction: number, color: string): void {
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * 0.07; g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.globalAlpha = alpha * 0.28; g.strokeStyle = color; g.lineWidth = 1; g.stroke();
  g.globalAlpha = alpha * 0.95; g.lineWidth = 2.5;
  g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, Math.min(1, fraction))); g.stroke();
  g.globalAlpha = alpha;
}

// Timed protection: a gold ring with orbiting stars for the pickup, a cyan ring for vehicle entry. Each ring
// empties clockwise from twelve o'clock as its time runs out. Neon rooms centre it and blend it additively.
export function drawProtectionRings(g: Ctx, p: Player, sc: Scene, neon = false): void {
  if (p.deadT > 0) return;
  const pickup = p.invulnerabilityT, entry = p.vehicle?.entryInvulnT ?? 0;
  if (pickup <= 0 && entry <= 0) return;
  const x = p.x, y = p.y + (neon ? 0 : p.vehicle ? -5 : -3);
  const r = p.vehicle ? (p.vehicle.type === 'helicopter' ? 44 : 37) : neon ? 25 : 29;
  g.save();
  if (neon) g.globalCompositeOperation = 'lighter';
  if (entry > 0 && p.vehicle) {
    const max = Math.max(p.vehicle.entryInvulnMax || ENTRY_SECONDS, 0.001);
    protectionArc(g, x, y, r + (pickup > 0 ? 5 : 0), entry / max, CYAN);
  }
  if (pickup > 0) {
    protectionArc(g, x, y, r, pickup / Math.max(p.invulnerabilityMax || INVULN_SECONDS, 0.001), GOLD);
    const turn = sc.effects ? sc.t * 0.9 : 0;
    for (let i = 0; i < 4; i++) {
      const a = turn + i * TAU / 4; star(g, x + Math.cos(a) * r, y + Math.sin(a) * r, 3.4, '#ffe9a8');
    }
  }
  g.restore();
}

function drawPlayerGun(g: Ctx, p: Player, x: number, y: number, aiming: number, sc: Scene): void {
  const gx = x + Math.cos(aiming) * 8, gy = y - 2 + Math.sin(aiming) * 8, flash = sc.muzzle[p.pid] as number > 0;
  if (p.weapon === 'minigun' || p.weapon === 'flame') sc.guns.heavy(g, gx, gy, aiming, p.weapon, flash, sc.t);
  else sc.guns.draw(g, gx, gy, aiming, weaponColor(p.weapon), flash);
}

function drawShieldBubble(g: Ctx, x: number, y: number, color: string, t: number): void {
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * 0.16; ellipse(g, x, y - 3, 25, 29, color); g.globalAlpha = alpha;
  ring(g, x, y - 3, 27, `${color}77`, 2);
  for (let i = 0; i < 3; i++) {
    const a = t * 2.7 + i * TAU / 3; rect(g, x + Math.cos(a) * 27 - 2, y - 3 + Math.sin(a) * 27 - 2, 4, 4, '#b9fff0');
  }
}

const ride: VehiclePose = {type: 'jeep', x: 0, y: 0, heading: 0, aim: 0, walk: 0, hit: 0, hp: 1, maxHp: 1, seed: 0};

// The player's own vehicle; hit grace dims it rather than hiding it.
function drawOwnRide(g: Ctx, p: Player, color: string, sc: Scene): void {
  const v = p.vehicle;
  if (!v) return;
  Object.assign(ride, {type: v.type, x: p.x, y: p.y, heading: v.heading, aim: p.aim, walk: v.walk, hit: v.hit, hp: v.hp,
    maxHp: v.maxHp, seed: p.pid});
  drawProtectionRings(g, p, sc);
  const alpha = g.globalAlpha;
  if (p.invuln > 0 && protectionLeft(p) <= 0 && Math.floor(sc.t * 15) % 2 === 0) g.globalAlpha = alpha * 0.7;
  drawVehicleBody(g, ride, true, v.flash > 0 || (sc.muzzle[p.pid] as number) > 0, sc);
  g.globalAlpha = alpha;
  drawRideMarks(g, p.x, p.y, v.hp, v.maxHp, color);
}

// Co-op: a team ring and "P2" (or "P1 / YOU"). Solo: "P1" for the first seconds and in the demo.
function drawTag(g: Ctx, p: Player, w: World, color: string, sc: Scene): void {
  const x = Math.round(p.x), y = Math.round(p.y);
  if (sc.coop) {
    ring(g, x, y + 12, 20, color, 1.5);
    const label = `P${p.pid + 1}${p.pid === sc.localPid ? ' / YOU' : ''}`;
    sc.text.draw(g, label, x, y - (p.vehicle ? 51 : 43), 1, color, 'center');
  } else if (w.t < 8 || sc.demo) sc.text.draw(g, 'P1', x, y - 44, 1, CYAN, 'center');
}

// The body, its gun (behind the body when aiming up) and the seat pip over the head.
function drawBody(g: Ctx, p: Player, x: number, y: number, color: string, sc: Scene): void {
  const aiming = p.aim + sc.rot, bob = p.moving && Math.sin(p.walk * 1.9) > 0.2 ? 1 : 0;
  if (Math.sin(aiming) < 0) drawPlayerGun(g, p, x, y, aiming, sc);
  const sprite = sc.sprites.unit('player', p.moving ? Math.floor(p.walk) % 2 : 0, false, p.pid);
  if (sprite) g.drawImage(sprite, x - 16, y - 22 - bob, 32, 36);
  if (Math.sin(aiming) >= 0) drawPlayerGun(g, p, x, y, aiming, sc);
  rect(g, x - 2, y - 33, 4, 3, color); rect(g, x - 1, y - 30, 2, 2, color);
}

// A downed contestant lies where they fell (tipping over during the fall); a gold ring fills as a teammate standing
// over them revives them.
function drawDowned(g: Ctx, p: Player, color: string, sc: Scene): void {
  const x = Math.round(p.x), y = Math.round(p.y), tip = Math.min(1, 1 - p.deadT / 0.85);
  g.drawImage(sc.sprites.shadow(19, 6, '#08151d78'), x - 19, y + 4);
  const sprite = sc.sprites.unit('player', 0, false, p.pid), alpha = g.globalAlpha;
  g.save(); g.translate(x, y + 4); g.rotate(tip * Math.PI / 2); g.globalAlpha = alpha * 0.8;
  if (sprite) g.drawImage(sprite, -16, -22, 32, 36);
  g.restore();
  ring(g, x, y + 4, 22, `${color}66`, 2);
  if (p.reviveT > 0) {
    g.strokeStyle = GOLD; g.lineWidth = 4;
    g.beginPath(); g.arc(x, y + 4, 22, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p.reviveT)); g.stroke();
  }
}

// Coherency: a warm glow under a contestant getting the bonus (teammates in range).
function drawCoherence(g: Ctx, p: Player, sc: Scene): void {
  if (p.coherence <= 0) return;
  const alpha = g.globalAlpha, pulse = sc.effects ? 0.5 + 0.2 * Math.sin(sc.t * 6) : 0.6;
  g.globalAlpha = alpha * 0.25 * pulse; ellipse(g, p.x, p.y + 4, 30, 18, GOLD);
  g.globalAlpha = alpha * pulse; ellipseRing(g, p.x, p.y + 10, 24, 10, GOLD, 2);
  g.globalAlpha = alpha;
}

// The team tag stays steady through a roll and the hit-grace blink, so a teammate is never lost.
export function drawStudioContestant(g: Ctx, p: Player, w: World, sc: Scene): void {
  const color = sc.seatColor(p.pid);
  if (p.hp <= 0) { drawDowned(g, p, color, sc); drawTag(g, p, w, color, sc); return; }
  drawCoherence(g, p, sc);
  if (drawRoll(g, p, sc.coop ? color : '#ffcf32', sc)) { drawTag(g, p, w, color, sc); return; }
  if (p.vehicle) { drawOwnRide(g, p, color, sc); drawTag(g, p, w, color, sc); return; }
  const x = Math.round(p.x), y = Math.round(p.y);
  g.drawImage(sc.sprites.shadow(17, 6, '#08151d78'), x - 17, y + 6);
  drawProtectionRings(g, p, sc);
  ellipseRing(g, x, y + 11, 19, 8, p.shield > 0 ? color : `${color}77`, 2);
  if (p.shield > 0) drawShieldBubble(g, x, y, color, sc.t);
  if (!graceHidden(p.invuln, protectionLeft(p), sc.t, sc.demo)) drawBody(g, p, x, y, color, sc);
  drawTag(g, p, w, color, sc);
}

// Perk C: the pull flash at the reach of the last pull (it grows with PULL RANGE gifts), and the "ready" double
// ring when it recharges.
export const PULL_RANGE = 71.25, PULL_FLASH = 0.16;
export function pullRadius(p: Player): number { return p.pullReach > 0 ? p.pullReach : PULL_RANGE; }
export function drawPullRings(g: Ctx, p: Player, sc: Scene): void {
  const alpha = g.globalAlpha, range = pullRadius(p);
  if (p.pullT > 0) {
    const f = Math.max(0, Math.min(1, p.pullT / PULL_FLASH));
    g.globalAlpha = alpha * 0.18 * f; ellipse(g, p.x, p.y, range, range, '#69e3d1');
    g.globalAlpha = alpha * 0.95 * f; ring(g, p.x, p.y, range, '#dfffe6', 4);
    g.globalAlpha = alpha * 0.65 * f; ring(g, p.x, p.y, Math.max(8, range - 5), CYAN, 2);
  }
  const ready = p.pullReadyT;
  if (ready > 0) {
    const f = Math.max(0, Math.min(1, ready / 2.2)), r = 24 + (1 - f) * 34 + Math.sin(sc.t * 10) * 3;
    g.globalAlpha = alpha * (0.35 + 0.35 * f); ring(g, p.x, p.y, r, CYAN, 3); ring(g, p.x, p.y, r + 9, '#dfffe6', 1);
  }
  g.globalAlpha = alpha;
}
