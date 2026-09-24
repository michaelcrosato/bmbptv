// The records file in memory: counter streams, team shows and open run baselines. Every write first merges what other
// tabs saved (max per key, so nothing is lost), then saves through the records SaveKey. A checkpoint adds what a run
// gained since its baseline to this browser's stream for the current contestant, then unlocks awards.
//
// Streams: a stream is only ever written by one tab. With Web Locks, a tab holds a lock on a stream made in this
// browser earlier and keeps using it, so the file stops growing a row per page session (legacy bug 6). Without
// locks, each page session makes its own stream, as before.
import {
  recordsFileKey, runKey, savedProgress, type RecordsFile, type SavedRun, type Store,
} from '../../persistence/persistence-api.ts';
import {awardNews, awardsToUnlock} from './awards.ts';
import {
  progressAddRun, progressClean, progressEmpty, progressMerge, progressSparse, progressTotals,
} from './progress.ts';
import {RECORD_LIMITS} from '../records.data.ts';
import type {AccountView, AwardNews, Progress, StreamLocks} from '../records-types.ts';
import {teamClaim, teamMerge, teamMergeEntry, teamTrim, type TeamRuns} from './team-runs.ts';

export interface LedgerRow { owner: string; local: boolean; progress: Progress }
export interface LedgerRun { owner: string; device: string; last: Progress; lifeStart: number; lifeDeaths: number;
  seq: number }
export interface RunCommit {
  id: string; pid: number;                  // the run, and the player slot this browser counts
  now: Progress; lifeStart: number; lifeDeaths: number;
  team: {score: number; seats: number; won: boolean} | null; // a finished co-op show
}

export class RecordsLedger {
  rows: Record<string, LedgerRow> = {};
  teams: TeamRuns = {};
  runs: Record<string, LedgerRun> = {};
  kept: Record<string, unknown> = {};
  seq = 0;
  owner = 'guest';                            // 'guest' or the signed-in account id
  private readonly streams: Record<string, string> = {}; // owner -> the stream this page writes
  // runs: open run baselines keyed runKey(run id, pid)
  private readonly claiming: Record<string, boolean> = {};
  private readonly store: Store;
  private readonly uuid: () => string;
  private readonly locks: StreamLocks | null;

  constructor(store: Store, uuid: () => string, locks: StreamLocks | null) {
    this.store = store;
    this.uuid = uuid;
    this.locks = locks;
    this.load();
  }

  // Merges the saved file into memory (other tabs' progress, rows pulled online elsewhere).
  load(): void {
    const saved = this.store.load(recordsFileKey);
    this.seq = Math.max(this.seq, saved.seq);
    for (const [id, row] of Object.entries(saved.rows)) {
      const mine = this.rows[id];
      const owner = mine && mine.owner !== 'guest' ? mine.owner : row.owner;
      this.rows[id] = {owner, local: !!mine?.local || row.local, progress: progressMerge(mine?.progress, row.progress)};
    }
    this.teams = teamMerge(this.teams, saved.teams);
    for (const [id, run] of Object.entries(saved.runs)) this.runs[id] = this.mergeRun(this.runs[id], run);
    for (const [id, row] of Object.entries(saved.kept)) if (!Object.hasOwn(this.rows, id)) this.kept[id] = row;
  }

  private mergeRun(mine: LedgerRun | undefined, saved: SavedRun): LedgerRun {
    if (!mine) return {...saved, last: progressClean(saved.last)};
    return {...mine, last: progressMerge(mine.last, saved.last), seq: Math.max(mine.seq, saved.seq)};
  }

  file(): RecordsFile {
    const rows: RecordsFile['rows'] = {}, runs: RecordsFile['runs'] = {};
    for (const [id, r] of Object.entries(this.rows)) rows[id] = {...r, progress: progressSparse(r.progress)};
    const recent = Object.entries(this.runs).sort((a, b) => b[1].seq - a[1].seq).slice(0, RECORD_LIMITS.openRuns);
    for (const [id, r] of recent) runs[id] = {...r, last: savedProgress(progressSparse(r.last))};
    return {seq: this.seq, rows, teams: teamTrim(this.teams), runs, kept: this.kept};
  }

