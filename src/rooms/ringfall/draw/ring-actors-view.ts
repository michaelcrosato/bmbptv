// The people of the ring (legacy hDrawActor, 6166-6189): the Spartan contestant, Marines, the Grunt and the armoured
// body every other type shares (Hunter plates and spines, the Jackal's front shield, a sword or a gun), plus shield
// bubbles, stuck needles, health and shield bars, the reload bar, the energy-shield ring and the melee swing.
// Actors arrive in a screen-upright frame, so world angles add the camera's turn and labels need no second turn.
import {t} from '../../../lang/lang-api.ts';
import type {Ctx, DrawInfo} from '../../../render/render-api.ts';
import type {Enemy, Player, World} from '../../../sim/sim-api.ts';
import {RING_ART, RING_COLORS, RING_GUNS} from '../ringfall.data.ts';
import type {RingFoe, RingGunId, RingMarine, RingPlayer, RingRoom} from '../ringfall-state.ts';
import {ringCloaked} from '../field/ring-cloak.ts';
import {rfArc, rfBox, rfCircle, rfDisc, rfGun, rfLabel, rfLine, rfPoly, rfText} from './ring-paint-view.ts';

const TAU = Math.PI * 2;
const SCALE: Readonly<Record<string, number>> = {rfHunter: 1.7, rfZealot: 1.35};
const SEATS = ['#bbdf9c', '#ff91ba', '#9fbdff', '#ffd766'];

interface Look { body: string; dark: string; visor: string; hand: RingGunId | 'none'; walk: number; glow: boolean }

// The armoured body and its weapon, facing +x in the current frame.
function drawBody(g: Ctx, type: string, look: Look, f: RingFoe | null, hit: boolean): void {
  const stride = Math.sin(look.walk) * 2;
  rfPoly(g, [[-12, -9], [-18 - stride, -10], [-18, -4], [-7, -3]], look.dark);
  rfPoly(g, [[-12, 9], [-18 + stride, 10], [-18, 4], [-7, 3]], look.dark);
  rfPoly(g, RING_ART.chest, look.body, '#c7d7bb', 0.8);
  rfPoly(g, RING_ART.shoulderL, look.body); rfPoly(g, RING_ART.shoulderR, look.body);
  rfPoly(g, RING_ART.helmet, look.dark); rfPoly(g, RING_ART.visor, look.visor);
  rfBox(g, -7, -4, 5, 8, look.dark);
  if (type === 'rfHunter') {
    for (let i = -2; i <= 2; i++) rfDisc(g, -12, i * 3.3, 2.6, 2.2, '#ffb164');
    rfPoly(g, RING_ART.hunterArmL, '#456db1', '#9fc5ec', 1.2);
    rfPoly(g, RING_ART.hunterArmR, '#344f73', '#80a7c6');
    rfDisc(g, 23, 16, 5, 5, '#a0f884');
    for (let i = 0; i < 3; i++) rfPoly(g, [[-9, -6 + i * 6], [-20, -7 + i * 6], [-12, -3 + i * 6]], '#6e86a9');
  } else if (type === 'rfJackal') {
    rfGun(g, 'plasmaPistol', 8, 9, 0, 0.7, look.glow);
    if (f && f.shield > 0) jackalShield(g, hit);
  } else if (look.hand !== 'none') rfGun(g, look.hand, look.hand === 'sword' ? 5 : 7, look.hand === 'sword' ? 12 : 10,
    look.hand === 'sword' ? -0.04 : 0, look.hand === 'sword' ? 0.95 : 0.67, look.glow);
}

function jackalShield(g: Ctx, hit: boolean): void {
  g.save();
  g.globalAlpha *= 0.65;
  g.beginPath(); g.arc(9, 0, 23, -Math.PI * 0.46, Math.PI * 0.46); g.closePath();
  g.fillStyle = '#3abbdd35'; g.fill();
  g.strokeStyle = hit ? '#efffff' : '#7de8ff'; g.lineWidth = 3; g.stroke();
  for (let i = -2; i <= 2; i++) rfLine(g, 20, -15 + i * 7, 28, -10 + i * 5, '#a4f9ff44');
  g.restore();
}

