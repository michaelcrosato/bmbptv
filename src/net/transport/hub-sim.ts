// 52in1's session channel in-process, for tests and the net lab: copies of the game exchange hub messages under the
// hub's own rules, as its client and harness apply them (tools/hub/session.js, bridge.js): a message over 16 KB of
// JSON or beyond 20 a second (bursts to 40) is dropped and written down as a problem; reliable messages arrive in
// order, unreliable ones may be lost or overtaken. Time and timers are its own (pump runs everything due in time
// order, the clock reading each one's moment), and latency, jitter and loss come from a seeded stream, so a run
// replays exactly.
import {makeStream, nextFloat, type RngState} from '../../core/core-api.ts';
import type {HubChannel, HubClock} from './hub-transport.ts';

export const HUB_RULES = {maxBytes: 16384, ratePerS: 20, burst: 40} as const;

export interface HubSent { from: number; at: number; chars: number; reliable: boolean; to: number | null }
interface Copy { id: number; tokens: number; filled: number; gone: boolean;
  messages: Set<(data: unknown, from: number) => void>; leaves: Set<(id: number) => void> }

interface Due { at: number; order: number; run(): void }

export class HubSim {
  faults = {latencyMs: 0, jitterMs: 0, loss: 0};
  readonly sent: HubSent[] = [];          // every hub message any copy sent
  readonly problems: string[] = [];       // limits broken (the hub would have dropped these)
  readonly clock: HubClock;
  private readonly copies = new Map<number, Copy>();
  private readonly lastAt = new Map<string, number>();   // reliable order, per sender and receiver
  private readonly rng: RngState;
  private queue: Due[] = [];
  private order = 0;
  private time = 0;

  constructor(seed = 1) {
    this.rng = makeStream(seed, 'hub-sim');
    this.clock = {now: () => this.time, later: (ms, run) => {
      let live = true;
      this.later(this.time + Math.max(0, ms), () => { if (live) run(); });
      return () => { live = false; };
    }};
  }

  get now(): number { return this.time; }

  // Everything due by `to`, in order of time; each runs at its own moment.
  pump(to: number): void {
    for (let guard = 0; guard < 1000000; guard++) {
      let best = -1;
      for (let i = 0; i < this.queue.length; i++) {
        const d = this.queue[i] as Due, b = this.queue[best];
        if (d.at <= to && (!b || d.at < b.at || (d.at === b.at && d.order < b.order))) best = i;
      }
      if (best < 0) break;
      const [d] = this.queue.splice(best, 1) as [Due];
      this.time = Math.max(this.time, d.at);
      d.run();
    }
    this.time = Math.max(this.time, to);
  }

  // Copy `id`'s view of the channel.
  channel(id: number): HubChannel {
    const c: Copy = {id, tokens: HUB_RULES.burst, filled: this.now, gone: false, messages: new Set(),
      leaves: new Set()};
    this.copies.set(id, c);
    return {
      send: (data, o) => this.send(c, data, o.to ?? null, o.reliable !== false),
      onMessage: fn => { c.messages.add(fn); return () => c.messages.delete(fn); },
      onLeave: fn => { c.leaves.add(fn); return () => c.leaves.delete(fn); },
    };
  }

  // A player leaves the round: the others hear it, and nothing more goes to or from them.
  leave(id: number): void {
    const c = this.copies.get(id);
    if (!c || c.gone) return;
    c.gone = true;
    for (const other of this.copies.values()) if (!other.gone) for (const fn of other.leaves) fn(id);
  }

  // The most messages copy `id` sent in any one second.
  peakRate(id: number): number {
    const at = this.sent.filter(s => s.from === id).map(s => s.at);
    let peak = 0;
    for (let i = 0, j = 0; i < at.length; i++) {
      while ((at[i] as number) - (at[j] as number) >= 1000) j++;
      peak = Math.max(peak, i - j + 1);
    }
    return peak;
  }

  private send(c: Copy, data: unknown, to: number | null, reliable: boolean): boolean {
    if (c.gone) return false;
    const text = JSON.stringify(data);
    if (text === undefined) return false;
    if (text.length > HUB_RULES.maxBytes) {
      this.problems.push(`${c.id}: ${text.length} bytes is over the limit`);
      return false;
    }
    const now = this.now;
    c.tokens = Math.min(HUB_RULES.burst, c.tokens + (now - c.filled) * HUB_RULES.ratePerS / 1000);
    c.filled = now;
    if (c.tokens < 1) { this.problems.push(`${c.id}: over ${HUB_RULES.ratePerS} messages a second`); return false; }
    c.tokens -= 1;
    this.sent.push({from: c.id, at: now, chars: text.length, reliable, to});
    for (const target of this.copies.values()) {
      if (target === c || target.gone || (to !== null && target.id !== to)) continue;
      this.deliver(c, target, text, reliable);
    }
    return true;
  }

  private later(at: number, run: () => void): void { this.queue.push({at, order: this.order++, run}); }

  private deliver(from: Copy, to: Copy, text: string, reliable: boolean): void {
    const f = this.faults, chance = () => nextFloat(this.rng);
    if (!reliable && chance() < f.loss) return;
    let at = this.now + Math.max(0, f.latencyMs + (chance() * 2 - 1) * f.jitterMs);
    if (reliable) {
      const pair = `${from.id}>${to.id}`;
      at = Math.max(at, this.lastAt.get(pair) ?? 0);
      this.lastAt.set(pair, at);
    }
    this.later(at, () => {
      if (from.gone || to.gone) return;
      for (const fn of to.messages) fn(JSON.parse(text), from.id);
    });
  }
}
