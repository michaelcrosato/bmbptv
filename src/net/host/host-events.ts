// The run's events on the host, numbered in order, waiting until every guest has been sent them. Guests receive
// them on the reliable channel with the step they happened in, so they play them in time with what they draw.
import {checkCommand, type Command, type SimEvent} from '../../sim/sim-api.ts';
import {NET} from '../protocol/net-limits.ts';
import type {Wire} from '../protocol/wire.ts';

interface Logged { id: number; tick: number; e: SimEvent }

// What a guest may ask for, always for its own seat (the rest is the host's: continue, Dev Mode, tuning, joins).
const GUEST_COMMANDS: readonly Command['c'][] = ['claimLife', 'gift', 'choice'];
export function guestCommand(raw: unknown, pid: number): Command | null {
  const c = checkCommand(raw);
  if (!c || !GUEST_COMMANDS.includes(c.c)) return null;
  return {...c, pid} as Command;
}

export class HostEvents {
  next = 1;
  private log: Logged[] = [];

  add(tick: number, events: readonly SimEvent[]): void {
    for (const e of events) this.log.push({id: this.next++, tick, e});
    if (this.log.length > NET.eventBacklog) this.shed();
  }

  // Sends every event from `from` on; returns the next id to send.
  sendTo(wire: Wire, run: number, from: number): number {
    let i = this.log.findIndex(x => x.id >= from);
    if (i < 0) return this.next;
    while (i < this.log.length) {
      const batch = this.log.slice(i, i + NET.eventsPerMessage);
      wire.send({t: 'events', run, from: (batch[0] as Logged).id, list: batch.map(x => [x.tick, x.e])});
      i += batch.length;
    }
    return this.next;
  }

  // Forget what every guest has been sent.
  trim(nexts: readonly number[]): void {
    const low = nexts.length ? Math.min(...nexts) : this.next;
    const cut = this.log.findIndex(x => x.id >= low);
    this.log = cut < 0 ? [] : this.log.slice(cut);
  }

  clear(): void { this.log = []; }

  // Too many waiting (a slow guest): drop the oldest effects first, then the oldest of anything.
  private shed(): void {
    const excess = this.log.length - NET.eventBacklog;
    let dropped = 0;
    this.log = this.log.filter(x => !(dropped < excess && x.e.k === 'fx' && ++dropped));
    if (this.log.length > NET.eventBacklog) this.log = this.log.slice(this.log.length - NET.eventBacklog);
  }
}
