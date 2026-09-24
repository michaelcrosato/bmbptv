// One run's progress for the contestant on this browser. It is read from the World (each player's run counters, the
// team's score, continues and win, the circuit's room records) and from the step's events (stat and run events).
// Both only grow during a run, so each key takes the larger of the two: a counter kept in both is never doubled,
// and one kept in only one of them still counts.
//
// Stat events records reads (pid = the credited player): a record counter name adds n (kills, shots, deaths,
// pickups, wipes, vehicles, gifts, prizeValue, distance, aliveMs); a best name keeps the larger value (bestChain,
// longestLifeMs); `prize:<type>` adds n of that prize. Run events: roomCleared marks the room cleared for everyone;
// roomEntered on a secret room marks it found for everyone; ended closes the show.
import type {Player, SimEvent, World} from '../../sim/sim-api.ts';
import {isMaxKey, isPrizeKey, isRoomKey, isSecretKey, isSumKey, progressClean, progressEmpty} from './progress.ts';
import {RECORD_LIMITS, RECORD_PRIZES} from '../records.data.ts';
import type {Progress} from '../records-types.ts';

// Time alive counts whole steps of 1/60 s, so every screen agrees on it.
const stepsMs = (seconds: number) => Math.floor(Math.round(seconds * 60) * 1000 / 60);
const whole = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, n) : 0);

export interface RunLife { start: number; deaths: number; longest: number } // seconds of alive time

export class RunTracker {
  readonly id: string;
  readonly localPid: number;
  readonly seed: number;        // the run's seed: a different seed is a different run
  coop: boolean;
  seats = 0;
  ended = false;
  roomCleared = false;          // a room was cleared since the last checkpoint
  private endEvent = false;     // an 'ended' event with no continue since
  private worldEnded = false;
  private readonly acc: Progress;
  private chain = 0;
  readonly life: RunLife;

  // resume: the saved baseline of this run (a co-op guest reloading, or rejoining), so nothing counts twice.
  constructor(id: string, localPid: number, world: World, resume?: {last: Progress; lifeStart: number;
    lifeDeaths: number}) {
    this.id = id;
    this.localPid = localPid;
    this.seed = world.seed;
    this.coop = world.config.online || world.config.players.length >= 2;
    this.acc = resume ? progressClean(resume.last) : progressEmpty();
    this.life = {start: resume?.lifeStart ?? 0, deaths: resume?.lifeDeaths ?? 0,
      longest: (resume?.last.stats.longestLifeMs ?? 0) / 1000};
    this.watch(world);
  }

  player(world: World): Player | undefined { return world.players.find(p => p.pid === this.localPid); }

  observe(events: readonly SimEvent[], world: World): void {
    for (const e of events) this.event(e);
    this.watch(world);
  }

  private event(e: SimEvent): void {
    if (e.k === 'stat' && e.pid === this.localPid) {
      const n = whole(e.n), s = this.acc.stats;
      if (isSumKey(e.stat)) s[e.stat] = Math.min(RECORD_LIMITS.number, s[e.stat] + n);
      else if (isMaxKey(e.stat)) s[e.stat] = Math.max(s[e.stat], n);
      else if (e.stat.startsWith('prize:') && isPrizeKey(e.stat.slice(6))) {
        const key = e.stat.slice(6);
        this.acc.prizes[key] = (this.acc.prizes[key] ?? 0) + n;
      }
    } else if (e.k === 'run') {
      if (e.what === 'roomCleared') this.roomCleared = true;
      if (e.what === 'roomCleared' && isRoomKey(e.room)) this.acc.rooms[e.room] = 1;
      if (e.what === 'roomEntered' && isSecretKey(e.room)) this.acc.secrets[e.room] = 1;
      if (e.what === 'ended') this.endEvent = true;
      if (e.what === 'continued') this.endEvent = false;
    }
  }

  // Longest life: alive time between deaths, measured on the player's own alive-time counter.
  private watch(world: World): void {
    this.chain = Math.max(this.chain, whole(world.team.chain));
    this.seats = Math.max(this.seats, Math.min(4, world.players.filter(p => p.connected).length));
    // The show is over while the World or the last run event says so; a continue (either way) reopens it.
    if (this.worldEnded && !world.team.ended) this.endEvent = false;
    this.worldEnded = world.team.ended;
    this.ended = world.team.ended || this.endEvent;
    const p = this.player(world);
    if (!p) return;
    const alive = whole(p.stats.aliveTime);
    this.life.longest = Math.max(this.life.longest, alive - this.life.start);
    if (p.stats.deaths > this.life.deaths) { this.life.deaths = p.stats.deaths; this.life.start = alive; }
  }

  // The run so far: per key, the larger of what the World says and what the events said.
  now(world: World): Progress {
    const out = progressEmpty(), s = out.stats, t = world.team, p = this.player(world);
    s.runs = 1;
    s.wins = t.win ? 1 : 0;
    s.continues = whole(t.usedContinues);
    s.winnings = whole(t.score);
    s[this.coop ? 'bestCoop' : 'bestSolo'] = whole(t.score);
    s.longestLifeMs = stepsMs(this.life.longest);
    s.bestChain = this.chain;
    if (p) this.fromPlayer(out, p);
    // Cleared rooms include cleared secret rooms (the legacy rooms list holds both); entered secret rooms are found.
    for (const [id, room] of Object.entries(world.circuit.records)) {
      if (room.cleared && isRoomKey(id)) out.rooms[id] = 1;
      if (room.visited && isSecretKey(id)) out.secrets[id] = 1;
    }
    const merged = progressClean(out), acc = this.acc;
    for (const key of Object.keys(merged.stats) as (keyof Progress['stats'])[]) {
      merged.stats[key] = Math.max(merged.stats[key], acc.stats[key]);
    }
    for (const section of ['prizes', 'rooms', 'secrets'] as const) {
      for (const key of Object.keys(merged[section])) {
        merged[section][key] = Math.max(merged[section][key] ?? 0, acc[section][key] ?? 0);
      }
    }
    return progressClean(merged);
  }

  private fromPlayer(out: Progress, p: Player): void {
    const s = out.stats, st = p.stats;
    s.aliveMs = stepsMs(whole(st.aliveTime));
    s.deaths = whole(st.deaths); s.kills = whole(st.kills); s.shots = whole(st.shots); s.pickups = whole(st.pickups);
    s.wipes = whole(st.wipes); s.vehicles = whole(st.vehicles); s.prizeValue = whole(st.prizeValue);
    s.distance = whole(st.distance); s.gifts = whole(p.bonusCount);
    s.bestChain = Math.max(s.bestChain, whole(st.bestChain));
    for (const prize of RECORD_PRIZES) out.prizes[prize.key] = whole(st.prizes[prize.key]);
  }
}
