// The player's Ringfall turn (playerTick hook): armour timers and shield recharge, the guns, the room keys
// (reload, swap, grenade type, melee, take) and field weapons; plus the room action (T), a grenade throw.
// Field weapons: walking over one that matches your gun refills it once per visit; E swaps for a different gun and
// leaves yours on the rack as it was (legacy walk-over swaps were accidental, and racks refilled without end).
import {cos, dist2, distXY, minBy, pushCapped, sin, type InputFrame} from '../../../core/core-api.ts';
import {bonusValue, nextId, inputBlocked, sound, tune, type Player, type Sim} from '../../../sim/sim-api.ts';
import {RING_GUNS, RING_KEYS, RING_TEXT} from '../ringfall.data.ts';
import {RING_CAPS, ringActiveGun, ringRoom, type RingGun, type RingPlayer, type RingRack} from '../ringfall-state.ts';
import {RING_SHARED, RING_TUNE} from '../ringfall-tuning.ts';
import {ringFill, ringSay} from '../field/ring-fx.ts';
import {ringBlocked} from '../field/ring-geometry.ts';
import {ringPlayerOf} from './ring-armor.ts';
import {ringStrike, ringTickGuns} from './ring-fire.ts';
import {ringMagazine, ringNewGun, ringRefillGun, ringReload} from './ring-guns.ts';

const bit = (label: string): number => 1 << (RING_KEYS.find(k => k.label === label)?.bit ?? 7);
const KEY = {reload: bit('RELOAD'), swap: bit('SWAP WEAPON'), type: bit('GRENADE TYPE'), melee: bit('MELEE'),
  take: bit('TAKE WEAPON')};

export function ringPlayerTick(s: Sim, p: Player, input: InputFrame): void {
  const r = ringRoom(s), rp = ringPlayerOf(s, p), dt = s.dt;
  rp.hitT = Math.max(0, rp.hitT - dt); rp.grenadeCD = Math.max(0, rp.grenadeCD - dt);
  rp.meleeCD = Math.max(0, rp.meleeCD - dt); rp.swapCD = Math.max(0, rp.swapCD - dt);
  rp.swing = Math.max(0, rp.swing - dt); rp.flash = Math.max(0, rp.flash - dt);
  const relay = r.relays.some(x => x.id === 'shield' && x.captured) ? 1.35 : 1;
  const recharge = tune(s, RING_TUNE.shieldRate) * relay * dt;
  if (rp.hitT <= 0) rp.shield = Math.min(tune(s, RING_TUNE.shield), rp.shield + recharge);
  ringTickGuns(s, p, rp, input.fire || input.auto);
  if (!inputBlocked(s)) roomKeys(s, p, rp, input);
  if (fighting(s)) walkOverRefill(s, p, rp);
}

// Room keys (just after a rule card closes they wait, like the shared actions).
function roomKeys(s: Sim, p: Player, rp: RingPlayer, input: InputFrame): void {
  const k = input.extra;
  if (k & KEY.swap) ringSwap(s, p, rp);
  if (k & KEY.reload) ringReload(s, p, rp);
  if (k & KEY.type) { rp.kind = rp.kind ? 0 : 1; sound(s, 'power', p.pid); }
  if ((k & KEY.take) || input.exit > 0) ringTake(s, p, rp);
  if ((k & KEY.melee) && fighting(s) && rp.meleeCD <= 0) ringStrike(s, p, false);
}

const fighting = (s: Sim): boolean => {
  const r = ringRoom(s);
  return r.ready <= 0 && s.w.phase === 'combat' && r.stage !== 'clear';
};

// Change to the next gun (or slot `to`).
export function ringSwap(s: Sim, p: Player, rp: RingPlayer, to = -1): boolean {
  const next = to < 0 ? (rp.slot + 1) % rp.guns.length : to;
  if (next >= rp.guns.length || next === rp.slot || rp.swapCD > 0) return false;
  const old = ringActiveGun(rp);
  old.charge = 0; old.burst = 0;
  rp.slot = next; rp.swapCD = 0.2; p.fireT = Math.max(p.fireT, 0.2);
  sound(s, 'power', p.pid);
  return true;
}

