// Firing: the trigger, Ripley's specials firing together on their own cadence, each gun's damage and cadence
// (bonuses, Particular's level, tuning), and the projectile guns' patterns: the handgun, the shotgun's short pellet
// burst, the SMG's shaky stream, the rifle's piercing shot, the spread fan, rapid barrels, parallel lasers and
// rockets, each from both hands with Dual Wield. The perks that change shots: Bank Shot (a bounce), Penetrator Rounds
// (one more enemy), Spread, Laser and Rocketeer. The minigun ray and the flame cone are in weapon-hitscan.ts.
import {cos, sin} from '../../core/core-api.ts';
import {addBullet} from '../bullets/bullets.ts';
import {cardOn} from '../contestant/challenge-cards.ts';
import {CARD_RULES} from '../contestant/challenge-cards.data.ts';
import {showPlayer} from '../perks/perk-body.ts';
import {aoeBonus, gunBoost, hasPerk} from '../perks/perks.ts';
import {PLAYER_KEYS} from '../players/players-tuning.ts';
import {bonusFactor, bonusValue} from '../rewards/rewards.ts';
import {emit, rand, randRange, tune, type Sim} from '../world/sim-context.ts';
import {sound} from '../world/fx.ts';
import type {Bullet, Player, WeaponId} from '../world/world-types.ts';
import {fireCone, fireRay, type GunShot} from './weapon-hitscan.ts';
import {rollJam} from './weapon-jam.ts';
import {isBaseGun} from './weapon-carry.ts';
import {activeGun, gunLevel, syncSlots} from './weapons.ts';
import {GUN_TUNING, SHOT_TUNING, WEAPON_KEYS} from './weapons-tuning.ts';
import {BASE_GUN_PATTERN, BULLET_RADIUS, MUZZLE, WEAPON_TABLE} from './weapons.data.ts';

type ProjectileGun = keyof typeof SHOT_TUNING;
const LASER_PIERCE = 999;              // a piercing laser passes through every enemy in its path
const RAPID_JITTER = 0.025, RAPID_BARREL = 4, RAPID_FAN = 8, LASER_GAP = 10;
const DUAL_GAP = 7;                    // Dual Wield: each hand's gun sits this far to the side of the aim

// The damage bonus and Dev Mode multiplier every player weapon shares (room guns use this too). A penalty never
// takes more than 90% off.
export function playerPower(s: Sim, p: Player): number {
  const volatile = cardOn(s, 'volatile') ? CARD_RULES.volatileDamage : 1;
  return bonusFactor(s, p, 'damage') * tune(s, PLAYER_KEYS.damage) * volatile;
}
export function weaponPower(s: Sim, p: Player, type: WeaponId): number {
  return playerPower(s, p) * tune(s, GUN_TUNING[type].keys.damage);
}

// Seconds between shots: faster with the FIRE RATE bonus; the minigun also with SPECIALIST.
export function fireInterval(s: Sim, p: Player, type: WeaponId): number {
  const spec = type === 'minigun' ? bonusFactor(s, p, 'specialization') : 1;
  return tune(s, GUN_TUNING[type].keys.interval) / bonusFactor(s, p, 'rate') / spec /
    tune(s, PLAYER_KEYS.fireRate);
}

// Pull the trigger toward `angle`, if the gun is ready (and not jammed). The room may take over firing (its own guns).
// A shot shows a Sneaky player again.
export function firePlayer(s: Sim, p: Player, angle: number): void {
  if (p.rollT > 0 || p.deadT > 0 || p.fireT > 0 || (p.jam > 0 && !p.vehicle)) return;
  showPlayer(s, p, p.hidden);
  if (s.room?.fire?.(s, p, angle)) { if (p.fireT > 0) rollJam(s, p); return; }
  if (hasPerk(s, p, 'ripleys') && !p.vehicle && p.weaponSlots.length) {
    const home = p.weapon;
    for (const slot of p.weaponSlots) {
      if (slot.fireT > 0) continue;
      p.weapon = slot.type;
      slot.fireT = fireGun(s, p, slot.type, angle);
    }
    syncSlots(p, isBaseGun(home) ? home : p.guns[0]);
    rollJam(s, p);
    return;
  }
  fireGun(s, p, activeGun(p), angle);
  rollJam(s, p);
}

// One gun fires once. Returns its cooldown.
function fireGun(s: Sim, p: Player, type: WeaponId, angle: number): number {
  const level = gunLevel(s, p, type), power = weaponPower(s, p, type);
  const damage = tune(s, GUN_TUNING[type].keys.baseDamage) * (type === 'rocket' ? 1 + 0.25 * (level - 1) : 1) * power;
  p.fireT = fireInterval(s, p, type);
  p.aim = angle;
  const shot: GunShot = {type, level, damage, power, angle, x: p.x, y: p.y,
    pierce: hasPerk(s, p, 'penetrator') ? 1 : 0};
  const count = type === 'minigun' ? fireRay(s, p, shot) : type === 'flame' ? fireCone(s, p, shot)
    : fireHands(s, p, shot, type);
  p.stats.shots += count;
  s.w.team.shots += count;
  if (p.vehicle) { p.vehicle.aim = angle; p.vehicle.flash = 0.06; }
  if (s.w.config.kind !== 'demo') sound(s, WEAPON_TABLE[type].sound, undefined, p.pid); // the title demo is silent
  emit(s, {k: 'fx', fx: 'muzzle', x: p.x + cos(angle) * MUZZLE.flash, y: p.y + sin(angle) * MUZZLE.flash, angle,
    color: WEAPON_TABLE[type].color, count: type === 'flame' ? 1 : 2, by: p.pid});
  return p.fireT;
}

