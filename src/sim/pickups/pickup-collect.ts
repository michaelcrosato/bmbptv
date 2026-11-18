// Collecting an item: what each type does (weapons, prizes, money, the gold star, shields, wipes, extra HP,
// geometry gems), the counters it bumps, and its floating label, sparks, sounds and host lines.
import {lineRef, type LineRef} from '../../core/core-api.ts';
import {inputBlocked, prizeLine, say} from '../broadcast/broadcast.ts';
import {roomRecord} from '../circuit/circuit.ts';
import {addScore, isDemo} from '../combat/combat.ts';
import {extraSeconds, useWipe} from '../perks/perks.ts';
import {grantInvulnerability, isAlive} from '../players/players.ts';
import {gainHealth} from '../team/team.ts';
import {cardOn} from '../contestant/challenge-cards.ts';
import {CARD_RULES} from '../contestant/challenge-cards.data.ts';
import {pickupSpecialWeapon, weaponColor} from '../weapons/weapons.ts';
import {a11y, caption, floatText, notice, sound, spark} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {Pickup, Player, SpecialWeaponId} from '../world/world-types.ts';
import {MONEY_VALUE_KEYS, PICKUP_KEYS, PRIZE_VALUE_KEYS} from './pickups-tuning.ts';
import {prizePayout} from './pickups.ts';
import {MONEY_TYPES, PICKUP_COLORS, PRIZES} from './prizes.data.ts';
import {PROTECTION_KEYS} from '../players/players-tuning.ts';
import {GUN_DROPS} from '../weapons/weapons.data.ts';

interface Effect { label: LineRef | null; color: string; value: number; powerup: boolean }
const NONE: Effect = {label: null, color: PICKUP_COLORS.gold, value: 0, powerup: false};

const isGun = (type: string): type is SpecialWeaponId => (GUN_DROPS as readonly string[]).includes(type);
const prizeOf = (type: string) => (Object.hasOwn(PRIZES, type) ? PRIZES[type as keyof typeof PRIZES] : null);
const isMoney = (type: string) => (MONEY_TYPES as readonly string[]).includes(type);

// A player takes an item. Nothing is taken during travel between rooms, by a player who is down, or in the moment
// after a rule card or the walk-on while controls are still locked (the item stays); the room may take the item over
// (keys, potions, gun racks).
export function collect(s: Sim, p: Player, item: Pickup): void {
  if (item.collected) return;
  if (!isDemo(s) && (!isAlive(p) || s.w.phase === 'transition' || inputBlocked(s))) return;
  if (s.room?.collect?.(s, p, item)) return;
  item.collected = true;
  const effect = pickupEffect(s, p, item.type);
  count(s, p, item.type, effect.value);
  if (effect.powerup) say(s, 'powerup', true);
  if (effect.value) {
    addScore(s, effect.value, p.pid);
    if (s.w.phase === 'bonus' || s.w.phase === 'secretBonus') s.w.team.bonusValue += effect.value;
    sound(s, 'cash');
  }
  if (item.type === 'geom') { spark(s, item.x, item.y, PICKUP_COLORS.geom, 3, 30); return; }
  if (!effect.label && !effect.value) return;
  const label = effect.label ?? lineRef('pickup.money', {value: Math.floor(Math.max(0, effect.value))});
  floatText(s, label, item.x, item.y - 14, effect.color, effect.label ? 1 : 2);
  spark(s, item.x, item.y, effect.color, 8, 90);
}

// Every item counts as a pickup for the player and the room; only prizes and money count toward the team's PRIZES.
function count(s: Sim, p: Player, type: string, value: number): void {
  if (isDemo(s)) return;
  p.stats.pickups++;
  roomRecord(s).prizes++;
  const prize = prizeOf(type);
  if (prize || isMoney(type)) s.w.team.prizes++;
  if (prize) { p.stats.prizes[type] = (p.stats.prizes[type] ?? 0) + 1; p.stats.prizeValue += value; }
}

function pickupEffect(s: Sim, p: Player, type: string): Effect {
  if (isGun(type)) {
    sound(s, 'power');
    return {label: pickupSpecialWeapon(s, p, type), color: weaponColor(type), value: 0, powerup: true};
  }
  const prize = prizeOf(type);
  if (prize) return prizeEffect(s, p, type as keyof typeof PRIZE_VALUE_KEYS, prize);
  switch (type) {
    case 'invulnerability': return starEffect(s, p);
    case 'shield':
      // A new shield never shortens a longer one. Time, What Is Time? adds seconds.
      p.shield = Math.max(p.shield, tune(s, PICKUP_KEYS.shieldSeconds) + extraSeconds(s, p));
      sound(s, 'power');
      return {label: lineRef('pickup.shield_up'), color: PICKUP_COLORS.cyan, value: 0, powerup: true};
    case 'nuke': {
      // useWipe stores it (and says so) when the pocket has room, else detonates it: only a detonation says BINGO.
      const stored = p.wipes;
      useWipe(s, p, true);
      return p.wipes > stored ? NONE : {label: lineRef('pickup.bingo'), color: PICKUP_COLORS.cyan, value: 0,
        powerup: false};
    }
    case 'heart':
      gainHealth(s, p, 1);
      sound(s, 'power');
      return {label: lineRef('player.gain_hp', {hp: 1}), color: PICKUP_COLORS.pink, value: 0, powerup: true};
    case 'cash': case 'gold': case 'geom':
      return {...NONE, color: type === 'geom' ? PICKUP_COLORS.geom : PICKUP_COLORS.gold,
        value: prizePayout(s, p, tune(s, MONEY_VALUE_KEYS[type]))};
    default: return NONE;
  }
}

function prizeEffect(s: Sim, p: Player, type: keyof typeof PRIZE_VALUE_KEYS,
  prize: (typeof PRIZES)[keyof typeof PRIZES]): Effect {
  const value = prizePayout(s, p, tune(s, PRIZE_VALUE_KEYS[type]));
  prizeLine(s, prize.rare);
  const label = lineRef('pickup.prize', {prize: lineRef(`prize.${type.toLowerCase()}.name`), value: Math.floor(value)});
  return {label, color: prize.rare ? PICKUP_COLORS.pink : PICKUP_COLORS.gold, value, powerup: false};
}

// The gold star: timed invulnerability (longer with I'm Invincible! and Time, What Is Time?). Its caption goes to the
// player who took it.
function starEffect(s: Sim, p: Player): Effect {
  const longer = cardOn(s, 'invincible') ? CARD_RULES.invincibleTime : 1;
  const seconds = tune(s, PROTECTION_KEYS.invulnerabilitySeconds) * longer + extraSeconds(s, p);
  grantInvulnerability(s, p, seconds);
  const tenths = Math.round(seconds * 10) / 10;
  const text = seconds > 0 ? lineRef('pickup.invulnerable_caption', {seconds: tenths})
    : lineRef('dev.text', {text: 'Invulnerability duration is zero in Dev Mode.'}); // lines-ok Dev Mode's own text
  if (s.w.players.filter(q => q.connected).length > 1) notice(s, text, p.pid);
  else caption(s, text, 3);
  a11y(s, text, p.pid);
  sound(s, 'power');
  return {label: seconds > 0 ? lineRef('pickup.invulnerable', {seconds: tenths})
    : lineRef('pickup.invulnerability_off'),
    color: PICKUP_COLORS.gold, value: 0, powerup: true};
}
