// Spartan armour: each player's loadout, health and recharging energy shield. Hits land on the shield first, then
// health; a lost life is the shared game's (it takes the life, then Ringfall refills the armour and the guns).
import {distXY, minBy} from '../../../core/core-api.ts';
import {hitPlayer, sound, shake, tune, type Player, type Sim, type Vec} from '../../../sim/sim-api.ts';
import {RING_RESPAWNS, RING_TEXT} from '../ringfall.data.ts';
import {ringPlayerState, ringRoom, type RingGunId, type RingPlayer} from '../ringfall-state.ts';
import {RING_SHARED, RING_TUNE} from '../ringfall-tuning.ts';
import {ringBurst, ringPulse, ringSay} from '../field/ring-fx.ts';
import {ringSafe} from '../field/ring-geometry.ts';
import {ringIsGun, ringNewGun, ringRefillGun} from './ring-guns.ts';

// The two starting guns: the practice loadout ('<gun>+<gun>'), else the Dev Mode choice.
export function ringLoadout(s: Sim): [RingGunId, RingGunId] {
  const [a = '', b = ''] = s.w.config.loadout.split('+');
  if (ringIsGun(a) && ringIsGun(b)) return [a, b];
  const one = tune(s, RING_TUNE.primary), two = tune(s, RING_TUNE.secondary);
  return [ringIsGun(one) ? one : 'assault', ringIsGun(two) ? two : 'plasmaPistol'];
}

export function ringNewPlayer(s: Sim, p: Player): RingPlayer {
  const [a, b] = ringLoadout(s);
  return {guns: [ringNewGun(s, p, a), ringNewGun(s, p, b)], slot: 0, hp: tune(s, RING_TUNE.health),
    shield: tune(s, RING_TUNE.shield), grenades: [tune(s, RING_TUNE.frags), tune(s, RING_TUNE.stickies)], kind: 0,
    hitT: 0, grenadeCD: 0, meleeCD: 0, swapCD: 0, swing: 0, swingAim: 0, swingSword: false, flash: 0,
    fireHeld: false, spot: null};
}

// This player's Ringfall part, created on first use (a co-op player who joins mid-room).
export function ringPlayerOf(s: Sim, p: Player): RingPlayer {
  let rp = ringPlayerState(p);
  if (!rp) { rp = ringNewPlayer(s, p); p.room = rp; }
  return rp;
}

// Every Ringfall hit on a player (bolts, blasts, charges, contact) comes through here. During a stage pause nothing
// lands, so a stray grenade or bolt then neither hurts nor counts against the secret's hit limit (as in legacy).
export function ringHurt(s: Sim, p: Player, amount: number): void {
  if (ringRoom(s).ready > 0) return;
  hitPlayer(s, p, amount);
}

// The hitPlayer hook (after the shared protection, vehicle and sponsor shield). True: the energy shield or health
// took it. False: health ran out and the shared game takes a life.
export function ringAbsorbHit(s: Sim, p: Player, amount: number): boolean {
  const r = ringRoom(s), rp = ringPlayerOf(s, p);
  if (tune(s, RING_SHARED.god) || s.w.phase !== 'combat' || r.ready > 0 || r.stage === 'clear') return true;
  let hit = Math.max(0, amount) * tune(s, RING_TUNE.incomingDamage);
  rp.hitT = tune(s, RING_TUNE.shieldDelay); p.invuln = 0.3; rp.flash = 0.22;
  const soak = Math.min(rp.shield, hit);
  rp.shield -= soak; hit -= soak;
  if (soak > 0) {
    ringPulse(s, p.x, p.y, '#8bdcff', 30, 0.22);
    ringBurst(s, p.x, p.y, '#a0e6ff', 0.35);
    if (rp.shield <= 0) {
      ringSay(s, RING_TEXT.shieldDown, p.pid);
      sound(s, 'shield', p.pid);
      ringBurst(s, p.x, p.y, '#a8e5ff');
    }
  }
  rp.hp = Math.max(0, rp.hp - hit);
  sound(s, 'hit');
  shake(s, 2.5);
  if (rp.hp > 0) return true;
  p.invuln = 0;
  return false;
}

// After a lost life: full armour, every gun refilled, at least one grenade of each kind, nearby enemy shots gone.
export function ringPlayerDeath(s: Sim, p: Player): void {
  const r = ringRoom(s), rp = ringPlayerOf(s, p);
  refillArmour(s, p, rp);
  rp.grenades = [Math.max(1, rp.grenades[0]), Math.max(1, rp.grenades[1])];
  for (const b of r.bolts) if (distXY(b.x, b.y, p.x, p.y) < 155) b.dead = true;
}

export function refillArmour(s: Sim, p: Player, rp: RingPlayer): void {
  rp.hp = tune(s, RING_TUNE.health); rp.shield = tune(s, RING_TUNE.shield); rp.hitT = 0;
  for (const gun of rp.guns) ringRefillGun(s, p, gun);
}

// Respawn at the safe spot farthest from the enemies (legacy 2860).
export function ringRespawn(s: Sim, p: Player): void {
  const foes = s.w.enemies.filter(e => !e.dead);
  const far = (v: Vec) => Math.min(400, ...foes.map(e => distXY(v.x, v.y, e.x, e.y)));
  const spot = minBy(RING_RESPAWNS, v => -far(v)) ?? RING_RESPAWNS[0] as Vec;
  const at = ringSafe(spot.x, spot.y, p.r);
  p.x = at.x; p.y = at.y;
}

// A continue: a fresh loadout and full armour, out of cover, and the enemy fire in flight gone (legacy).
export function ringContinue(s: Sim, p: Player): void {
  for (const b of ringRoom(s).bolts) b.dead = true;
  p.room = ringNewPlayer(s, p);
  const at = ringSafe(p.x, p.y, p.r);
  p.x = at.x; p.y = at.y;
}
