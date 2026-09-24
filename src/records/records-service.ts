// Player records, wired together: counting a run (from events and the World), checkpoints every 5 s and at room
// clears and show ends, awards (reported in any mode, including the end of a show: legacy bug 1), the views the
// screens show, and the online account. Only runs whose config says they count are recorded.
import {cloudSessionKey, isRecordId, recordsFileKey, type Store} from '../persistence/persistence-api.ts';
import type {SimEvent, World} from '../sim/sim-api.ts';
import {CloudAccount} from './cloud/cloud-account.ts';
import {passView} from './show/pass.ts';
import {RECORD_LIMITS} from './records.data.ts';
import {RecordsLedger} from './tally/records-ledger.ts';
import {recordsScreen} from './show/records-screen.ts';
import type {
  AwardNews, BoardMode, BoardView, CloudDeps, PassView, Progress, Records, RecordsFrom, RecordsScreen, StreamLocks,
} from './records-types.ts';
import {RunTracker} from './tally/run-tracker.ts';

export class RecordsService implements Records {
  private readonly ledger: RecordsLedger;
  private readonly account: CloudAccount;
  private readonly store: Store;
  private readonly uuid: () => string;
  private tracker: RunTracker | null = null;
  private world: World | null = null;
  private wasEnded = false;
  private awards: AwardNews[] = [];
  private pending: AwardNews[] = [];
  private readonly listeners: (() => void)[] = [];
  private lastCheckpoint = 0;
  private lastSync: number | null = null;

  constructor(store: Store, uuid: () => string, now: () => number, locks: StreamLocks | null, cloud: CloudDeps | null) {
    this.store = store;
    this.uuid = uuid;
    this.ledger = new RecordsLedger(store, uuid, locks);
    this.account = new CloudAccount(this.ledger, store, cloud, now,
      {checkpoint: () => { this.checkpoint(); }, changed: () => this.changed()});
  }

  get runId(): string | null { return this.tracker?.id ?? null; }

  private changed(): void { for (const fn of [...this.listeners]) fn(); }

  subscribe(fn: () => void): () => void {
    this.listeners.push(fn);
    return () => { const i = this.listeners.indexOf(fn); if (i >= 0) this.listeners.splice(i, 1); };
  }

  beginRun(world: World, localPid: number, runId?: string): string | null {
    if (this.tracker) this.checkpoint(); // a run the app did not end: save it first
    this.tracker = null;
    if (!world.config.records) return null;
    const id = runId && isRecordId(runId) ? runId : this.uuid();
    const base = this.ledger.baseline(id, localPid);
    this.tracker = new RunTracker(id, localPid, world, base);
    this.world = world;
    this.wasEnded = this.tracker.ended;
    this.awards = [];                  // awards still pending from the last run's final save stay due for a toast
    this.checkpoint(); // the show counts as started straight away, even if it is abandoned
    return id;
  }

  observe(events: readonly SimEvent[], world: World): AwardNews[] {
    const t = this.tracker;
    if (!t) return this.take();
    if (!world.config.records) { this.stopCounting(world); return this.take(); }
    if (world.seed !== t.seed) { this.lostRun(world); return this.take(); }
    this.world = world;
    t.observe(events, world);
    const ended = t.ended && !this.wasEnded;
    this.wasEnded = t.ended;
    if (ended || t.roomCleared) {
      t.roomCleared = false;
      this.checkpoint();
      if (ended) void this.account.sync();
    }
    return this.take();
  }

  private take(): AwardNews[] { return this.pending.splice(0); }

  // A World that does not count arrived without endRun. Dev Mode took this run over: the step just observed is its
  // only Dev step, so save up to it. Or another run started: save the old one. Then stop counting.
  private stopCounting(world: World): void {
    if (this.world === world) this.commit();
    else this.checkpoint();
    this.tracker = null;
  }

  // A new run's World arrived without beginRun: save the old run if its World is still at hand, then stop counting
  // until beginRun names the new run (a guest needs the host's run id, so records never guesses it).
  private lostRun(world: World): void {
    if (this.world !== world) this.checkpoint();
    this.tracker = null;
  }

  // Saves the running show's progress. Awards it unlocks are reported by the next observe and kept for the results.
  // A World that no longer counts (Dev Mode took it over between observes) is never read: the run just stops.
  private checkpoint(): void {
    if (this.world && !this.world.config.records) this.tracker = null;
    this.commit();
  }

  private commit(): void {
    const t = this.tracker, w = this.world;
    if (!t || !w) return;
    const team = t.ended && t.coop ? {score: w.team.score, seats: t.seats, won: w.team.win} : null;
    const news = this.ledger.commit({id: t.id, pid: t.localPid, now: t.now(w), lifeStart: t.life.start,
      lifeDeaths: t.life.deaths, team});
    if (!news?.length) return;
    this.awards.push(...news);
    this.pending.push(...news);
    this.changed();
  }

  endRun(): AwardNews[] {
    if (this.tracker) this.checkpoint();
    this.tracker = null;
    return this.take();
  }

  runAwards(): AwardNews[] { return [...this.awards]; }

  tick(nowMs: number): void {
    if (this.tracker && nowMs - this.lastCheckpoint >= RECORD_LIMITS.checkpointMs) {
      this.lastCheckpoint = nowMs;
      this.checkpoint();
      this.changed(); // an open records screen shows the running show's progress (a co-op guest plays on)
    }
    // connect() syncs at start, so the 30 s rhythm starts with the first frame rather than syncing twice at once.
    if (this.lastSync === null) this.lastSync = nowMs;
    else if (nowMs - this.lastSync >= RECORD_LIMITS.syncMs) { this.lastSync = nowMs; void this.account.sync(); }
  }

  flush(): void { this.checkpoint(); this.ledger.persist(); }
  onHidden(): void { this.flush(); void this.account.sync(); }
  onOnline(): void { void this.account.retry(); }

  onStorage(key: string | null): void {
    if (key === null || key === cloudSessionKey.name) this.account.sessionChanged();
    if (key !== null && key !== recordsFileKey.name) return;
    this.ledger.load();
    this.changed();
  }

  startFresh(): boolean {
    if (this.store.state(recordsFileKey) !== 'unreadable') return false;
    if (this.store.quarantine(recordsFileKey) === null) return false;
    this.ledger.save();
    this.changed();
    return true;
  }

  totals(): Progress { return this.ledger.totals(); }
  best(): number { const s = this.totals().stats; return Math.max(s.bestSolo, s.bestCoop); }

  screen(from: RecordsFrom, coopGuest: boolean): RecordsScreen {
    this.checkpoint();
    return recordsScreen(this.totals(), this.account.view(from), coopGuest);
  }

  pass(visit: number): PassView {
    const a = this.account;
    return passView(this.totals(), {signedIn: !!a.user, name: a.profile?.name ?? null, online: !!a.client,
      busy: a.busy, listed: a.profile ? a.profile.listed : null, storage: this.ledger.storage()}, visit);
  }

  board(mode: BoardMode): Promise<BoardView> {
    const s = this.totals().stats;
    return this.account.board(mode, mode === 'coop' ? s.bestCoop : s.bestSolo);
  }

  connect(): Promise<void> { return this.account.connect(); }
  signIn(): Promise<void> { return this.account.signIn(); }
  signOut(): Promise<void> { return this.account.signOut(); }
  retry(): Promise<void> { return this.account.retry(); }
  sync(): Promise<void> { return this.account.sync(); }
  saveProfile(name: string, listed: boolean): Promise<void> { return this.account.saveProfile(name, listed); }
  joinBoard(): Promise<void> { return this.account.joinBoard(); }
}
