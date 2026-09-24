// The in-process transport, for tests: every transport made from one hub can reach the others by room code.
// Nothing moves until the test calls pump(); latency, jitter, loss and duplication on the fast channel come from a
// seeded stream, so a faulty network replays exactly.
import {makeStream, nextFloat, type RngState} from '../../core/core-api.ts';
import type {Channel, Link, Transport, TransportEvents} from '../net-types.ts';

export interface LoopbackFaults {
  latencyMs: number;   // one way
  jitterMs: number;    // extra delay, 0..jitter (fast channel only: the reliable channel stays in order)
  loss: number;        // share of fast messages lost
  dup: number;         // share of fast messages delivered twice
}

interface Delivery { at: number; order: number; run(): void }
const NO_ROOM = 'Room not found. Check the code and keep the host lobby open.';

class LoopEnd implements Link {
  readonly remote: string;
  closed = false;
  peer: LoopEnd | null = null;
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  private lastReliable = 0;
  private readonly hub: LoopbackHub;

  constructor(hub: LoopbackHub, remote: string) { this.hub = hub; this.remote = remote; }

  send(channel: Channel, text: string): boolean {
    if (this.closed || !this.peer) return false;
    const peer = this.peer, f = this.hub.faults;
    let at = this.hub.now + f.latencyMs;
    if (channel === 'fast') {
      if (this.hub.chance() < f.loss) return true;
      at += this.hub.chance() * f.jitterMs;
      if (this.hub.chance() < f.dup) this.hub.later(at + 1, () => peer.deliver(text));
    } else {
      at = Math.max(at, this.lastReliable);
      this.lastReliable = at;
    }
    this.hub.later(at, () => peer.deliver(text));
    return true;
  }

  deliver(text: string): void { if (!this.closed) this.onmessage?.(text); }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    const peer = this.peer;
    if (peer) this.hub.later(this.hub.now + this.hub.faults.latencyMs, () => peer.dropped());
  }

  dropped(): void {
    if (this.closed) return;
    this.closed = true;
    this.onclose?.();
  }
}

export class LoopbackHub {
  now = 0;
  faults: LoopbackFaults = {latencyMs: 0, jitterMs: 0, loss: 0, dup: 0};
  private readonly rooms = new Map<string, {on: TransportEvents; ends: LoopEnd[]}>();
  private queue: Delivery[] = [];
  private order = 0;
  private peers = 0;
  private readonly rng: RngState;

  constructor(seed = 1) { this.rng = makeStream(seed, 'loopback'); }

  chance(): number { return nextFloat(this.rng); }
  later(at: number, run: () => void): void { this.queue.push({at, order: this.order++, run}); }

  // Deliver everything due by `now` (and whatever those deliveries send with no delay).
  pump(now = this.now): void {
    this.now = Math.max(this.now, now);
    for (let guard = 0; guard < 100000; guard++) {
      let best = -1;
      for (let i = 0; i < this.queue.length; i++) {
        const d = this.queue[i] as Delivery, b = this.queue[best];
        if (d.at <= this.now && (!b || d.at < b.at || (d.at === b.at && d.order < b.order))) best = i;
      }
      if (best < 0) return;
      const [d] = this.queue.splice(best, 1);
      d?.run();
    }
  }

  transport(): Transport { return loopTransport(this); }

  // The room open under a code, and the host's ends of its links.
  room(code: string): {on: TransportEvents; ends: LoopEnd[]} | undefined { return this.rooms.get(code); }
  openRoom(code: string, on: TransportEvents): void { this.rooms.set(code, {on, ends: []}); }
  closeRoom(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    this.rooms.delete(code);
    for (const end of room.ends) end.close();
  }
  newPeer(): string { return `peer-${++this.peers}`; }
}

function loopTransport(hub: LoopbackHub): Transport {
  const mine: LoopEnd[] = [];
  let hosted = '';
  return {
    name: 'loopback',
    host(code, on) {
      hosted = code;
      hub.openRoom(code, on);
      hub.later(hub.now, () => on.status({kind: 'ready'}));
    },
    join(code, on) {
      hub.later(hub.now + hub.faults.latencyMs, () => {
        const room = hub.room(code);
        if (!room) { on.status({kind: 'expired', text: NO_ROOM}); return; }
        const host = new LoopEnd(hub, hub.newPeer()), guest = new LoopEnd(hub, `host-${code}`);
        host.peer = guest; guest.peer = host;
        mine.push(guest);
        room.ends.push(host);
        room.on.link(host);
        hub.later(hub.now + hub.faults.latencyMs, () => { if (!guest.closed) on.link(guest); });
      });
    },
    close() {
      if (hosted) hub.closeRoom(hosted);
      for (const end of mine) end.close();
    },
  };
}