// Dual Wield: a contestant's own gun on foot fires from both hands, one pattern either side of the aim.
function fireHands(s: Sim, p: Player, shot: GunShot, type: ProjectileGun): number {
  if (p.vehicle || !isBaseGun(type) || !hasPerk(s, p, 'dualWield')) return fireProjectiles(s, p, shot, type);
  const c = cos(shot.angle), sn = sin(shot.angle), x = shot.x, y = shot.y;
  let n = 0;
  for (const side of [-DUAL_GAP, DUAL_GAP]) {
    n += fireProjectiles(s, p, {...shot, x: x - sn * side, y: y + c * side}, type);
  }
  return n;
}

// The projectile patterns. Returns how many projectiles left the gun.
function fireProjectiles(s: Sim, p: Player, shot: GunShot, type: ProjectileGun): number {
  const a = shot.angle, level = shot.level;
  if (type === 'spread') {
    const n = tune(s, WEAPON_KEYS['spread.pellets']) + 2 * (level - 1) + extraSpreadPellets(s, p);
    const half = tune(s, WEAPON_KEYS['spread.angle']);
    for (let i = 0; i < n; i++) shootBullet(s, p, shot, type, a + (n === 1 ? 0 : (i / (n - 1) * 2 - 1) * half), 0);
    return n;
  }
  if (type === 'rapid') {
    // Level 1 alternates barrels, per player; higher levels fire a small fan of streams.
    const barrel = p.stats.shots % 2 ? RAPID_BARREL : -RAPID_BARREL;
    for (let i = 0; i < level; i++) {
      const side = level === 1 ? barrel : (i - (level - 1) / 2) * RAPID_FAN;
      shootBullet(s, p, shot, type, a + randRange(s, 'weapons', -RAPID_JITTER, RAPID_JITTER), side);
    }
    return level;
  }
  if (type === 'laser') {
    for (let i = 0; i < level; i++) shootBullet(s, p, shot, type, a, (i - (level - 1) / 2) * LASER_GAP);
    return level;
  }
  if (type === 'shotgun') {
    const n = BASE_GUN_PATTERN.pellets, half = BASE_GUN_PATTERN.halfAngle;
    for (let i = 0; i < n; i++) shootBullet(s, p, shot, type, a + (i / (n - 1) * 2 - 1) * half, 0);
    return n;
  }
  const jitter = type === 'smg' ? BASE_GUN_PATTERN.smgJitter : 0;
  shootBullet(s, p, shot, type, jitter ? a + randRange(s, 'weapons', -jitter, jitter) : a, 0);
  return 1;
}

// SPECIALIST (and the Spread perk) on the spread gun: two more pellets per whole point, plus two more with a chance
// equal to the fraction (a penalty adds none).
function extraSpreadPellets(s: Sim, p: Player): number {
  const value = Math.max(0, bonusValue(s, p, 'specialization')) + gunBoost(s, p, 'spread');
  const whole = Math.floor(value), part = value - whole;
  return 2 * (whole + (part > 0 && rand(s, 'weapons') < part ? 1 : 0));
}

// One projectile. It starts at the barrel tip (offset sideways by `side`, along the trigger's aim) and flies along
// its own angle (sim/bullets sweeps its path each step). SPECIALIST and the Laser perk widen lasers; SPECIALIST,
// Rocketeer and AOE Farmer widen rocket blasts.
function shootBullet(s: Sim, p: Player, shot: GunShot, type: ProjectileGun, angle: number, side: number): void {
  const keys = SHOT_TUNING[type].keys, speed = tune(s, keys.speed);
  const spec = Math.max(-0.9, bonusValue(s, p, 'specialization')), c = cos(shot.angle), sn = sin(shot.angle);
  const r = type === 'rocket' ? BULLET_RADIUS.rocket
    : type === 'laser' ? BULLET_RADIUS.laser * (1 + spec) * (1 + gunBoost(s, p, 'laser')) : BULLET_RADIUS.other;
  const pierce = type === 'laser' && tune(s, WEAPON_KEYS['laser.pierce']) ? LASER_PIERCE
    : (type === 'rifle' ? BASE_GUN_PATTERN.riflePierce : 0) + shot.pierce;
  const blast = type === 'rocket' ? Math.sqrt(1 + spec) * (1 + gunBoost(s, p, 'rocket') + aoeBonus(s, p)) : 1;
  addBullet(s, {owner: p.pid, x: shot.x + c * MUZZLE.bullet - sn * side,
    y: shot.y + sn * MUZZLE.bullet + c * side, vx: cos(angle) * speed, vy: sin(angle) * speed, angle, type,
    weapon: type, t: tune(s, keys.life), r, damage: shot.damage, level: shot.level, pierce, blastScale: blast,
    bounce: hasPerk(s, p, 'bankShot') ? 1 : 0});
}

// A rocket's blast radius: tuned radius, +30% per Particular level, and the SPECIALIST bonus and perks (fixed when
// fired).
export function rocketBlast(s: Sim, b: Bullet): number {
  return tune(s, WEAPON_KEYS['rocket.blast']) * (1 + 0.3 * (b.level - 1)) * b.blastScale;
}
