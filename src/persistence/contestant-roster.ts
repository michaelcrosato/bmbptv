// The contestant slots (up to three) with their Prize Money, upgrades, perks and Challenge Cards, which one is
// selected, and the Veteran's own choices. Saved on this device only. Every field is cleaned on its own, so one bad
// value never costs a contestant; only a file that is not a roster at all is kept aside as unreadable.
import {cleanPlayerName} from './player-name.ts';
import type {ContestantRoster, RosterPick, SaveKey, SavedBuild, SavedContestant, VeteranChoice}
  from './persistence-types.ts';

export const CONTESTANT_LIMITS = {slots: 3, money: 9e12, runs: 1e9, keys: 16, step: 9, guns: 4, perks: 8,
  cards: 32} as const;
const ID = /^[A-Za-z]{1,24}$/, GUN = /^[a-z]{1,12}$/, PERK = /^[A-Z]$/;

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

// A contestant with every field cleaned, or null when the slot holds no contestant at all.
export function savedContestantFrom(raw: unknown): SavedContestant | null {
  if (!isObject(raw)) return null;
  const {perks, cards} = CONTESTANT_LIMITS;
  return {name: cleanPlayerName(raw.name), money: whole(raw.money, CONTESTANT_LIMITS.money),
    earned: whole(raw.earned, CONTESTANT_LIMITS.money), runs: whole(raw.runs, CONTESTANT_LIMITS.runs),
    build: savedBuildFrom(raw.build), perks: ids(raw.perks, PERK, perks), equipped: ids(raw.equipped, PERK, perks),
    cards: ids(raw.cards, ID, cards), chosen: ids(raw.chosen, ID, cards)};
}

export function veteranChoiceFrom(raw: unknown): VeteranChoice {
  const r = isObject(raw) ? raw : {};
  return {sliders: steps(r.sliders), equipped: ids(r.equipped, PERK, CONTESTANT_LIMITS.perks),
    chosen: ids(r.chosen, ID, CONTESTANT_LIMITS.cards)};
}

export const emptyRoster = (): ContestantRoster =>
  ({slots: [null, null, null], selected: null, veteran: {sliders: {}, equipped: [], chosen: []}});

function pickFrom(raw: unknown, slots: readonly (SavedContestant | null)[]): RosterPick {
  if (raw === 'veteran') return 'veteran';
  return typeof raw === 'number' && Number.isInteger(raw) && slots[raw] ? raw : null;
}

// Version 1 is the first roster; an older envelope would be upgraded here.
export function rosterFrom(raw: unknown): ContestantRoster | undefined {
  const saved = isObject(raw) ? raw.slots : undefined;
  if (!isObject(raw) || !Array.isArray(saved)) return undefined;
  const slots = Array.from({length: CONTESTANT_LIMITS.slots}, (_, i) => savedContestantFrom(saved[i]));
  return {slots, selected: pickFrom(raw.selected, slots), veteran: veteranChoiceFrom(raw.veteran)};
}

export const contestantsKey: SaveKey<ContestantRoster> = {
  name: 'bmbp2-contestants', version: 1, maxBytes: 30_000, defaults: emptyRoster,
  read: raw => rosterFrom(raw),
};
