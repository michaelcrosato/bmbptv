// A 52in1 round's shared world over the hub's channel (HubTransport on a simulated hub), driving the real
// simulation: the hub's limits are kept (16 KB a message, under 20 a second from every copy), the host's one
// broadcast reaches every guest as a patch against the one before, guests' inputs travel in batches, a server with
// no player of its own runs the world, a guest that leaves leaves play, and a busy channel only thins the snapshots.
import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type InputFrame} from '../core/core-api.ts';
import {makeRoomRegistry, newRunWorld, routeConfig, step, type StepContext, type World} from '../sim/sim-api.ts';
import {HubSim, HubTransport, NetGuest, NetHost, type HubSeat} from './net-api.ts';

const MS = 1000 / 60;
const ctx: StepContext = {tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([])};
const walk = (i: number, pid: number): InputFrame => ({...NEUTRAL_INPUT, mx: ((i >> 5) + pid) % 3 === 0 ? 100 : -80,
  my: (i >> 6) % 2 ? 60 : -60, aim: (i * 13 + pid * 700) % 4096, fire: i % 4 < 2});

interface RoundOptions { players: number; server?: boolean; poor?: boolean; hostLimits?: HubSeat['limits'];
  late?: number[] }

class Round {
  readonly sim = new HubSim(5);
  readonly host: NetHost;
  readonly hostTransport: HubTransport;
  readonly guests = new Map<number, NetGuest>();
  readonly hostId: number;
  readonly own: number;
  readonly o: RoundOptions;
  world: World | null = null;
  steps = 0;

  constructor(o: RoundOptions) {
    this.o = o;
    if (o.poor) this.sim.faults = {latencyMs: 75, jitterMs: 50, loss: 0.05};
    this.hostId = o.server ? o.players : 0;
    this.own = o.server ? -1 : 0;
    this.hostTransport = new HubTransport(this.sim.channel(this.hostId), {me: this.hostId, host: this.hostId,
      limits: o.hostLimits}, this.sim.clock);
    this.host = new NetHost(this.hostTransport, 'build-1', {now: () => this.sim.now, world: () => this.world,
      mode: () => 'play', music: () => this.steps / 60, changed: () => undefined, notice: () => undefined});
    this.host.openRound(Array.from({length: o.players}, (_, i) => `Player ${i + 1}`), this.own);
    for (let id = 0; id < o.players; id++) if (id !== this.own && !o.late?.includes(id)) this.join(id);
  }

  join(id: number): NetGuest {
    const t = new HubTransport(this.sim.channel(id), {me: id, host: this.hostId}, this.sim.clock);
    const g = new NetGuest(t, 'build-1', {now: () => this.sim.now, ctx: () => ctx, changed: () => undefined,
      started: () => undefined, toLobby: () => undefined});
    g.join('52IN1', `Player ${id + 1}`, 'X'.repeat(24));
    this.guests.set(id, g);
    return g;
  }

  start(): void {
    this.wait(1500);
    expect(this.host.startRound(players => { this.world = newRunWorld(routeConfig(players, true), 9); })).toBe(true);
  }

  wait(ms: number): void { for (let t = 0; t < ms; t += MS) this.frame(false); }
  play(n: number): void { for (let i = 0; i < n; i++) this.frame(true); }

  private frame(stepping: boolean): void {
    const now = this.sim.now + MS;
    this.sim.pump(now);
    if (stepping && this.world) {
      const i = this.steps++, remote = this.host.inputs(this.world);
      const frames = this.world.players.map((_, pid) => (pid === this.own ? walk(i, pid) : remote.frames[pid] ??
        NEUTRAL_INPUT));
      this.host.afterStep(this.world, step(this.world, frames, remote.commands, ctx));
      for (const [id, g] of this.guests) if (g.running) g.step(walk(i, id));
    }
    if (Math.floor(now / 50) !== Math.floor((now - MS) / 50)) {
      this.host.tick(now);
      for (const g of this.guests.values()) g.tick(now);
    }
  }
}

// What each copy sent, as the hub counts it: the most in any second, and how many in all.
const traffic = (r: Round, id: number) =>
  ({peak: r.sim.peakRate(id), all: r.sim.sent.filter(s => s.from === id).length});

// Simulated-time network runs: a time limit sized for a busy machine (plan 0.4); no assertion depends on it.
const BUSY = {timeout: 30_000};

