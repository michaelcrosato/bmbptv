// Pulling the trigger: each gun's rules (legacy hFireSingle, hShot, hStrike, and the gun half of hPlayerTick).
// The battle rifle fires three-round bursts; the plasma pistol shoots on release of a short press and overcharges
// after a held second; the plasma rifle overheats; the shotgun fans eight pellets; the sword lunges and cuts.
import {angleDiff, angleTo, cos, dist, dist2, lineRef, minBy, norm, pushRolling, sin} from '../../../core/core-api.ts';
import {nextId, randRange, sound, tune, type Player, type Sim} from '../../../sim/sim-api.ts';
import {RING_GUNS} from '../ringfall.data.ts';
import {RING_CAPS, ringActiveGun, ringRoom, type RingGun, type RingGunId, type RingPlayer,
  type RingShotKind} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {ringBurst, ringSay} from '../field/ring-fx.ts';
import {ringBlocked, ringMove} from '../field/ring-geometry.ts';
import {ringDamage} from '../squads/ring-damage.ts';
import {ringPlayerOf} from './ring-armor.ts';
import {ringDamageScale, ringGunValue, ringInfinite, ringInterval, ringMagazine, ringReload,
  ringSpend} from './ring-guns.ts';

// The fire hook: every trigger pull in Ringfall is handled here (true), including the refused ones.
export function ringFire(s: Sim, p: Player, a: number): boolean {
  const r = ringRoom(s), rp = ringPlayerOf(s, p), gun = ringActiveGun(rp);
  if (r.ready > 0 || r.stage === 'clear' || s.w.phase !== 'combat') return true;
  if (gun.burst > 0 || gun.reload > 0 || gun.lock > 0 || rp.swapCD > 0) return true;
  if (gun.ammo <= 0 && !ringInfinite(s)) { ringReload(s, p, rp, gun); return true; }
  p.aim = a;
  if (gun.id === 'plasmaPistol') { chargePistol(s, p, gun, a); return true; }
  p.fireT = ringInterval(s, p, ringGunValue(s, gun.id, 'rate'));
  if (gun.id === 'battle') { gun.burst = 3; gun.burstT = 0; return true; }
  if (gun.id === 'sword') { ringStrike(s, p, true); ringSpend(s, gun, 7); return true; }
  const pellets = gun.id === 'shotgun' ? 8 : 1, spread = RING_GUNS[gun.id].spread;
  for (let i = 0; i < pellets; i++) {
    const off = pellets > 1 ? (i - (pellets - 1) / 2) * 0.065 : randRange(s, 'ringfall-aim', -spread, spread);
    ringShoot(s, p, gun.id, a + off);
  }
  ringSpend(s, gun, 1);
  if (gun.id === 'plasmaRifle') heatUp(s, p, gun);
  sound(s, gun.id === 'rocket' ? 'rocket' : `halo.${gun.id}`);
  return true;
}

// Holding the plasma pistol charges it; a full charge fires an overcharge bolt at once (it does not wait).
function chargePistol(s: Sim, p: Player, gun: RingGun, a: number): void {
  gun.charge += 0.05;
  p.fireT = ringInterval(s, p, 0.05);
  if (gun.charge < tune(s, RING_TUNE.overchargeTime)) return;
  ringShoot(s, p, 'plasmaPistol', a, 'overcharge');
  gun.charge = 0; gun.heat += 0.34;
  ringSpend(s, gun, 14);
  p.fireT = ringInterval(s, p, 0.55);
  sound(s, 'halo.overcharge');
}

function heatUp(s: Sim, p: Player, gun: RingGun): void {
  gun.heat = Math.min(1.2, gun.heat + 0.092);
  if (gun.heat < 1) return;
  gun.lock = tune(s, RING_TUNE.overheatTime);
  ringSay(s, lineRef('room.ringfall.overheat'), p.pid);
}

// One projectile from player p's gun, from 15 units ahead of the player.
export function ringShoot(s: Sim, p: Player, id: RingGunId, a: number, kind?: RingShotKind): void {
  const gun = RING_GUNS[id], k: RingShotKind = kind ?? gun.kind as RingShotKind, over = k === 'overcharge';
  const speed = over ? 350 : ringGunValue(s, id, 'speed') * tune(s, RING_TUNE.shotSpeed);
  const damage = (over ? tune(s, RING_TUNE.overchargeDamage) : ringGunValue(s, id, 'damage')) * ringDamageScale(s, p);
  const c = cos(a), n = sin(a);
  pushRolling(ringRoom(s).shots, {id: nextId(s), x: p.x + c * 15, y: p.y + n * 15, px: p.x, py: p.y, vx: c * speed,
    vy: n * speed, t: over ? 2 : gun.life, r: k === 'rocket' ? 5 : over ? 7 : k === 'needle' ? 3 : 2, damage, kind: k,
    gun: id, owner: p.pid, hits: [], dead: false}, RING_CAPS.shots);
  p.stats.shots++;
  s.w.team.shots++;
}

