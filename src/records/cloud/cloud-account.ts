// The online account behind Player records: connecting (cloud-config.json), Google sign-in and sign-out, syncing,
// the arcade-name profile and the leaderboard, with the status line the screen shows (legacy 4404-4518).
// Syncs requested while one runs are queued, not dropped (legacy bug 7).
import {recordsFileKey, type Store} from '../../persistence/persistence-api.ts';
import {RECORD_LIMITS} from '../records.data.ts';
import type {RecordsLedger} from '../tally/records-ledger.ts';
import {fillText} from '../records-format.ts';
import {RECORDS_TEXT} from '../records-text.data.ts';
import type {
  AccountView, BoardMode, BoardView, CloudDeps, CloudState, ProfileView, RecordsFrom,
} from '../records-types.ts';
import {CloudAuth} from './cloud-auth.ts';
import {localBoard, onlineBoard} from './cloud-board.ts';
import {CloudClient} from './cloud-client.ts';
import {ARCADE_NAME, CLOUD_CONFIG, CloudError, expectShape, PROFILE, type CloudConfig} from './cloud-contract.ts';
import {syncRecords} from './cloud-sync.ts';

const S = RECORDS_TEXT.status;

export interface AccountHooks { checkpoint(): void; changed(): void }

// cloud-config.json: null when the text is not JSON at all; a JSON file of the wrong shape is an error.
function configFrom(text: string): CloudConfig | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  return expectShape(CLOUD_CONFIG, raw, 'cloud-config.json');
}

export class CloudAccount {
  cloud: CloudState;
  status: string = S.ready;
  error = false;
  busy = false;
  epoch = 0;
  user: string | null = null;
  profile: ProfileView | null = null;
  client: CloudClient | null = null;
  private auth: CloudAuth | null = null;
  private acks: Record<string, string> = {};
  private again = false;
  private running: Promise<void> | null = null;
  private connecting: Promise<void> | null = null;
  private boardRequest = 0;
  private readonly ledger: RecordsLedger;
  private readonly store: Store;
  private readonly deps: CloudDeps | null;
  private readonly now: () => number;
  private readonly hooks: AccountHooks;

  constructor(ledger: RecordsLedger, store: Store, deps: CloudDeps | null, now: () => number, hooks: AccountHooks) {
    this.ledger = ledger;
    this.store = store;
    this.deps = deps;
    this.now = now;
    this.hooks = hooks;
    this.cloud = deps ? 'connecting' : 'disabled';
    if (!deps) this.status = S.disabled;
  }

  private say(text: string, error = false): void {
    this.status = text;
    this.error = error;
    this.hooks.changed();
  }

  connect(): Promise<void> {
    this.connecting ??= this.connectOnce().catch(() => {
      this.cloud = 'error';
      this.connecting = null;
      this.say(S.connectFailed, true);
    });
    return this.connecting;
  }

  private async connectOnce(): Promise<void> {
    const deps = this.deps;
    if (!deps) return;
    const href = deps.href();
    if (href.startsWith('file:')) { this.cloud = 'offline'; this.say(S.offline); return; }
    const fetch = deps.fetch; // a plain call: the browser's fetch refuses to run as another object's method
    const response = await fetch(deps.configUrl ?? 'cloud-config.json', {cache: 'no-store',
      signal: AbortSignal.timeout?.(RECORD_LIMITS.configTimeoutMs)});
    if (!response.ok && response.status !== 404) throw new CloudError('cloud-config.json', response.status);
    // Absent (404), or a host that answers every address with the game page: this copy has no online records.
    const config = response.ok ? configFrom(await response.text()) : null;
    if (!config?.enabled || !config.url || !config.key) { this.cloud = 'disabled'; this.say(S.disabled); return; }
    this.client = new CloudClient({url: config.url, key: config.key}, deps.fetch);
    this.auth = new CloudAuth(this.store, this.client, this.now);
    const back = await this.auth.finish(href);
    if (back.cleanUrl !== null) deps.replaceUrl(back.cleanUrl);
    this.cloud = 'ready';
    await this.authChange(this.auth.session?.user ?? null, !!back.session);
    if (back.failed) this.say(S.signInReturnFailed, true);
    else if (back.openRecords && this.user) deps.onOpenRecords?.();
    if (!this.user && !back.failed) this.say(S.ready);
  }

  // A new contestant on this browser. claim: a sign-in just finished here, so this browser's guest progress joins
  // the account (on a plain reload with a saved session there is nothing new to claim).
  private async authChange(user: string | null, claim: boolean): Promise<void> {
    if (user === this.user) { this.hooks.changed(); return; }
    this.hooks.checkpoint();
    this.epoch++;
    this.user = user;
    this.profile = null;
    this.acks = {};
    this.ledger.owner = user ?? 'guest';
    if (!user) { this.say(S.signedOut); return; }
    if (claim) this.ledger.claimGuest(user);
    this.say(S.signingIn);
    await this.sync();
  }

  // Another tab signed in, signed out or refreshed the tokens: follow it. (A sign-in there already gave this
  // browser's guest progress to the account.)
  sessionChanged(): void {
    if (!this.auth) return;
    const user = this.auth.reload()?.user ?? null;
    if (user !== this.user) void this.authChange(user, false);
  }