describe('a shared world over 52in1', BUSY, () => {
  it('reaches four players on a poor network within the hub\'s limits, every guest in step with the host', () => {
    const r = new Round({players: 4, poor: true});
    r.start();
    r.play(60 * 20);
    expect(r.sim.problems).toEqual([]);
    for (let id = 0; id < 4; id++) expect(traffic(r, id).peak).toBeLessThanOrEqual(19);
    for (const [id, g] of r.guests) {
      const s = g.feed.stats;
      expect(s.rejected, `guest ${id}`).toBe(0);
      expect(s.applied, `guest ${id}`).toBeGreaterThan(15 * 20 * 0.8);   // about 15 snapshots a second
      expect(g.feed.latest!.tick).toBeGreaterThan(r.world!.tick - 60);   // within a second of the host
      expect(r.world!.players[id]!.connected).toBe(true);
      expect(r.world!.players[id]!.stats.distance, `guest ${id} moved`).toBeGreaterThan(100);
    }
  }, 60_000);

  it('batches a guest\'s inputs: several frames a message, never more than 16 messages a second', () => {
    const r = new Round({players: 2});
    r.start();
    const before = traffic(r, 1).all;
    r.play(60 * 10);
    const sent = traffic(r, 1).all - before;
    expect(sent).toBeLessThanOrEqual(16 * 10 + 3);
    expect(sent).toBeGreaterThan(10 * 10);
    expect(600 / sent).toBeGreaterThan(3.5);     // 600 frames in 10 s
    const host = traffic(r, 0);
    expect(host.peak).toBeLessThanOrEqual(19);
  }, 60_000);

  it('cuts a whole World bigger than a hub message into parts, and patches every broadcast after it', () => {
    const r = new Round({players: 3, late: [2]});
    r.start();
    r.play(60 * 30);                              // the show fills up: enemies, bullets, pickups
    expect(JSON.stringify(r.world).length).toBeGreaterThan(16384);
    const late = r.join(2);                       // its seat needs the whole World
    r.play(120);
    const biggest = Math.max(...r.sim.sent.filter(s => s.from === 0).map(s => s.chars));
    expect(biggest).toBeLessThanOrEqual(16000);
    expect(r.sim.problems).toEqual([]);
    expect(late.feed.stats.rejected).toBe(0);
    expect(late.feed.stats.applied).toBeGreaterThan(20);
    expect(r.guests.get(1)!.feed.stats.rejected).toBe(0);
  }, 60_000);

  it('thins the snapshots out when the channel is busy, and every guest still follows', () => {
    const r = new Round({players: 2, hostLimits: {ratePerS: 5}});
    r.start();
    r.play(60 * 10);
    expect(r.sim.problems).toEqual([]);
    expect(r.hostTransport.stats.refused).toBeGreaterThan(0);
    expect(traffic(r, 0).peak).toBeLessThanOrEqual(4 + 3);
    const g = r.guests.get(1)!;
    expect(g.feed.stats.rejected).toBe(0);
    expect(g.feed.stats.applied).toBeGreaterThan(10);
    expect(g.feed.latest!.tick).toBeGreaterThan(r.world!.tick - 120);
  }, 60_000);

  it('runs on a server with no player of its own: every player is a guest', () => {
    const r = new Round({players: 2, server: true, poor: true});
    r.start();
    r.play(60 * 6);
    expect(r.world!.players).toHaveLength(2);
    expect(r.sim.problems).toEqual([]);
    for (const [id, g] of r.guests) {
      expect(g.pid).toBe(id);
      expect(g.feed.stats.applied).toBeGreaterThan(50);
      expect(r.world!.players[id]!.stats.distance).toBeGreaterThan(50);
    }
    expect(traffic(r, 2).all).toBeGreaterThan(50);
  }, 60_000);

  it('a guest who leaves leaves play; one who arrives late joins it', () => {
    const r = new Round({players: 3, late: [2]});
    r.start();
    r.play(60);
    expect(r.world!.players[2]!.connected).toBe(false);
    const late = r.join(2);
    r.play(120);
    expect(r.world!.players[2]!.connected).toBe(true);
    expect(late.feed.stats.applied).toBeGreaterThan(5);
    r.sim.leave(1);
    r.play(30);
    expect(r.world!.players[1]!.connected).toBe(false);
    expect(late.feed.stats.rejected).toBe(0);
  }, 60_000);
});
