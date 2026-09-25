// The contestant slots (up to three) with their Prize Money, upgrades, perks and Challenge Cards, which one is
// selected, and the Veteran's own choices. Saved on this device only. Every field is cleaned on its own, so one bad
// value never costs a contestant; only a file that is not a roster at all is kept aside as unreadable.
import {cleanPlayerName} from './player-name.ts';
import type {ContestantRoster, RosterPick, SaveKey, SavedBuild, SavedContestant, VeteranChoice}
  from './persistence-types.ts';

export const CONTESTANT_LIMITS = {slots: 3, money: 9e12, runs: 1e9, keys: 16, step: 9, guns: 4, perks: 40,
  cards: 32} as const;
const ID = /^[A-Za-z]{1,24}$/, GUN = /^[a-z]{1,12}$/;

// Version 1 rosters hold the first eight perks, lettered A-H. Five grew into perks of the owner's list and become
// them; the other three are gone and their price comes back as Prize Money.
const V1_PERKS: Readonly<Record<string, string>> = {A: 'deepPockets', D: 'weaponHog', E: 'ripleys', F: 'particular',
  H: 'samus'};
const V1_REFUNDS: Readonly<Record<string, number>> = {B: 30000, C: 30000, G: 60000};
const v1Perks = (list: readonly string[]): string[] => list.flatMap(id => (V1_PERKS[id] ? [V1_PERKS[id]] : []));

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const whole = (v: unknown, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.floor(Math.max(0, Math.min(max, v))) : 0;

// Named small whole numbers (levels, tiers, slider positions): known-looking keys only, at most 16.
function steps(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObject(raw)) return out;
  for (const [k, v] of Object.entries(raw).slice(0, CONTESTANT_LIMITS.keys)) {
    if (!ID.test(k) || typeof v !== 'number' || !Number.isFinite(v)) continue;
    out[k] = Math.round(Math.max(-CONTESTANT_LIMITS.step, Math.min(CONTESTANT_LIMITS.step, v)));
  }
  return out;
}

// A list of ids: each once, matching the pattern, at most `max`.
function ids(raw: unknown, pattern: RegExp, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const v of raw) if (typeof v === 'string' && pattern.test(v) && !out.includes(v)) out.push(v);
  return out.slice(0, max);
}

export function savedBuildFrom(raw: unknown): SavedBuild {
  const r = isObject(raw) ? raw : {};
  return {levels: steps(r.levels), tiers: steps(r.tiers), sliders: steps(r.sliders), solo: steps(r.solo),
    guns: ids(r.guns, GUN, CONTESTANT_LIMITS.guns)};
}

// A contestant with every field cleaned (a version 1 one's perks renamed or refunded), or null when the slot holds no
// contestant at all.
export function savedContestantFrom(raw: unknown, version = 2): SavedContestant | null {
  if (!isObject(raw)) return null;
  const {perks, cards} = CONTESTANT_LIMITS, owned = ids(raw.perks, ID, perks), worn = ids(raw.equipped, ID, perks);
  const old = version < 2, refund = old ? owned.reduce((n, id) => n + (V1_REFUNDS[id] ?? 0), 0) : 0;
  const money = whole(whole(raw.money, CONTESTANT_LIMITS.money) + refund, CONTESTANT_LIMITS.money);
  return {name: cleanPlayerName(raw.name), money, earned: whole(raw.earned, CONTESTANT_LIMITS.money),
    runs: whole(raw.runs, CONTESTANT_LIMITS.runs), build: savedBuildFrom(raw.build),
    perks: old ? v1Perks(owned) : owned, equipped: old ? v1Perks(worn) : worn,
    cards: ids(raw.cards, ID, cards), chosen: ids(raw.chosen, ID, cards)};
}

export function veteranChoiceFrom(raw: unknown, version = 2): VeteranChoice {
  const r = isObject(raw) ? raw : {}, worn = ids(r.equipped, ID, CONTESTANT_LIMITS.perks);
  return {sliders: steps(r.sliders), equipped: version < 2 ? v1Perks(worn) : worn,
    chosen: ids(r.chosen, ID, CONTESTANT_LIMITS.cards)};
}

export const emptyRoster = (): ContestantRoster =>
  ({slots: [null, null, null], selected: null, veteran: {sliders: {}, equipped: [], chosen: []}});

function pickFrom(raw: unknown, slots: readonly (SavedContestant | null)[]): RosterPick {
  if (raw === 'veteran') return 'veteran';
  return typeof raw === 'number' && Number.isInteger(raw) && slots[raw] ? raw : null;
}

// Version 1 was the first roster (perks lettered A-H); version 2 names the owner's perks.
export function rosterFrom(raw: unknown, version = 2): ContestantRoster | undefined {
  const saved = isObject(raw) ? raw.slots : undefined;
  if (!isObject(raw) || !Array.isArray(saved)) return undefined;
  const slots = Array.from({length: CONTESTANT_LIMITS.slots}, (_, i) => savedContestantFrom(saved[i], version));
  return {slots, selected: pickFrom(raw.selected, slots), veteran: veteranChoiceFrom(raw.veteran, version)};
}

export const contestantsKey: SaveKey<ContestantRoster> = {
  name: 'bmbp2-contestants', version: 2, maxBytes: 30_000, defaults: emptyRoster,
  read: (raw, version) => rosterFrom(raw, version),
};
