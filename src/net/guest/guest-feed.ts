// A guest's copy of the run: the snapshots it holds (each checked: patch, shape and fingerprint), the prediction of
// its own player and gun, the timeline it draws everyone else on, and the events waiting for their moment. Its own
// shots are drawn from the prediction (now), until they meet an enemy as drawn here (the host decides the hit; its
// sparks follow on the timeline), and its own gun sounds and flashes come from there too, so the host's copies of
// those events are skipped.
import {hashValue, type InputFrame} from '../../core/core-api.ts';
import {makeSim, shotStops, type Bullet, type SimEvent, type StepContext, type World} from '../../sim/sim-api.ts';
import {applyPatch} from '../protocol/delta.ts';
import {checkEvent} from '../protocol/event-check.ts';
import {NET} from '../protocol/net-limits.ts';
import type {Msg} from '../protocol/net-messages.ts';
import {checkWorld} from '../protocol/world-check.ts';
import {GuestPrediction, ownFire} from './prediction.ts';
import {GuestTimeline} from './timeline.ts';

interface Queued { tick: number; e: SimEvent }
export interface FeedStats { applied: number; rejected: number; missingBase: number; events: number; badEvents: number }

const EVENT_QUEUE = 4096;

export class GuestFeed {
  latest: World | null = null;
  mode: Msg<'snap'>['mode'] = 'play';
  arrivedAt = 0;
  readonly stats: FeedStats = {applied: 0, rejected: 0, missingBase: 0, events: 0, badEvents: 0};
  private seq = 0;
  private needFull = true;
  private ring = new Map<number, World>();
  private queue: Queued[] = [];
  private lastEvent = 0;
  private music: {t: number; at: number} | null = null;
  private view: World | null = null;
  private stopped = new Set<number>();   // own shots (drawn ids) that met an enemy as drawn here
  readonly prediction = new GuestPrediction();
  readonly timeline = new GuestTimeline();
  private readonly ctx: () => StepContext;

  constructor(ctx: () => StepContext) { this.ctx = ctx; }

  reset(): void {
    this.latest = this.view = this.music = null;
    this.seq = this.lastEvent = 0;
    this.needFull = true;
    this.ring.clear();
    this.stopped.clear();
    this.queue = [];
    this.mode = 'play';
    this.prediction.reset();
    this.timeline.reset();
  }

  // The snapshot to confirm in the next input message: the newest held, or -1 to ask for a whole World.
  get ack(): number { return this.needFull ? -1 : this.seq; }
  outbox(): ReturnType<GuestPrediction['outbox']> { return this.prediction.outbox(); }

  apply(m: Msg<'snap'>, pid: number, now: number): boolean {
    if (m.seq <= this.seq) return false;
    const world = this.rebuild(m);
    if (world === undefined) return false;
    const checked = checkWorld(world);
    // Themed rooms are solo-only, and their state has no network check: a show can never be in one online.
    const solo = checked.ok && !!this.ctx().rooms.get(checked.world.circuit.current)?.flags.solo;
    if (!checked.ok || solo || hashValue(world) !== m.hash) {
      this.stats.rejected++;
      this.needFull = true;
      return false;
    }
    this.seq = m.seq;
    this.needFull = false;
    this.ring.set(m.seq, checked.world);
    // Everything older than the window goes, not just the one 40 back: that one may never have arrived (the fast
    // channel loses some), and the World behind it would then stay held for the rest of the show.
    for (const seq of this.ring.keys()) if (seq <= m.seq - NET.history) this.ring.delete(seq);
    this.latest = checked.world;
    this.mode = m.mode;
    this.arrivedAt = now;
    this.music = {t: m.music, at: now};
    this.stats.applied++;
    const mine = m.acks.find(a => a[0] === pid);
    this.prediction.reconcile(checked.world, pid, mine?.[1] ?? 0, mine?.[2] ?? -1, this.ctx());
    this.timeline.add(m.tick, checked.world, now);
    return true;
  }

  events(from: number, list: readonly (readonly unknown[])[]): void {
    list.forEach(([tick, raw], i) => {
      const id = from + i;
      if (id <= this.lastEvent) return;
      this.lastEvent = id;
      const e = checkEvent(raw);
      if (!e || typeof tick !== 'number') { this.stats.badEvents++; return; }
      this.stats.events++;
      this.queue.push({tick, e});
    });
    if (this.queue.length > EVENT_QUEUE) this.queue.splice(0, this.queue.length - EVENT_QUEUE);
  }

  step(pid: number, frame: InputFrame): {world: World | null; events: SimEvent[]} {
    const auth = this.latest;
    if (!auth) return {world: this.view, events: []};
    // Frames count only while the host plays: it takes none while paused, and a backlog would lag this player later.
    const own = this.mode === 'play' ? this.prediction.step(frame, this.ctx()) ?? [] : [];
    this.timeline.advance();
    const view = this.timeline.view(pid, this.prediction.shown(1 / 60)) ?? auth;
    this.view = {...view, bullets: [...view.bullets.filter(b => b.owner !== pid), ...this.ownShots(view)]};
    return {world: this.view, events: [...own, ...this.release(pid)]};
  }

  // This player's shots from the prediction, less the ones whose path met an enemy as drawn here: they stay gone,
  // whatever the host later says of them.
  private ownShots(view: World): Bullet[] {
    const s = makeSim(view, this.ctx().tuning, this.ctx().rooms), shots = this.prediction.shots;
    const live = new Set(shots.map(b => b.id));
    for (const id of this.stopped) if (!live.has(id)) this.stopped.delete(id);
    return shots.filter(b => {
      if (!this.stopped.has(b.id) && shotStops(s, b)) this.stopped.add(b.id);
      return !this.stopped.has(b.id);
    });
  }

  // Where the host's music is now, while the host plays.
  hostMusic(now: number): number | null {
    if (!this.music || this.mode !== 'play') return null;
    return this.music.t + (now - this.music.at) / 1000;
  }

  private rebuild(m: Msg<'snap'>): unknown {
    if (m.base < 0) return m.w;
    const base = this.ring.get(m.base);
    if (!base) { this.stats.missingBase++; return undefined; }
    if (m.d === undefined) return base;
    try { return applyPatch(base, m.d); } catch { this.stats.rejected++; this.needFull = true; return undefined; }
  }

  // Events whose step the timeline has reached (all of them when the host has moved on to another room), but this
  // player's own gun sounds and flashes, which the prediction played.
  private release(pid: number): SimEvent[] {
    const upTo = this.timeline.play;
    let n = 0;
    while (n < this.queue.length && (this.queue[n] as Queued).tick <= upTo) n++;
    return n ? this.queue.splice(0, n).map(q => q.e).filter(e => !ownFire(e, pid)) : [];
  }
}