// The nearest usable field weapon within range and in sight.
export function ringNearestRack(s: Sim, p: Player, range: number): RingRack | undefined {
  const near = ringRoom(s).racks.filter(k => !k.locked && (!k.dropped || k.t > 0) &&
    distXY(k.x, k.y, p.x, p.y) < range && !ringBlocked(p, k));
  return minBy(near, k => dist2(k, p));
}
const takeRange = (s: Sim, p: Player): number => tune(s, RING_TUNE.pickupRange) * (1 + bonusValue(s, p, 'magnet'));

// E: refill a matching gun, or swap the active gun for the rack's (the rack keeps yours, with its rounds).
// Not within a swap's cooldown, so a hot gun can't be vented by trading it to a rack and straight back.
export function ringTake(s: Sim, p: Player, rp: RingPlayer): boolean {
  const rack = ringNearestRack(s, p, takeRange(s, p)), gun = ringActiveGun(rp);
  if (!rack || rp.swapCD > 0) return false;
  if (rack.gun === gun.id) return refill(s, p, gun, rack);
  const fresh = ringNewGun(s, p, rack.gun, rack.ammo);
  rack.gun = gun.id; rack.ammo = gun.ammo;
  if (rack.dropped) rack.t = Math.max(rack.t, 20);
  rp.guns[rp.slot] = fresh;
  rp.swapCD = 0.3; p.fireT = 0.3;
  ringSay(s, ringFill(RING_TEXT.equipped, {gun: RING_GUNS[fresh.id].name}), p.pid);
  sound(s, 'power', p.pid);
  return true;
}

// A full magazine from a matching rack. A fixed rack then recharges; a dropped weapon is used up.
function refill(s: Sim, p: Player, gun: RingGun, rack: RingRack): boolean {
  if (rack.cool > 0) return false;
  if (gun.ammo >= ringMagazine(s, p, gun.id) && gun.heat <= 0 && gun.reload <= 0) return false;
  ringRefillGun(s, p, gun);
  if (rack.dropped) rack.t = 0; else rack.cool = tune(s, RING_TUNE.rackCooldown);
  ringSay(s, ringFill(RING_TEXT.refilled, {gun: RING_GUNS[gun.id].name}), p.pid);
  sound(s, 'power', p.pid);
  return true;
}

// Walking onto a matching rack refills the gun once per visit (the rack is remembered until 62 units away).
function walkOverRefill(s: Sim, p: Player, rp: RingPlayer): void {
  if (rp.spot && distXY(p.x, p.y, rp.spot.x, rp.spot.y) > 62) rp.spot = null;
  if (rp.spot) return;
  const rack = ringNearestRack(s, p, 23 * (1 + bonusValue(s, p, 'magnet'))), gun = ringActiveGun(rp);
  if (rack && rack.gun === gun.id && refill(s, p, gun, rack)) rp.spot = {x: rack.x, y: rack.y};
}

// The room action (T): throw the selected grenade, switching type when it is empty.
export function ringThrow(s: Sim, p: Player): void {
  const r = ringRoom(s), rp = ringPlayerOf(s, p), infinite = tune(s, RING_SHARED.infiniteGrenades);
  if (!fighting(s)) return;
  if (rp.grenades[rp.kind] <= 0 && rp.grenades[rp.kind ? 0 : 1] > 0) rp.kind = rp.kind ? 0 : 1;
  if (rp.grenadeCD > 0 || (rp.grenades[rp.kind] <= 0 && !infinite)) return;
  if (!infinite) rp.grenades[rp.kind]--;
  rp.grenadeCD = 0.65;
  r.stats.grenades++;
  const c = cos(p.aim), n = sin(p.aim);
  pushCapped(r.grenades, {id: nextId(s), x: p.x + c * 20, y: p.y + n * 20, vx: c * 310, vy: n * 310,
    t: tune(s, RING_TUNE.grenadeFuse), age: 0, sticky: rp.kind === 1, hostile: false, owner: p.pid, attach: 0,
    r: tune(s, RING_TUNE.grenadeRadius), tx: 0, ty: 0, dead: false}, RING_CAPS.grenades);
  sound(s, 'rocket');
}