function drawGrunt(g: Ctx, glow: boolean): void {
  rfDisc(g, -4, 0, 10, 12, '#1d3032');
  rfPoly(g, RING_ART.gruntBody, '#cd8b4c', '#ecc18a');
  rfBox(g, -17, -4, 9, 8, '#75939b'); rfBox(g, -16, -2, 3, 4, '#8adee8');
  rfDisc(g, 5, 0, 6, 6, '#657878'); rfBox(g, 6, -3, 4, 6, '#d1d8c2'); rfBox(g, 10, -2, 3, 4, '#15272c');
  rfBox(g, -6, -15, 10, 4, '#695337'); rfBox(g, -6, 11, 10, 4, '#695337');
  rfGun(g, 'plasmaPistol', 7, 10, 0, 0.6, glow);
}

// An actor at (x, y) turned to the world angle `aim`; `turn` is the frame's extra rotation.
function drawActor(g: Ctx, x: number, y: number, r: number, aim: number, turn: number, scale: number,
  paint: () => void): void {
  rfDisc(g, x, y + 5, r, r * 0.45, '#01060695');
  g.save();
  g.translate(x, y); g.rotate(aim + turn); g.scale(scale, scale);
  paint();
  g.restore();
}

// One DROP label per landing squad (the first to arrive): five stacked labels buried the relay names.
function firstOfDrop(e: Enemy, w: World): boolean {
  return !w.enemies.some(o => o.spawn > 0 && !o.dead && o.id < e.id && Math.abs(o.x - e.x) < 80 &&
    Math.abs(o.y - e.y) < 80);
}

export function drawRingFoe(g: Ctx, e: Enemy, w: World, d: DrawInfo): void {
  const f = e.room as RingFoe | null, r = w.room as RingRoom;
  if (e.spawn > 0) {
    g.globalAlpha = 0.4; rfCircle(g, e.x, e.y, e.r + 9, '#aaceed', 1.5); g.globalAlpha = 1;
    if (firstOfDrop(e, w)) rfLabel(g, d, t('room.ringfall.view.drop'), e.x, e.y - 24, '#a2bbd5');
    return;
  }
  const cloak = ringCloaked(w, e), hit = e.hit > 0;
  if (cloak) g.globalAlpha = 0.18 + 0.07 * Math.sin(d.t * 19 + e.id);
  const color = hit ? '#ffffff' : RING_COLORS[e.type] ?? '#9abda1';
  // The sword whenever it fights with one (Silent Judgment switches between sword and rifle in every phase).
  const hand: RingGunId = f?.sword ? 'sword' : e.type === 'rfSniper' ? 'sniper' : 'plasmaRifle';
  const look: Look = {body: color, dark: '#293f58', visor: e.type === 'rfZealot' ? '#f8dfba' : '#abe4f0', hand,
    walk: e.walk, glow: d.glow};
  drawActor(g, e.x, e.y, e.r, e.aim, d.view.rotation, SCALE[e.type] ?? 1,
    () => e.type === 'rfGrunt' ? drawGrunt(g, d.glow) : drawBody(g, e.type, look, f, hit));
  g.globalAlpha = 1;
  if (!f || cloak) return;
  if (f.shield > 0 && e.type !== 'rfJackal') {
    g.globalAlpha = hit ? 0.9 : 0.22; rfCircle(g, e.x, e.y, e.r + 6, '#95c8ff', hit ? 2.5 : 1); g.globalAlpha = 1;
  }
  for (let i = 0; i < f.nails; i++) {
    const n = i * TAU / 7 + d.view.rotation, c = Math.cos(n), s = Math.sin(n);
    rfLine(g, e.x + c * (e.r + 2), e.y + s * (e.r + 2), e.x + c * (e.r + 9), e.y + s * (e.r + 9), '#ff99e7', 2);
  }
  if (hit || f.action === 'retreat' || f.fear > 0 || r.bars) bars(g, e, f);
}

function bars(g: Ctx, e: Enemy, f: RingFoe): void {
  const y = e.y - e.r * (SCALE[e.type] ?? 1) - 14;
  rfBox(g, e.x - 16, y, 32, 3, '#102c2e');
  rfBox(g, e.x - 16, y, 32 * Math.max(0, e.hp / e.maxHp), 3, f.fear > 0 ? '#e9c279' : '#b1bf80');
  if (!f.shieldMax) return;
  rfBox(g, e.x - 16, y - 5, 32, 2, '#1d344c');
  rfBox(g, e.x - 16, y - 5, 32 * f.shield / f.shieldMax, 2, '#91d4f5');
}

