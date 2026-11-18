// 52in1's session channel as a co-op transport (decision 0019). In a round every copy of the game reaches the others
// only through the hub: AIHub.send(data, {to, reliable}) and its 'message' and 'leave' events. The host's copy has a
// link to each guest (opened by that guest's first message) and one to every guest at once (the fanout); a guest's
// copy has one link, to the host. All a copy sends waits in one outbox and leaves packed into hub messages
// (hub-stream.ts): at most NET.hubRate a second with a burst of NET.hubBurst, each under NET.hubBytes, reliable and in
// order. The host's snapshots go through the fanout and leave at once; its other messages wait up to NET.hubHoldMs to
// ride along with the next one, and a snapshot is refused while a message's worth still waits. A guest's newest input
// replaces the one waiting (it carries every frame the host has not applied yet).
import type {Channel, Link, Transport, TransportEvents} from '../net-types.ts';
import {NET} from '../protocol/net-limits.ts';
import {HubInbox, HubOutbox} from './hub-stream.ts';

// What the transport needs of 52in1's session client (window.AIHub); the app adapts the client to it.
export interface HubChannel {
  send(data: unknown, o: {to?: number; reliable?: boolean}): boolean;
  onMessage(fn: (data: unknown, from: number) => void): () => void;
  onLeave(fn: (id: number) => void): () => void;
}

// Time and timers: the page's, or a simulated network's (tests and the net lab).
export interface HubClock { now(): number; later(ms: number, run: () => void): () => void }

// This copy's place in the round: its player id, the host's, and the hub's limits from its welcome.
export interface HubSeat {
  me: number; host: number;
  limits?: {maxBytes?: unknown; ratePerS?: unknown; burst?: unknown};
}

export interface HubTraffic { messages: number; refused: number; dropped: number }

const pageClock: HubClock = {
  now: () => performance.now(),
  later: (ms, run) => { const h = setTimeout(run, ms); return () => clearTimeout(h); },
};

// A link over the hub: `to` is the guest it reaches (-1: every guest, or the host from a guest).
class HubLink implements Link {
  readonly remote: string;
  readonly to: number;
  closed = false;
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  private readonly hub: HubTransport;
  private readonly urgent: boolean;

  constructor(hub: HubTransport, to: number, remote: string, urgent: boolean) {
    this.hub = hub; this.to = to; this.remote = remote; this.urgent = urgent;
  }

  send(channel: Channel, text: string): boolean {
    return !this.closed && this.hub.queue(this.to, channel, text, this.urgent);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.hub.forget(this);
  }

  deliver(text: string): void { if (!this.closed) this.onmessage?.(text); }

  dropped(): void {
    if (this.closed) return;
    this.closed = true;
    this.onclose?.();
  }
}

// The hub's limits from its welcome, kept under, else ours.
function limit(given: unknown, ours: number, scale: number): number {
  const n = Number(given);
  return Number.isFinite(n) && n > 0 ? Math.max(1, Math.min(ours, Math.floor(n * scale))) : ours;
}

export class HubTransport implements Transport {
  readonly name = 'hub';
  readonly stats: HubTraffic = {messages: 0, refused: 0, dropped: 0};
  private readonly channel: HubChannel;
  private readonly me: number;
  private readonly hostId: number;
  private readonly clock: HubClock;
  private readonly maxBytes: number;
  private readonly rate: number;
  private readonly outbox = new HubOutbox();
  private tokens: number = NET.hubBurst;
  private filled: number;
  private timer: (() => void) | null = null;
  private timerAt = Infinity;
  private readonly inboxes = new Map<number, HubInbox>();
  private readonly links = new Map<number, HubLink>();     // host: each guest's link, by player id
  private readonly gone = new Set<number>();               // host: guests who left, or whose link it closed
  private toHost: HubLink | null = null;                   // guest: the link to the host
  private fan: HubLink | null = null;                      // host: the link to every guest
  private on: TransportEvents | null = null;
  private off: (() => void)[] = [];
  private hostGone = false;
  private closed = false;

  constructor(channel: HubChannel, seat: HubSeat, clock: HubClock = pageClock) {
    this.channel = channel;
    this.me = seat.me;
    this.hostId = seat.host;
    this.clock = clock;
    this.maxBytes = limit(seat.limits?.maxBytes, NET.hubBytes, 0.97);
    this.rate = limit(seat.limits?.ratePerS, NET.hubRate, 0.8);
    this.filled = clock.now();
  }

  get isHost(): boolean { return this.me === this.hostId; }

