// The host's list of seats: who sits where, their perk and readiness, their link and their input queue.
import type {PerkId} from '../../sim/sim-api.ts';
import type {Msg} from '../protocol/net-messages.ts';
import type {Wire} from '../protocol/wire.ts';
import type {SeatView} from '../net-types.ts';
import {HostInputs} from './host-inputs.ts';

export class Seat {
  pid: number;
  name: string;
  token: string;
  perk: PerkId;
  ready = false;
  connected = true;
  forfeited = false;               // left with Leave: the seat is not kept for a rejoin
  ping = -1;
  wire: Wire | null = null;
  inputs = new HostInputs();
  cmdSeq = 0;                      // the last command number taken from this guest
  ack = -1;                        // the newest snapshot the guest confirmed
  full: {seq: number; at: number} | null = null; // the last whole snapshot sent, until confirmed
  nextEvent = 1;

  constructor(pid: number, name: string, token: string, perk: PerkId) {
    this.pid = pid; this.name = name; this.token = token; this.perk = perk;
  }

  // A new run, or rejoining one: a fresh input queue and a whole snapshot next.
  restart(): void {
    this.inputs = new HostInputs();
    this.ack = -1;
    this.full = null;
    this.cmdSeq = 0;
  }
}

export const newSeat = (pid: number, name: string, token: string, perk: PerkId): Seat =>
  new Seat(pid, name, token, perk);

export function seatViews(seats: readonly (Seat | undefined)[], me: number): SeatView[] {
  return seats.filter((s): s is Seat => !!s && s.connected).sort((a, b) => a.pid - b.pid).map(s => ({
    pid: s.pid, name: s.name, ready: s.ready, perk: s.perk, connected: true, ping: s.ping, host: s.pid === 0,
    you: s.pid === me}));
}

export function lobbyMessage(seats: readonly (Seat | undefined)[], running: boolean): Msg<'lobby'> {
  return {t: 'lobby', running, players: seatViews(seats, -1).map(s => ({pid: s.pid, name: s.name, ready: s.ready,
    perk: s.perk, connected: true, ping: s.ping}))};
}
