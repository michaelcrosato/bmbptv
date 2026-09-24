// A contestant as the screens use it: the saved slot made safe (known perks and cards only, upgrades checked by the
// simulation), the Veteran built from its choices, and the roster changes (create, delete, select, write back).
// Pure: the app saves the roster the screens hand it.
import type {ContestantRoster, RosterPick, SavedContestant, VeteranChoice}
  from '../../../persistence/persistence-api.ts';
import {allowedPerks, CARDS, checkBuild, checkCards, newBuild, soloValue, STARTING_PERKS, veteranBuild,
  type CardId, type ContestantBuild, type PerkId} from '../../../sim/sim-api.ts';

export const PERK_IDS = Object.keys(STARTING_PERKS) as PerkId[];
export const CARD_IDS = Object.keys(CARDS) as CardId[];
export const VETERAN_NAME = 'VETERAN';

export interface Contestant {
  name: string;
  money: number; earned: number; runs: number;
  build: ContestantBuild;
  perks: PerkId[];           // unlocked
  equipped: PerkId[];        // worn into the next show (fits the slots and points, one action perk)
  cards: CardId[];           // unlocked
  chosen: CardId[];          // picked for the next show (up to the card slots)
  veteran: boolean;          // the testing contestant: owns everything, pays nothing, banks nothing
}

const ownPerks = (raw: readonly string[], owned: readonly PerkId[]): PerkId[] =>
  raw.filter((id): id is PerkId => owned.includes(id as PerkId));

// Equipped perks and chosen cards trimmed to what the contestant owns and has room for.
export function fitChoices(c: Contestant): Contestant {
  const equipped = allowedPerks(c.build, ownPerks(c.equipped, c.perks));
  const chosen = checkCards(c.chosen.filter(id => c.cards.includes(id)), soloValue(c.build, 'cardSlots'));
  return {...c, equipped, chosen};
}

export function fromSaved(s: SavedContestant): Contestant {
  const perks = PERK_IDS.filter(id => s.perks.includes(id));
  return fitChoices({name: s.name, money: s.money, earned: s.earned, runs: s.runs, build: checkBuild(s.build), perks,
    equipped: ownPerks(s.equipped, perks), cards: checkCards(s.cards, CARD_IDS.length),
    chosen: checkCards(s.chosen, CARD_IDS.length), veteran: false});
}

export function toSaved(c: Contestant): SavedContestant {
  const b = c.build;
  return {name: c.name, money: c.money, earned: c.earned, runs: c.runs,
    build: {levels: {...b.levels}, tiers: {...b.tiers}, sliders: {...b.sliders}, solo: {...b.solo}, guns: [...b.guns]},
    perks: [...c.perks], equipped: [...c.equipped], cards: [...c.cards], chosen: [...c.chosen]};
}

// The Veteran: every upgrade, perk and card, with its own slider positions, perks and card.
export function veteranOf(v: VeteranChoice): Contestant {
  const build = checkBuild({...veteranBuild(), sliders: v.sliders});
  return fitChoices({name: VETERAN_NAME, money: 0, earned: 0, runs: 0, build, perks: [...PERK_IDS],
    equipped: ownPerks(v.equipped, PERK_IDS), cards: [...CARD_IDS], chosen: checkCards(v.chosen, CARD_IDS.length),
    veteran: true});
}

export function contestantAt(r: ContestantRoster, pick: RosterPick): Contestant | null {
  if (pick === 'veteran') return veteranOf(r.veteran);
  const s = pick === null ? null : r.slots[pick];
  return s ? fromSaved(s) : null;
}

export const pickedContestant = (r: ContestantRoster): Contestant | null => contestantAt(r, r.selected);

// The roster with this contestant written back where the selection points.
export function withPicked(r: ContestantRoster, c: Contestant): ContestantRoster {
  if (r.selected === 'veteran') {
    return {...r, veteran: {sliders: {...c.build.sliders}, equipped: [...c.equipped], chosen: [...c.chosen]}};
  }
  if (r.selected === null || !r.slots[r.selected]) return r;
  const slots = [...r.slots];
  slots[r.selected] = toSaved(c);
  return {...r, slots};
}

export const selectPick = (r: ContestantRoster, pick: RosterPick): ContestantRoster => ({...r, selected: pick});

// A new contestant in an empty slot, selected: no money yet, nothing bought, the handgun.
export function createContestant(r: ContestantRoster, slot: number, name: string): ContestantRoster {
  if (slot < 0 || slot >= r.slots.length || r.slots[slot]) return r;
  const slots = [...r.slots];
  slots[slot] = toSaved({name, money: 0, earned: 0, runs: 0, build: newBuild(), perks: [], equipped: [], cards: [],
    chosen: [], veteran: false});
  return {...r, slots, selected: slot};
}

export function deleteContestant(r: ContestantRoster, slot: number): ContestantRoster {
  if (!r.slots[slot]) return r;
  const slots = [...r.slots];
  slots[slot] = null;
  return {...r, slots, selected: r.selected === slot ? null : r.selected};
}
