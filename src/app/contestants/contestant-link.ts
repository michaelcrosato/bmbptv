// Contestants join the app here: the saved roster (read fresh on every use, so two tabs never undo each other's
// purchases), this tab's own selection, the selected contestant as a show's player, and banking a finished route
// show (winnings and Prize Boxes). A continue followed by another ending banks only what was won since; practice,
// Dev Mode, editor and demo runs bank nothing.
import {contestantsKey, playerNameKey, type ContestantRoster, type RosterPick,
  type Store} from '../../persistence/persistence-api.ts';
import type {CardId, RunPlayer, World} from '../../sim/sim-api.ts';
import {prizeBoxes, settleRoster, showRun, type RunBank} from '../../ui/ui-api.ts';

// What this tab banked for the show in progress (a show is known by its seed).
interface Banked { seed: number; amount: number; boxed: boolean }

export class ContestantLink {
  private readonly store: Store;
  private pick: RosterPick;
  private readonly banked = new Map<string, Banked>(); // by contestant (same-screen co-op banks several)
  private readonly listeners = new Set<() => void>();

  constructor(store: Store) {
    this.store = store;
    this.pick = store.load(contestantsKey).selected;
  }

  // The saved roster with this tab's selection (another tab may have chosen someone else since).
  roster(): ContestantRoster {
    const r = this.store.load(contestantsKey), pick = this.pick;
    return {...r, selected: pick === 'veteran' || (pick !== null && r.slots[pick]) ? pick : null};
  }

  save(r: ContestantRoster): boolean {
    const before = JSON.stringify(this.roster());
    this.pick = r.selected;
    const ok = this.store.save(contestantsKey, r);
    const slot = typeof r.selected === 'number' ? r.slots[r.selected] : null;
    if (ok && slot) this.store.save(playerNameKey, slot.name);
    if (JSON.stringify(this.roster()) !== before) for (const fn of this.listeners) fn();
    return ok;
  }

  // The name given to a contestant last on this device (a new contestant's suggestion).
  lastName(): string { return this.store.has(playerNameKey) ? this.store.load(playerNameKey) : ''; }

  // Called when this tab's contestant changes (another choice, a purchase, an equipped perk).
  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // The selected contestant as a show's player, with the Challenge Cards picked; null when nobody is selected.
  local(): {player: RunPlayer; cards: CardId[]} | null { return showRun(this.roster()); }

  // A run ended: bank a route show for the selected contestant (or the one picked: a same-screen seat's). What the
  // results screen says, or null.
  runEnded(w: World, rand: () => number = Math.random, pick: RosterPick = this.roster().selected): RunBank | null {
    if (w.config.kind !== 'route' || !w.config.records) return null;
    const was = this.banked.get(String(pick)), same = was?.seed === w.seed ? was : null;
    const score = Math.max(0, w.team.score), boxes = same?.boxed ? 0 : prizeBoxes(w.team), r = this.roster();
    const got = settleRoster({...r, selected: pick}, {amount: score - (same?.amount ?? 0), newRun: !same, boxes},
      rand);
    if (!got) return null;
    if (!got.bank.veteran && !this.store.save(contestantsKey, {...got.roster, selected: r.selected})) return null;
    this.banked.set(String(pick), {seed: w.seed, amount: Math.max(score, same?.amount ?? 0),
      boxed: !!same?.boxed || boxes > 0});
    for (const fn of this.listeners) fn();
    return got.bank;
  }
}
