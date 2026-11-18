// The host's list of seats: who sits where, their contestant and readiness, their link and their input queue.
import {allowedPerks, checkBuild, checkCards, runPlayer, soloValue, PERKS, type CardId,
  type ContestantBuild, type PerkId, type RunPlayer} from '../../sim/sim-api.ts';
import {NET} from '../protocol/net-limits.ts';
import type {Msg} from '../protocol/net-messages.ts';
import type {Wire} from '../protocol/wire.ts';
import type {SeatView} from '../net-types.ts';
import {safeName} from '../session/session-ids.ts';
import {HostInputs} from './host-inputs.ts';

export class Seat {
  pid: number;
  name: string;
  token: string;
  perks: PerkId[] = [];
  build: ContestantBuild | null = null;     // null: the starting contestant's
  cards: CardId[] = [];
  ready = false;
  connected = true;
  forfeited = false;               // left with Leave: the seat is not kept for a rejoin
  ping = -1;
  wire: Wire | null = null;
  batched = false;                 // frames arrive in batches (over 52in1): the host waits for more before catching up
  inputs = new HostInputs();
  cmdSeq = 0;                      // the last command number taken from this guest
  ack = -1;                        // the newest snapshot the guest confirmed
  full: {seq: number; at: number} | null = null; // the last whole snapshot sent, until confirmed
  nextEvent = 1;

  constructor(pid: number, name: string, token: string) {
    this.pid = pid; this.name = name; this.token = token;
  }

  // The player's contestant, made safe: the build checked, only perks that fit it, cards within its card slots.
  setContestant(c: {name: unknown; perks: readonly string[]; build: unknown; cards: readonly string[]}): void {
    const build = checkBuild(c.build);
    this.name = safeName(c.name);
    this.build = build;
    this.perks = allowedPerks(build, c.perks.filter((p): p is PerkId => Object.hasOwn(PERKS, p)));
    this.cards = checkCards(c.cards, soloValue(build, 'cardSlots'));
  }

  player(): RunPlayer { return runPlayer(this.name, [...this.perks], this.build); }

  // A new run, or rejoining one: a fresh input queue and a whole snapshot next.
  restart(): void {
    this.inputs = new HostInputs(this.batched ? NET.hubCatchUpAfter : NET.catchUpAfter);
    this.ack = -1;
    this.full = null;
    this.cmdSeq = 0;
  }
}

export const newSeat = (pid: number, name: string, token: string): Seat => new Seat(pid, name, token);

// The team's Challenge Cards: every player's, each once.
export const teamCards = (seats: readonly Seat[]): CardId[] => checkCards(seats.flatMap(s => s.cards), NET.maxPlayers);

export function seatViews(seats: readonly (Seat | undefined)[], me: number): SeatView[] {
  return seats.filter((s): s is Seat => !!s && s.connected).sort((a, b) => a.pid - b.pid).map(s => ({
    pid: s.pid, name: s.name, ready: s.ready, perks: [...s.perks], cards: [...s.cards], connected: true, ping: s.ping,
    host: s.pid === 0, you: s.pid === me}));
}

export function lobbyMessage(seats: readonly (Seat | undefined)[], running: boolean): Msg<'lobby'> {
  return {t: 'lobby', running, players: seatViews(seats, -1).map(s => ({pid: s.pid, name: s.name, ready: s.ready,
    perks: s.perks, cards: s.cards, connected: true, ping: s.ping}))};
}