  async signIn(): Promise<void> {
    const deps = this.deps, auth = this.auth;
    if (!deps || !auth) return;
    this.hooks.checkpoint();
    this.ledger.persist();
    try {
      const page = new URL(deps.href());
      const crypto = deps.crypto ?? globalThis.crypto;
      deps.navigate(await auth.begin(page.origin + page.pathname, true, crypto));
    } catch { this.say(S.signInFailed, true); }
  }

  async signOut(): Promise<void> {
    if (!this.auth || !this.user) return;
    this.hooks.checkpoint();
    await this.sync();
    await this.auth.signOut();
    await this.authChange(null, false);
  }

  // A sync asked for while one runs is queued, and its promise settles once that follow-up sync is done (so signing
  // out, for example, waits for a sync that includes the latest progress).
  sync(): Promise<void> {
    if (!this.client || !this.user) return Promise.resolve();
    if (this.running) { this.again = true; return this.running; }
    this.running = this.syncLoop().finally(() => { this.running = null; });
    return this.running;
  }

  private async syncLoop(): Promise<void> {
    this.busy = true;
    this.hooks.changed();
    try {
      do { this.again = false; await this.syncOnce(); } while (this.again && this.client && this.user);
    } finally {
      this.busy = false;
      this.hooks.changed();
    }
  }

  private async syncOnce(): Promise<void> {
    const client = this.client, owner = this.user, epoch = this.epoch;
    if (!client || !owner) return;
    try {
      this.hooks.checkpoint();
      const profile = await syncRecords({ledger: this.ledger, client, owner, acks: this.acks,
        current: () => epoch === this.epoch});
      if (profile === undefined) return;
      this.profile = profile ? {name: profile.arcade_name, listed: profile.listed, saved: true}
        : this.profile?.saved ? this.profile : {name: fillText(RECORDS_TEXT.defaultName,
          {id: owner.slice(0, 4).toUpperCase()}), listed: false, saved: false};
      this.say(S.synced);
    } catch {
      if (epoch === this.epoch) this.say(S.syncWaiting, true);
      if (epoch === this.epoch && this.auth && !this.auth.session) void this.authChange(null, false); // refresh refused
    } finally {
      if (epoch !== this.epoch) this.again = true; // the contestant changed meanwhile: sync the new one
    }
  }

  retry(): Promise<void> { return this.client ? this.sync() : this.connect(); }

  async saveProfile(name: string, listed: boolean): Promise<void> {
    const client = this.client, user = this.user;
    if (!client || !user) return;
    const clean = name.trim();
    if (!ARCADE_NAME.test(clean)) { this.say(S.nameInvalid, true); return; }
    const epoch = this.epoch;
    let data;
    try { data = await client.rpc('bmbp_set_profile', {expected_player: user, arcade_name: clean, listed}, PROFILE); }
    catch { if (epoch === this.epoch) this.say(S.nameFailed, true); return; }
    if (epoch !== this.epoch || !data) return;
    this.profile = {name: data.arcade_name, listed: data.listed, saved: true};
    this.say(data.listed ? S.nameSavedPublic : S.nameSavedPrivate);
  }

  async joinBoard(): Promise<void> {
    const client = this.client, user = this.user, profile = this.profile, epoch = this.epoch;
    if (!client || !user || !profile) return;
    let data;
    try {
      data = await client.rpc('bmbp_set_profile', {expected_player: user, arcade_name: profile.name, listed: true},
        PROFILE);
    } catch { if (epoch === this.epoch) this.say(S.joinFailed, true); return; }
    if (epoch !== this.epoch || !data) return;
    this.profile = {name: data.arcade_name, listed: data.listed, saved: true};
    this.say(S.joined);
  }

  // A newer request makes an older answer stale (the screen drops it).
  async board(mode: BoardMode, localBest: number): Promise<BoardView> {
    const request = ++this.boardRequest;
    if (!this.client) return localBoard(mode, localBest);
    const join = !!this.user && !!this.profile && !this.profile.listed;
    const view = await onlineBoard(this.client, mode, join);
    if (request !== this.boardRequest) view.state = 'stale';
    return view;
  }

  view(from: RecordsFrom): AccountView {
    const state = this.store.state(recordsFileKey);
    const storage = state === 'unreadable' || state === 'newer' ? state : state === 'blocked' || state === 'tooBig'
      ? 'blocked' : 'ok';
    const P = RECORDS_TEXT.privacy;
    const status = storage === 'blocked' ? S.storageBlocked : storage === 'unreadable' ? S.unreadable
      : storage === 'newer' ? S.newer : this.status;
    return {identity: this.user ? this.profile?.name || RECORDS_TEXT.identitySignedIn : RECORDS_TEXT.identityLocal,
      signedIn: !!this.user, cloud: this.cloud, canSignIn: !!this.client && !this.user && !this.busy, busy: this.busy,
      status, error: this.error || storage !== 'ok', retry: this.error, profile: this.user ? this.profile : null,
      privacy: this.user ? P.signedIn : from === 'pause' ? P.fromPause : P.other, storage,
      startFresh: storage === 'unreadable'};
  }
}