// Melee (F) and the energy sword: a cone in front of the player; the sword lunges up to 32 units at the nearest.
export function ringStrike(s: Sim, p: Player, sword: boolean): void {
  const rp = ringPlayerOf(s, p);
  rp.meleeCD = sword ? 0.6 : tune(s, RING_TUNE.meleeCooldown);
  rp.swing = 0.22; rp.swingAim = p.aim; rp.swingSword = sword;
  const reach = sword ? tune(s, RING_TUNE.swordReach) : tune(s, RING_TUNE.meleeReach);
  const power = (sword ? ringGunValue(s, 'sword', 'damage') : tune(s, RING_TUNE.meleeDamage)) * ringDamageScale(s, p);
  const cone = sword ? 0.7 : 0.95;
  const targets = s.w.enemies.filter(e => !e.dead && e.spawn <= 0 && dist(p, e) < reach + e.r &&
    Math.abs(angleDiff(p.aim, angleTo(p, e))) < cone && !ringBlocked(p, e, 3));
  const first = minBy(targets, e => dist2(e, p));
  if (sword && first) {
    const n = norm(first.x - p.x, first.y - p.y), step = Math.min(32, Math.max(0, dist(first, p) - first.r - p.r - 5));
    ringMove(p, n.x * step, n.y * step, false);
  }
  for (const e of targets) ringDamage(s, e, power, sword ? 'sword' : 'melee', p.pid, p);
  ringBurst(s, p.x + cos(p.aim) * 35, p.y + sin(p.aim) * 35, sword ? '#bbf1ff' : '#e4eecf', 0.3);
  sound(s, sword ? 'halo.sword' : 'halo.melee');
}

// Every step before movement: reloads finish (in the background too), heat bleeds, bursts fire, a released
// plasma pistol shoots, and an empty gun starts reloading.
export function ringTickGuns(s: Sim, p: Player, rp: RingPlayer, firing: boolean): void {
  const dt = s.dt;
  for (const gun of rp.guns) {
    const before = gun.reload;
    gun.fireT = Math.max(0, gun.fireT - dt); gun.reload = Math.max(0, gun.reload - dt);
    gun.lock = Math.max(0, gun.lock - dt); gun.heat = Math.max(0, gun.heat - dt * 0.23);
    if (before <= 0 || gun.reload > 0) continue;
    gun.ammo = ringMagazine(s, p, gun.id); gun.heat = 0;
    sound(s, 'power', p.pid);
  }
  const gun = ringActiveGun(rp);
  if (gun.burst > 0) burstStep(s, p, gun);
  if (!firing && rp.fireHeld && gun.id === 'plasmaPistol' && gun.charge > 0) releasePistol(s, p, gun);
  if (gun.ammo <= 0 && gun.reload <= 0 && !ringInfinite(s)) ringReload(s, p, rp, gun);
  rp.fireHeld = firing;
}

function burstStep(s: Sim, p: Player, gun: RingGun): void {
  gun.burstT -= s.dt;
  if (gun.burstT > 0) return;
  if (gun.ammo > 0 || ringInfinite(s)) {
    ringShoot(s, p, gun.id, p.aim + randRange(s, 'ringfall-aim', -0.009, 0.009));
    ringSpend(s, gun, 1);
    sound(s, 'halo.battle');
  }
  gun.burst--;
  gun.burstT = ringInterval(s, p, 0.065);
}

function releasePistol(s: Sim, p: Player, gun: RingGun): void {
  const r = ringRoom(s);
  const ready = (gun.ammo > 0 || ringInfinite(s)) && gun.reload <= 0 && gun.lock <= 0;
  if (ready && r.ready <= 0 && s.w.phase === 'combat' && r.stage !== 'clear') {
    ringShoot(s, p, 'plasmaPistol', p.aim);
    ringSpend(s, gun, 1);
    gun.fireT = p.fireT = ringInterval(s, p, ringGunValue(s, 'plasmaPistol', 'rate'));
    sound(s, 'halo.plasmaPistol');
  }
  gun.charge = 0;
}
