// Rewards: sponsor gifts after a room clear (three per contestant, tiers by luck, a 10-second choice that picks the
// leftmost gift for anyone who has not chosen, the gift command from the gift panel), the stat bonuses they add up to
// (with upgrades, cards, perks and Dev Mode stacks), and the fans' gift after The House.
import {clamp, dist2, keepWhere, lineRef, pushCapped, type LineRef} from '../../core/core-api.ts';
import {CARD_RULES} from '../contestant/challenge-cards.data.ts';
import {announce, say} from '../broadcast/broadcast.ts';
import {CIRCUIT_TIMES} from '../circuit/circuit.data.ts';
import {roomEntry} from '../circuit/room-lookup.ts';
import {roomRecord} from '../circuit/room-records.ts';
import {secretDoorLine} from '../circuit/secrets.ts';
import {perkStat} from '../perks/perks.ts';
import {setPhase} from '../phases/phases.ts';
import {isAlive, isTeamPlay} from '../players/players.ts';
import type {Sim} from '../sim-types.ts';
import {extendWeaponGift} from '../weapons/weapons.ts';
import {notice, sound, spark, stat} from '../world/fx.ts';
import {LIMITS} from '../world/limits.ts';
import {emit, nextId, rand, randInt, tune} from '../world/sim-context.ts';
import type {BoostId, Player, SponsorGift} from '../world/world-types.ts';
import {REWARD_TUNING} from './rewards-tuning.ts';
import {stepRerollPad} from './reroll-pad.ts';
import {BOOST_STACK, BOOST_TABLE, GIFT_LAYOUT, NO_LUCK_ODDS, SPONSORS, GIFT_TIER_COLORS,
  TIER_ODDS} from './rewards.data.ts';

export {BOOST_TABLE as BOOSTS, GIFT_TIER_COLORS} from './rewards.data.ts';

const K = REWARD_TUNING.keys;
const BOOST_IDS = Object.keys(BOOST_TABLE) as BoostId[];

// A player's total bonus for one stat: their contestant upgrades and the team's Challenge Cards (either may be a
// penalty), their perks where perks work (bonus or penalty), gifts collected, Coherency, and Dev Mode stacks. Luck
// stays within 0-100.
export function bonusValue(s: Sim, p: Player, id: BoostId): number {
  const personal = Math.max(0, p.bonuses[id] ?? 0), stacks = s.w.team.boosts[id] ?? 0;
  const value = (p.base[id] ?? 0) + perkStat(s, p, id) + personal + coherence(p, id) +
    (BOOST_STACK[id] ?? BOOST_TABLE[id].tiers[0] ?? 0) * stacks;
  return id === 'luck' ? clamp(value, 0, 100) : Math.round(value * 10000) / 10000;
}

// A bonus as a multiplier (1 + bonus). A penalty never takes more than 90% off, or all of a payout (the Prize Bonus).
export function bonusFactor(s: Sim, p: Player, id: BoostId): number {
  return Math.max(id === 'prize' ? 0 : 0.1, 1 + bonusValue(s, p, id));
}

// Coherency: each teammate in range adds to damage, fire rate and gun time; nobody in range takes as much away.
function coherence(p: Player, id: BoostId): number {
  const n = p.coherence, c = CARD_RULES.coherence;
  if (n < 0 || (id !== 'damage' && id !== 'rate' && id !== 'ammo')) return 0;
  return n > 0 ? c[id] * n : -c[id];
}

// Tier odds in percent (tier 1..5) for this much luck.
export function tierOdds(luck: number): readonly number[] {
  if (luck <= 0) return NO_LUCK_ODDS;
  return TIER_ODDS.find(row => luck >= row.atLeast)?.odds ?? NO_LUCK_ODDS;
}

// A tier from a roll in [0, 1).
export function rollTier(luck: number, roll: number): number {
  let cutoff = 0;
  const odds = tierOdds(luck);
  for (let i = 0; i < odds.length; i++) {
    cutoff += odds[i] ?? 0;
    if (roll * 100 < cutoff) return i + 1;
  }
  return 5;
}

// How a bonus reads on a card: "+15%", "+2.5s" (gun time) or "+10" (luck); a penalty reads "-20%".
export function giftBonusText(id: BoostId, value: number): LineRef {
  const way = value < 0 ? 'down' : 'up', v = Math.abs(value);
  if (id === 'ammo') return lineRef(`gift.bonus.seconds_${way}`, {value: Math.round(v * 10) / 10});
  if (id === 'luck') return lineRef(`gift.bonus.points_${way}`, {value: v});
  return lineRef(`gift.bonus.percent_${way}`, {value: Math.round(v * 10000) / 100});
}

// A sponsor stat's name as gifts show it ("DAMAGE", "GUN TIME"), and as a sentence names it ("Weapon duration").
export const boostName = (id: BoostId): LineRef => lineRef(`boost.${id.toLowerCase()}.name`);
export const boostStat = (id: BoostId): LineRef => lineRef(`boost.${id.toLowerCase()}.stat`);

// What this player would get from a gift: "+30% DAMAGE".
export function giftDetail(id: BoostId, tier: number): LineRef {
  const amount = BOOST_TABLE[id].tiers[tier - 1] ?? 0;
  return lineRef('gift.detail', {bonus: giftBonusText(id, amount), stat: boostName(id)});
}