  // Nothing is written until there is something to keep, so an untouched browser stays empty (and the one-time
  // legacy import still finds no records file).
  save(): boolean {
    const empty = !Object.keys(this.rows).length && !Object.keys(this.teams).length && !Object.keys(this.kept).length;
    if (empty && !this.store.has(recordsFileKey)) return true;
    return this.store.save(recordsFileKey, this.file());
  }
  persist(): boolean { this.load(); return this.save(); }

  // Whether this browser can keep the records: saved records that cannot be read (or come from a newer version) are
  // left alone, and a browser without storage keeps them for the open page only.
  storage(): AccountView['storage'] {
    const state = this.store.state(recordsFileKey);
    if (state === 'unreadable' || state === 'newer') return state;
    return state === 'blocked' || state === 'tooBig' ? 'blocked' : 'ok';
  }

  totals(owner = this.owner): Progress {
    return progressTotals(Object.values(this.rows).filter(r => r.owner === owner).map(r => r.progress));
  }

  // The stream this page writes for the owner, or null while a lock is still being claimed.
  stream(owner: string): string | null {
    const held = this.streams[owner];
    if (held && this.rows[held]?.owner === owner) return held;
    // A stream this page already holds that now belongs to the owner (claimed at sign-in) keeps being used.
    const moved = Object.values(this.streams).find(id => this.rows[id]?.owner === owner);
    if (moved) { this.streams[owner] = moved; return moved; }
    if (!this.locks) return this.newStream(owner);
    if (!this.claiming[owner]) void this.claim(owner);
    return null;
  }

  private newStream(owner: string): string {
    let id = this.uuid();
    while (this.rows[id] || Object.hasOwn(this.kept, id)) id = this.uuid();
    this.rows[id] = {owner, local: true, progress: progressEmpty()};
    this.streams[owner] = id;
    return id;
  }

  private async claim(owner: string): Promise<void> {
    this.claiming[owner] = true;
    const mine = Object.values(this.streams);
    const reusable = Object.keys(this.rows).filter(id => this.rows[id]?.owner === owner && this.rows[id]?.local &&
      !mine.includes(id)).sort();
    try {
      for (const id of reusable) {
        if (await this.locks?.hold(`bmbp2-stream-${id}`)) { this.streams[owner] = id; return; }
      }
      let id = this.uuid();
      while (this.rows[id] || Object.hasOwn(this.kept, id)) id = this.uuid();
      await this.locks?.hold(`bmbp2-stream-${id}`);
      this.rows[id] ??= {owner, local: true, progress: progressEmpty()};
      this.streams[owner] = id;
    } finally { this.claiming[owner] = false; }
  }

  // Adds a run's gains since its baseline, records a finished team show, unlocks awards, saves. Returns the awards
  // unlocked, or null when no stream is ready yet (the gains wait for the next checkpoint).
  commit(run: RunCommit): AwardNews[] | null {
    this.load();
    const device = this.stream(this.owner), row = device ? this.rows[device] : undefined;
    if (!device || !row) return null;
    const key = runKey(run.id, run.pid), before = this.runs[key]?.last ?? progressEmpty();
    progressAddRun(row.progress, before, run.now);
    this.runs[key] = {owner: this.owner, device, last: progressMerge(before, run.now), lifeStart: run.lifeStart,
      lifeDeaths: run.lifeDeaths, seq: ++this.seq};
    if (run.team && run.team.seats >= 2 && run.team.score > 0) {
      const entry = {owner: this.owner, score: run.team.score, seats: Math.min(4, run.team.seats), won: run.team.won,
        seq: ++this.seq, ack: ''};
      this.teams = teamTrim({...this.teams, [run.id]: teamMergeEntry(this.teams[run.id], entry)});
    }
    const unlocked = awardsToUnlock(this.totals(row.owner));
    for (const award of unlocked) row.progress.achievements[award.id] = 1;
    this.save();
    return unlocked.map(awardNews);
  }

  baseline(runId: string, pid: number): LedgerRun | undefined { return this.runs[runKey(runId, pid)]; }

  // Signing in on this browser: its guest streams and team shows become the account's.
  claimGuest(owner: string): number {
    this.load();
    let n = 0;
    for (const row of Object.values(this.rows)) if (row.owner === 'guest') { row.owner = owner; n++; }
    teamClaim(this.teams, owner);
    for (const run of Object.values(this.runs)) if (run.owner === 'guest') run.owner = owner;
    this.save();
    return n;
  }
}