export function drawRingPlayer(g: Ctx, p: Player, w: World, d: DrawInfo): void {
  const rp = p.room as RingPlayer | null;
  if (!rp) return;
  const gun = rp.guns[rp.slot] ?? rp.guns[0], blink = p.invuln > 0 && Math.floor(d.t * 10) % 2 === 1;
  if (blink) g.globalAlpha = 0.55;
  const look: Look = {body: '#809661', dark: '#344c35', visor: '#ecc773', hand: gun?.id ?? 'assault',
    walk: p.walk, glow: d.glow};
  drawActor(g, p.x, p.y, p.r, p.aim, d.view.rotation, 1, () => drawBody(g, 'player', look, null, false));
  g.globalAlpha = 1;
  if (d.coop) {
    rfCircle(g, p.x, p.y, 24, SEATS[p.pid] ?? '#bbdf9c', 1.5);
    const tag = p.pid === d.localPid ? t('room.ringfall.view.you', {n: p.pid + 1}) : `P${p.pid + 1}`;
    rfLabel(g, d, tag, p.x, p.y + 34, SEATS[p.pid] ?? '#bbdf9c');
  }
  d.kit.protection(g, p);
  if (rp.shield > 0) {
    g.globalAlpha = rp.flash > 0.1 ? 0.8 : 0.17;
    rfCircle(g, p.x, p.y, 21, '#91deec', rp.flash > 0.1 ? 3 : 1);
    g.globalAlpha = 1;
  }
  if (rp.swing > 0) {
    const a = rp.swingAim + d.view.rotation;
    rfArc(g, p.x, p.y, 46, a - 0.8, a + 0.8, rp.swingSword ? '#c6f2ff' : '#dfe4b4', 4);
  }
  armourBars(g, p, rp, w.room as RingRoom);
}

// Shield and health under the contestant, and the reload bar when the gun is reloading.
function armourBars(g: Ctx, p: Player, rp: RingPlayer, r: RingRoom): void {
  const y = p.y + 17, hp = rp.hp / Math.max(1, r.hpMax);
  rfBox(g, p.x - 14, y, 28, 5, '#0b1a1d');
  rfBox(g, p.x - 13, y + 1, 26 * Math.min(1, rp.shield / Math.max(1, r.shieldMax)), 1.5, '#a0dfff');
  rfBox(g, p.x - 13, y + 3, 26 * Math.min(1, hp), 1.5, hp < 0.3 ? '#ff9b94' : '#6ef1d2');
  const gun = rp.guns[rp.slot];
  if (gun && gun.reload > 0 && gun.reloadMax > 0) {
    rfBox(g, p.x - 14, y + 7, 28, 3, '#0b1a1d');
    rfBox(g, p.x - 13, y + 8, 26 * (1 - gun.reload / gun.reloadMax), 1, RING_GUNS[gun.id].color);
  }
}

// A Marine (drawn with the props, not in the actor pass): dimmed when down, a rally ring before rallying. After the
// mission (canRally false) nobody can rally them any more, so the ring and the RALLY call go.
export function drawRingMarine(g: Ctx, m: RingMarine, d: DrawInfo, canRally = true): void {
  const look: Look = {body: '#a6ae82', dark: '#424c35', visor: '#abe4f0', hand: 'assault', walk: m.walk,
    glow: d.glow};
  const rally = canRally && !m.saved;
  g.globalAlpha = m.dead ? 0.35 : m.hitT > 0 ? 0.45 : 1;
  if (rally && !m.dead) rfCircle(g, m.x, m.y, 18, '#dddea0');
  drawActor(g, m.x, m.y, m.r, m.saved ? m.aim : -1, 0, 0.78, () => drawBody(g, 'marine', look, null, false));
  g.globalAlpha = 1;
  if (m.dead) { rfText(g, d, t('room.ringfall.view.marine_down', {n: m.id + 1}), m.x, m.y - 22, '#e5a39d'); return; }
  const color = m.hp <= 30 ? '#ff9b94' : m.hp < 80 ? '#edc980' : '#cbe4a3';
  const hp = {n: m.id + 1, hp: m.hp};
  rfText(g, d, t(rally ? 'room.ringfall.view.rally' : 'room.ringfall.view.marine', hp), m.x, m.y - 28, color);
  d.upright(g, m.x, m.y - 20, () => {
    rfBox(g, m.x - 15, m.y - 22, 30, 3, '#142525');
    rfBox(g, m.x - 15, m.y - 22, 30 * m.hp / 100, 3, color);
  });
}