// Three different gifts for every contestant, floating in a row (each sees and takes only their own).
export function offerSponsorGifts(s: Sim): void {
  const w = s.w, t = w.team;
  t.gifts.length = 0;
  t.giftChosen = false;
  t.giftT = tune(s, K.giftChoice);
  for (const p of w.players) offerGiftsFor(s, p);
  emit(s, {k: 'run', what: 'giftsOffered', room: w.circuit.current});
}

// One contestant's three gifts (the offer, or a re-roll of it): different stats, tiers by their luck.
export function offerGiftsFor(s: Sim, p: Player): void {
  const t = s.w.team, sponsor = SPONSORS[t.round % SPONSORS.length] ?? '', pool = [...BOOST_IDS];
  for (let index = 0; index < GIFT_LAYOUT.perPlayer; index++) {
    const boost = pool.splice(randInt(s, 'gifts', 0, pool.length - 1), 1)[0] as BoostId;
    const tier = rollTier(bonusValue(s, p, 'luck'), rand(s, 'gifts'));
    const x = GIFT_LAYOUT.x0 + index * GIFT_LAYOUT.dx, spot = s.room?.giftSpot?.(s, x, GIFT_LAYOUT.y);
    const gift: SponsorGift = {id: nextId(s), owner: p.pid, boost, tier, x: spot?.x ?? x, y: spot?.y ?? GIFT_LAYOUT.y,
      sponsor, taken: false};
    pushCapped(t.gifts, gift, LIMITS.gifts);
  }
}

// The fans' gift after The House's jackpot: one last choice, then the cash-out door (or the secret lounge, which is
// mentioned only when its door has been earned).
export function offerFansGift(s: Sim): void {
  setPhase(s, 'intermission');
  offerSponsorGifts(s);
  const lounge = secretDoorLine(s);
  announce(s, lineRef('gift.fans.title'), lineRef(lounge ? 'gift.fans.lounge_caption' : 'gift.fans.caption'),
    'fanGift', 2.7, lounge ?? lineRef('gift.fans.sub'));
}

// The gift command (the gift panel): this player's `index`-th remaining gift, 0..2, while gifts are on offer.
export function chooseGift(s: Sim, p: Player, index: number): void {
  const t = s.w.team;
  if (s.w.phase !== 'intermission' || t.giftChosen) return;
  const gift = t.gifts.filter(g => g.owner === p.pid)[index];
  if (gift) grantGift(s, p, gift);
}

// Each step while gifts float: walk-up pickups after a short delay, absent players take their leftmost gift, and when
// the choice time runs out everyone who has not chosen does too.
export function stepGifts(s: Sim): void {
  const w = s.w, t = w.team;
  stepRerollPad(s);
  if (w.phase !== 'intermission' || t.giftChosen || !t.gifts.length) return;
  t.giftT = Math.max(0, t.giftT - s.dt);
  for (const p of w.players) {
    if (!p.connected || t.giftT <= 1e-7) takeFirst(s, p);
  }
  if (t.giftChosen || tune(s, K.giftChoice) - t.giftT < tune(s, K.giftLock)) return;
  const reach = GIFT_LAYOUT.reach * GIFT_LAYOUT.reach;
  for (const gift of t.gifts) {
    const p = w.players[gift.owner];
    if (p && isAlive(p) && dist2(p, gift) < reach) { grantGift(s, p, gift); return; }
  }
}

function takeFirst(s: Sim, p: Player): void {
  const gift = s.w.team.gifts.find(g => g.owner === p.pid);
  if (gift) grantGift(s, p, gift);
}

// Grant a gift: the stat goes up for the rest of the run, the player's other gifts vanish, and when the whole team has
// chosen, the exits open.
function grantGift(s: Sim, p: Player, gift: SponsorGift): void {
  const w = s.w, t = w.team, id = gift.boost;
  const amount = BOOST_TABLE[id].tiers[gift.tier - 1] ?? 0, before = p.bonuses[id] ?? 0;
  p.bonuses[id] = id === 'luck' ? Math.min(100, before + amount) : Math.round((before + amount) * 10000) / 10000;
  const delta = (p.bonuses[id] ?? 0) - before;
  p.bonusCount++;
  t.prizes++;
  stat(s, 'gifts', p.pid);
  if (id === 'ammo' || id === 'specialization') extendWeaponGift(s, p, id, delta);
  keepWhere(t.gifts, g => g.owner !== p.pid);
  spark(s, gift.x, gift.y, GIFT_TIER_COLORS[gift.tier - 1] ?? '#ffffff', 28, 150);
  const label = lineRef('gift.tier_label', {tier: gift.tier, detail: giftDetail(id, gift.tier)});
  // The banner says "your bonus": only for the one player on the show. A teammate's pick, or the gift an absent
  // player takes by default, is a notice (even when that leaves one player connected).
  if (isTeamPlay(s) || !p.connected) notice(s, lineRef('gift.taken_by', {player: p.name, gift: label}));
  else announce(s, label, lineRef('gift.caption'), '', 2.6, secretDoorLine(s));
  say(s, 'powerup', true);
  sound(s, 'power');
  emit(s, {k: 'crowd'});
  if (!t.gifts.length) giftsDone(s);
}

function giftsDone(s: Sim): void {
  const w = s.w;
  w.team.giftChosen = true;
  roomRecord(s).gift = true;
  setPhase(s, roomEntry(s, w.circuit.current).parent ? 'secretExit' : 'exit');
  w.circuit.doorLock = CIRCUIT_TIMES.doorsAfterChoice;
}
