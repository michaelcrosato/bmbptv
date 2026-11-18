// Contestant builds: a build's stat values (levels, then the pair sliders), which perks fit its slots and points,
// the starting contestant and the Veteran, and checking a build or card list that came from outside (a co-op guest,
// a saved session) so it never holds more than can be bought.
import {clamp} from '../../core/core-api.ts';
import type {BaseGunId, BoostId, PerkId} from '../world/world-types.ts';
import {CARDS, type CardId} from './challenge-cards.data.ts';
import {PERKS} from '../perks/perks.data.ts';
import {MAX_GUNS, MAX_TIER, SOLO_TABLE, STARTING_GUNS, STAT_PAIRS, STAT_TABLE, VETERAN_GUNS, type PairId,
  type SoloId, type StatId} from './contestant.data.ts';
import type {ContestantBuild} from './contestant-types.ts';

const STATS = Object.keys(STAT_TABLE) as StatId[];
const PAIRS = STAT_PAIRS.map(p => p.id);
const SOLOS = Object.keys(SOLO_TABLE) as SoloId[];
const GUNS: readonly BaseGunId[] = VETERAN_GUNS as readonly BaseGunId[];
const BOOST_STATS: readonly BoostId[] = ['prize', 'damage', 'rate', 'ammo', 'specialization', 'speed', 'magnet',
  'luck'];
const LEVEL_TOP = 3;

const fill = <K extends string>(keys: readonly K[], v: (k: K) => number): Record<K, number> =>
  Object.fromEntries(keys.map(k => [k, v(k)])) as Record<K, number>;

export function pairOf(stat: StatId): {id: PairId; left: StatId; right: StatId} {
  return STAT_PAIRS.find(p => p.left === stat || p.right === stat) as {id: PairId; left: StatId; right: StatId};
}

// Whether a pair's slider is open (both sides at level 3), and how far it reaches each way (its tier).
export function sliderRange(b: ContestantBuild, pair: PairId): number {
  const p = STAT_PAIRS.find(q => q.id === pair);
  if (!p || b.levels[p.left] < LEVEL_TOP || b.levels[p.right] < LEVEL_TOP) return -1;
  return clamp(b.tiers[pair], 0, MAX_TIER);
}

// A stat's value in this build: its level's value, or with the slider open, the slider decides.
export function statValue(b: ContestantBuild, stat: StatId): number {
  const t = STAT_TABLE[stat], pair = pairOf(stat), range = sliderRange(b, pair.id);
  if (range < 0) return t.levels[clamp(b.levels[stat], 0, LEVEL_TOP)] ?? 0;
  const pos = clamp(b.sliders[pair.id], -range, range), toward = stat === pair.left ? -pos : pos;
  return (toward >= 0 ? t.up[toward] : t.down[-toward]) ?? 0;
}

export function soloValue(b: ContestantBuild, id: SoloId): number {
  const values = SOLO_TABLE[id].values;
  return values[clamp(b.solo[id], 0, values.length - 1)] ?? 0;
}

// The eight bonuses a build starts a run with (the same stats sponsor gifts raise).
export function buildBonuses(b: ContestantBuild): Record<BoostId, number> {
  return fill(BOOST_STATS, id => statValue(b, id));
}

// Why this perk cannot join the ones already worn with this build (the line id that says so), or '' when it can: at
// most one action perk and one size perk are worn, and it must fit in the perk slots and points left.
export function perkClash(b: ContestantBuild, worn: readonly PerkId[], id: PerkId): string {
  const spec = PERKS[id], used = (k: 'slots' | 'points') => worn.reduce((n, q) => n + PERKS[q][k], 0);
  if (!soloValue(b, 'perkSlots')) return 'contestant.clash.slot_first';
  if (spec.action && worn.some(q => PERKS[q].action)) return 'contestant.clash.action';
  if (spec.size && worn.some(q => PERKS[q].size)) return 'contestant.clash.size';
  if (used('slots') + spec.slots > soloValue(b, 'perkSlots')) return 'contestant.clash.slots';
  if (used('points') + spec.points > soloValue(b, 'perkPoints')) return 'contestant.clash.points';
  return '';
}

// The perks this build may equip, in order: each known one once, if it fits beside the ones before it.
export function allowedPerks(b: ContestantBuild, perks: readonly PerkId[]): PerkId[] {
  const out: PerkId[] = [];
  for (const id of perks) {
    if (Object.hasOwn(PERKS, id) && !out.includes(id) && !perkClash(b, out, id)) out.push(id);
  }
  return out;
}

// The starting contestant: nothing bought, the handgun.
export function newBuild(): ContestantBuild {
  return {levels: fill(STATS, () => 0), tiers: fill(PAIRS, () => 0), sliders: fill(PAIRS, () => 0),
    solo: fill(SOLOS, () => 0), guns: [...STARTING_GUNS] as BaseGunId[]};
}

// The Veteran, for testing: every upgrade bought, sliders centred, four guns.
export function veteranBuild(): ContestantBuild {
  return {levels: fill(STATS, () => LEVEL_TOP), tiers: fill(PAIRS, () => MAX_TIER), sliders: fill(PAIRS, () => 0),
    solo: fill(SOLOS, id => SOLO_TABLE[id].values.length - 1), guns: [...GUNS]};
}

// A whole number in [lo, hi]; anything else is `or`.
const int = (v: unknown, lo: number, hi: number, or = lo): number =>
  (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : or) + 0;
const rec = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? v as never : {});

// A build from outside, made safe: every number whole and in range, sliders within their tier, known guns only
// (the handgun always first). Anything unreadable becomes the starting contestant's.
export function checkBuild(raw: unknown): ContestantBuild {
  const o = rec(raw), lv = rec(o.levels), tr = rec(o.tiers), sl = rec(o.sliders), so = rec(o.solo);
  const tiers = fill(PAIRS, k => int(tr[k], 0, MAX_TIER));
  const guns = Array.isArray(o.guns) ? GUNS.filter(g => (o.guns as unknown[]).includes(g)) : [];
  return {levels: fill(STATS, k => int(lv[k], 0, LEVEL_TOP)), tiers,
    sliders: fill(PAIRS, k => int(sl[k], -tiers[k], tiers[k], 0)),
    solo: fill(SOLOS, k => int(so[k], 0, SOLO_TABLE[k].values.length - 1)),
    guns: ['blaster', ...guns.filter(g => g !== 'blaster')].slice(0, MAX_GUNS) as BaseGunId[]};
}

// A card list from outside: known cards, each once, at most `max`.
export function checkCards(raw: unknown, max: number): CardId[] {
  if (!Array.isArray(raw)) return [];
  const out: CardId[] = [];
  for (const id of raw) {
    if (typeof id === 'string' && Object.hasOwn(CARDS, id) && !out.includes(id as CardId)) out.push(id as CardId);
  }
  return out.slice(0, max);
}
