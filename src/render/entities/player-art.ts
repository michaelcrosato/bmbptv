// Contestants: the walking body in the seat's jacket, the gun in its aim (one in each hand with Dual Wield), the
// hit-grace blink, the shield bubble, the timed protection rings, the roll, the player's own ride, a downed body with
// its revive ring, the Coherency glow, Rip and Tear's Adrenaline glow, a Sneaky player seen through, a Gigantaur or
// Tiny Tim drawn to size, and the team tag (legacy drawUnit 3165, drawTacticalRoll 1159, drawTimedProtection 1193,
// drawPlayerVehicle 3262, coopDrawPlayer 4197).
import {t, upper} from '../../lang/lang-api.ts';
import {weaponColor, type Player, type World} from '../../sim/sim-api.ts';
import {ellipse, ellipseRing, rect, ring, star, type Ctx} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';
import {drawRideMarks, drawVehicleBody, type VehiclePose} from './vehicle-art.ts';

const ROLL_SECONDS = 0.38, TAU = Math.PI * 2;
const GOLD = '#ffd766', CYAN = '#6ef1d2', PINK = '#ff678d';
const INVULN_SECONDS = 6, ENTRY_SECONDS = 1.5;
const FOOT_RADIUS = 10;              // a contestant's body radius at normal size
const OWN_GUNS = ['blaster', 'shotgun', 'smg', 'rifle'];
const DUAL_GAP = 5, HIDDEN_ALPHA = 0.35;
const RAGE_FULL = 20;                // a full Adrenaline meter (the default; Dev Mode may tune it)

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
  const flash = sc.muzzle[p.pid] as number > 0, dual = !sc.perksOff && p.perks.includes('dualWield') &&
    OWN_GUNS.includes(p.weapon);
  const gx = x + Math.cos(aiming) * 8, gy = y - 2 + Math.sin(aiming) * 8;
  if (p.weapon === 'minigun' || p.weapon === 'flame') {
    sc.guns.heavy(g, gx, gy, aiming, p.weapon, flash, sc.t);
    return;
  }
  if (!dual) { sc.guns.draw(g, gx, gy, aiming, weaponColor(p.weapon), flash); return; }
  const ox = -Math.sin(aiming) * DUAL_GAP, oy = Math.cos(aiming) * DUAL_GAP;
  for (const k of [-1, 1]) sc.guns.draw(g, gx + ox * k, gy + oy * k, aiming, weaponColor(p.weapon), flash);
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

// Co-op: a team ring and "P2" (or "P1 / YOU"; on a shared screen no one is YOU). Solo: "P1" for the first seconds
// and in the demo. Both follow the body's size (never smaller than 60%, so the tag stays readable over Tiny Tim).
function drawTag(g: Ctx, p: Player, w: World, color: string, sc: Scene, size: number): void {
  const x = Math.round(p.x), y = Math.round(p.y), k = Math.max(0.6, size);
  if (sc.coop) {
    ring(g, x, y + 12 * size, 20 * size, color, 1.5);
    const seat = String(p.pid + 1);
    const label = upper(t(p.pid === sc.localPid && !sc.sameScreen ? 'arena.player.you' : 'arena.marker.player',
      {seat}));
    sc.text.draw(g, label, x, y - (p.vehicle ? 51 : 43 * k), 1, color, 'center');
  } else if (w.t < 8 || sc.demo) {
    sc.text.draw(g, upper(t('arena.marker.player', {seat: '1'})), x, y - 44 * k, 1, CYAN, 'center');
  }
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

// Rip and Tear: a red glow at the feet that grows with Adrenaline and pulses when the meter is full.
function drawRage(g: Ctx, p: Player, sc: Scene): void {
  if (!(p.adrenaline > 0) || sc.perksOff) return;
  const f = Math.min(1, p.adrenaline / RAGE_FULL), alpha = g.globalAlpha;
  const pulse = f >= 1 && sc.effects ? 0.75 + 0.25 * Math.sin(sc.t * 9) : 1;
  g.globalAlpha = alpha * 0.22 * f * pulse; ellipse(g, p.x, p.y + 6, 26, 16, PINK);
  g.globalAlpha = alpha * (0.35 + 0.6 * f) * pulse; ellipseRing(g, p.x, p.y + 11, 22, 9, PINK, f >= 1 ? 3 : 2);
  g.globalAlpha = alpha;
}

// The contestant on foot, in a ride, rolling or down, at normal size (the caller scales it).
function drawFigure(g: Ctx, p: Player, color: string, sc: Scene): void {
  if (p.hp <= 0) { drawDowned(g, p, color, sc); return; }
  drawCoherence(g, p, sc);
  if (drawRoll(g, p, sc.coop ? color : '#ffcf32', sc)) return;
  if (p.vehicle) { drawOwnRide(g, p, color, sc); return; }
  const x = Math.round(p.x), y = Math.round(p.y), alpha = g.globalAlpha;
  drawRage(g, p, sc);
  if (p.hidden) g.globalAlpha = alpha * HIDDEN_ALPHA;   // Sneaky: seen through while unseen
  g.drawImage(sc.sprites.shadow(17, 6, '#08151d78'), x - 17, y + 6);
  drawProtectionRings(g, p, sc);
  ellipseRing(g, x, y + 11, 19, 8, p.shield > 0 ? color : `${color}77`, 2);
  if (p.shield > 0 || p.hideGuard) drawShieldBubble(g, x, y, p.hideGuard ? CYAN : color, sc.t);
  if (!graceHidden(p.invuln, protectionLeft(p), sc.t, sc.demo)) drawBody(g, p, x, y, color, sc);
  g.globalAlpha = alpha;
}

// The team tag stays steady through a roll and the hit-grace blink, so a teammate is never lost. A Gigantaur or Tiny
// Tim on foot (or down) is drawn to the size of their body.
export function drawStudioContestant(g: Ctx, p: Player, w: World, sc: Scene): void {
  const color = sc.seatColor(p.pid), size = p.vehicle ? 1 : p.r / FOOT_RADIUS, scaled = Math.abs(size - 1) > 1e-6;
  if (scaled) { g.save(); g.translate(p.x, p.y); g.scale(size, size); g.translate(-p.x, -p.y); }
  drawFigure(g, p, color, sc);
  if (scaled) g.restore();
  drawTag(g, p, w, color, sc, size);
}
