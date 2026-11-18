// The PLAY TOGETHER seats (plan 6.1): up to four players, each on a device of their own (a controller by its index,
// or the keyboard and mouse as one), seated P1..P4 in the order they joined with no gaps (a player who leaves lets the
// ones after move up, so a seat's colour is the colour that player has in the show). Each plays a saved contestant no
// other seat has, or a standard new contestant, which any number may play. Pure: the screen keeps one and draws it.
import type {ContestantRoster} from '../../../persistence/persistence-api.ts';
import type {TogetherSeat} from '../../ui-api.ts';

export const SEATS = {max: 4, min: 2} as const;
type Device = TogetherSeat['device'];

// What a seat can play as, in order: the saved contestants' slots, then the standard contestant (null).
export function seatChoices(r: ContestantRoster): (number | null)[] {
  return [...r.slots.flatMap((s, i) => (s ? [i] : [])), null];
}

export class TogetherSeats {
  private list: TogetherSeat[];

  constructor(seats: readonly TogetherSeat[] = []) {
    this.list = seats.slice(0, SEATS.max).map(s => ({...s}));
  }

  seats(): readonly TogetherSeat[] { return this.list; }
  seatOf(device: Device): number { return this.list.findIndex(s => s.device === device); }
  ready(): boolean { return this.list.length >= SEATS.min && this.list.length <= SEATS.max; }

  private takenBy(slot: number, except: number): boolean {
    return this.list.some((s, i) => i !== except && s.slot === slot);
  }

  // A device sits down in the next seat, playing the first contestant nobody plays: the one selected in this tab
  // first, then the slots in order, else a standard contestant. Returns the seat, or -1 (already seated, or full).
  join(device: Device, r: ContestantRoster): number {
    if (this.seatOf(device) >= 0 || this.list.length >= SEATS.max) return -1;
    const order = [typeof r.selected === 'number' ? r.selected : null, ...seatChoices(r)];
    const slot = order.find(c => c !== null && !!r.slots[c] && !this.takenBy(c, -1)) ?? null;
    this.list.push({device, slot});
    return this.list.length - 1;
  }

  // The device's player stands up; the seats after it move up. False when it had no seat.
  leave(device: Device): boolean {
    const i = this.seatOf(device);
    if (i < 0) return false;
    this.list.splice(i, 1);
    return true;
  }

  // The next (dir 1) or previous (-1) contestant for a seat, skipping those another seat plays.
  cycle(seat: number, dir: 1 | -1, r: ContestantRoster): void {
    const s = this.list[seat];
    if (!s) return;
    const choices = seatChoices(r).filter(c => c === null || !this.takenBy(c, seat));
    const at = Math.max(0, choices.indexOf(s.slot));
    s.slot = choices[(at + dir + choices.length) % choices.length] ?? null;
  }

  // Controllers that are no longer connected leave their seats; a contestant deleted meanwhile (in another tab)
  // becomes a standard one. True when anything changed.
  check(connected: readonly number[], r: ContestantRoster): boolean {
    const before = JSON.stringify(this.list);
    this.list = this.list.filter(s => s.device === 'keys' || connected.includes(s.device));
    for (const s of this.list) if (s.slot !== null && !r.slots[s.slot]) s.slot = null;
    return JSON.stringify(this.list) !== before;
  }
}