  host(_code: string, on: TransportEvents): void {
    if (!this.isHost || this.closed) return;
    this.on = on;
    this.listen();
    this.fan = new HubLink(this, -1, 'everyone', true);
    this.clock.later(0, () => { if (!this.closed) on.status({kind: 'ready'}); });
  }

  join(_code: string, on: TransportEvents): void {
    if (this.isHost || this.closed || this.hostGone) return;   // the host left: the round is over
    this.on = on;
    this.listen();
    const link = new HubLink(this, -1, String(this.hostId), true);
    this.toHost = link;
    this.clock.later(0, () => { if (!link.closed && !this.closed) on.link(link); });
  }

  fanout(): Link | null { return this.fan; }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const off of this.off.splice(0)) off();
    this.timer?.();
    this.timer = null;
    this.outbox.clear();
    for (const l of [...this.links.values(), this.toHost, this.fan]) if (l) l.closed = true;
  }

  // A link's message into the outbox. False: the host's snapshot is refused while a message's worth waits.
  queue(to: number, channel: Channel, text: string, urgent: boolean): boolean {
    if (this.closed) return false;
    if (this.isHost && channel === 'fast' && this.outbox.waiting > this.maxBytes) {
      this.stats.refused++;
      return false;
    }
    if (!this.isHost && channel === 'fast') this.outbox.pushFast(to, text); else this.outbox.push(to, text);
    this.request(urgent ? 0 : NET.hubHoldMs);
    return true;
  }

  // A link this side closed: nothing more goes to or comes from that guest.
  forget(link: HubLink): void {
    if (link === this.toHost) this.toHost = null;
    else if (link !== this.fan && this.links.get(link.to) === link) {
      this.links.delete(link.to);
      this.gone.add(link.to);
    }
  }

  private listen(): void {
    if (this.off.length) return;
    this.off.push(this.channel.onMessage((data, from) => this.receive(data, from)),
      this.channel.onLeave(id => this.left(id)));
  }

  // Flush no later than `ms` from now.
  private request(ms: number): void {
    const at = this.clock.now() + ms;
    if (this.timer && this.timerAt <= at) return;
    this.timer?.();
    this.timerAt = at;
    this.timer = this.clock.later(ms, () => this.flush());
  }

  // Hub messages while tokens last; then the flush waits for the next token.
  private flush(): void {
    this.timer = null;
    this.timerAt = Infinity;
    while (!this.closed && !this.outbox.empty) {
      const wait = this.token();
      if (wait > 0) { this.request(wait); return; }
      const out = this.outbox.take(this.maxBytes);
      if (!out) return;
      const sent = this.channel.send(out, this.isHost ? {reliable: true} : {to: this.hostId, reliable: true});
      if (sent) this.stats.messages++; else this.stats.dropped++;
    }
  }

  // 0 when a token was taken; else the milliseconds until one is due.
  private token(): number {
    const now = this.clock.now();
    this.tokens = Math.min(NET.hubBurst, this.tokens + (now - this.filled) * this.rate / 1000);
    this.filled = now;
    if (this.tokens >= 1) { this.tokens -= 1; return 0; }
    return Math.max(1, Math.ceil((1 - this.tokens) * 1000 / this.rate));
  }

  private receive(data: unknown, from: number): void {
    if (this.closed || !Number.isInteger(from) || from === this.me || from < 0) return;
    if (!this.isHost && from !== this.hostId) return;          // guests hear only the host
    if (this.isHost && this.gone.has(from)) return;
    let inbox = this.inboxes.get(from);
    if (!inbox) { inbox = new HubInbox(); this.inboxes.set(from, inbox); }
    for (const text of inbox.accept(data, this.me)) (this.isHost ? this.guestLink(from) : this.toHost)?.deliver(text);
  }

  // A guest's link, opened by its first message.
  private guestLink(id: number): HubLink | null {
    if (this.gone.has(id) || id >= NET.maxPlayers) return null;
    let link = this.links.get(id);
    if (!link) {
      link = new HubLink(this, id, String(id), false);
      this.links.set(id, link);
      this.on?.link(link);
    }
    return link;
  }

  // The hub says a player left (final for the round).
  private left(id: number): void {
    if (this.closed) return;
    if (this.isHost) {
      this.gone.add(id);
      const link = this.links.get(id);
      this.links.delete(id);
      link?.dropped();
    } else if (id === this.hostId) {
      this.hostGone = true;
      const link = this.toHost;
      this.toHost = null;
      link?.dropped();
    }
  }
}
