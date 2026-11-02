import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {
  cloudSessionKey, createStore, memoryStorage, recordsFileKey, signInNoteKey, type Store,
} from '../../persistence/persistence-api.ts';
import {createRecords, type CloudDeps} from '../records-api.ts';
import {recordsTestIds} from '../records-test-kit.ts';
import {CloudClient} from './cloud-client.ts';
import {syncRecords} from './cloud-sync.ts';
import {RecordsLedger} from '../tally/records-ledger.ts';

interface Recorded { status: number; body?: unknown; text?: string } // text: a response that is not JSON
const R = JSON.parse(readFileSync(new URL('./fixtures/cloud-responses.json', import.meta.url), 'utf8')) as
  Record<string, Recorded>;
const USER = '5b0c6f1e-2a44-4c1b-9d3e-7f2a1c0b9e88';
const GUEST_ROW = '11111111-1111-4111-8111-111111111111';
const TEAM_RUN = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const NOW_MS = 1_790_000_000_000;
const VERIFIER = 'v'.repeat(64);

interface Call { method: string; path: string; query: URLSearchParams; body: unknown; auth: string }
type Route = string | ((call: Call) => string);

function service(routes: Record<string, Route>) {
  const calls: Call[] = [];
  // Like the browser's fetch, it refuses to run as another object's method ("Illegal invocation").
  const fetch = (async function (this: unknown, input: string | URL | Request, init?: RequestInit) {
    if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
    const url = new URL(String(input), 'https://game.example/play/');
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const call: Call = {method: init?.method ?? 'GET', path: url.pathname, query: url.searchParams,
      body: init?.body ? JSON.parse(String(init.body)) as unknown : undefined, auth: headers.Authorization ?? ''};
    calls.push(call);
    const route = routes[`${call.method} ${call.path}`];
    if (route === 'offline') throw new TypeError('Failed to fetch');
    const name = typeof route === 'function' ? route(call) : route;
    const rec = name ? R[name] : {status: 404, body: {message: 'not found'}};
    if (!rec) throw new Error(`no recorded response ${name}`);
    const text = rec.text ?? (rec.body === null ? null : JSON.stringify(rec.body));
    return new Response(text, {status: rec.status});
  }) as typeof globalThis.fetch;
  return {fetch, calls, called: (path: string) => calls.filter(c => c.path.endsWith(path))};
}

const ONLINE: Record<string, Route> = {
  'GET /play/cloud-config.json': 'config.enabled', 'POST /auth/v1/token': c =>
    c.query.get('grant_type') === 'pkce' ? 'auth.token.pkce' : 'auth.token.refresh',
  'GET /rest/v1/bmbp_devices': 'rest.devices', 'GET /rest/v1/bmbp_players': 'rest.players',
  'POST /rest/v1/rpc/bmbp_save_progress': 'rpc.save_progress',
  'POST /rest/v1/rpc/bmbp_save_team_run': 'rpc.save_team_run',
  'POST /rest/v1/rpc/bmbp_set_profile': 'rpc.set_profile', 'POST /auth/v1/logout': 'auth.logout',
  'POST /rest/v1/rpc/bmbp_leaderboard': c => `rpc.leaderboard.${(c.body as {board: string}).board}`,
};

function browser(opts: {href?: string; note?: boolean; guest?: boolean; session?: boolean} = {}) {
  const local = memoryStorage(), tab = memoryStorage(), store = createStore(local, tab);
  if (opts.guest !== false) {
    store.save(recordsFileKey, {seq: 1, kept: {}, runs: {}, rows: {[GUEST_ROW]: {owner: 'guest', local: true,
      progress: {stats: {runs: 3, kills: 50, deaths: 2, aliveMs: 95000, bestSolo: 184250, longestLifeMs: 61000},
        prizes: {toaster: 1}, rooms: {money: 1}, secrets: {}, achievements: {firstPrize: 1}}}},
    teams: {[TEAM_RUN]: {owner: 'guest', score: 402000, seats: 3, won: false, seq: 1, ack: ''}}});
  }
  if (opts.note) store.save(signInNoteKey, {verifier: VERIFIER, openRecords: true});
  if (opts.session) store.save(cloudSessionKey, {access: 'saved-access', refresh: 'saved-refresh',
    expiresAt: NOW_MS / 1000 + 3600, user: USER});
  return {local, tab, store, href: opts.href ?? 'https://game.example/play/'};
}

function open(b: {store: Store; href: string}, routes: Record<string, Route> = ONLINE, now = NOW_MS) {
  const svc = service(routes), seen = {replaced: [] as string[], navigated: [] as string[], opened: 0};
  const cloud: CloudDeps = {fetch: svc.fetch, href: () => b.href, navigate: u => seen.navigated.push(u),
    replaceUrl: u => seen.replaced.push(u), onOpenRecords: () => { seen.opened++; }};
  const records = createRecords({store: b.store, uuid: recordsTestIds(), locks: null, now: () => now, cloud});
  return {records, svc, seen};
}

describe('connecting', () => {
  it('a copy without online records says so and keeps the local board', async () => {
    const copies: Record<string, Route>[] = [{}, {'GET /play/cloud-config.json': 'config.disabled'},
      {'GET /play/cloud-config.json': 'config.page'}]; // missing, switched off, or the host answers with the game page
    for (const routes of copies) {
      const {records} = open(browser(), routes);
      await records.connect();
      expect(records.screen('title', false).account).toMatchObject({cloud: 'disabled', canSignIn: false,
        status: 'Your record saves here. Google sign-in is not connected on this copy yet.'});
      const board = await records.board('solo');
      expect(board).toMatchObject({state: 'local', status: 'The global leaderboard is not connected on this copy ' +
        'yet. Your local best is below.', rows: [{rank: '—', name: 'YOU · THIS DEVICE', score: '$184,250'}]});
    }
  });

  it('an offline file copy and a failed connection', async () => {
    const offline = open({...browser(), href: 'file:///home/game/index.html'});
    await offline.records.connect();
    expect(offline.records.screen('title', false).account.cloud).toBe('offline');
    const failing = open(browser(), {'GET /play/cloud-config.json': 'offline'});
    await failing.records.connect();
    expect(failing.records.screen('title', false).account).toMatchObject({cloud: 'error', error: true, retry: true});
  });
});

describe('signing in', () => {
  it('starts Google sign-in with PKCE and leaves a per-tab note', async () => {
    const b = browser(), {records, seen} = open(b);
    await records.connect();
    await records.signIn();
    const url = new URL(seen.navigated[0] ?? '');
    const note = b.store.load(signInNoteKey);
    expect(url.origin + url.pathname).toBe('https://bmbp-example.supabase.co/auth/v1/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({provider: 'google', redirect_to:
      'https://game.example/play/', scopes: 'openid email profile', code_challenge_method: 's256'});
    const challenge = createHash('sha256').update(note?.verifier ?? '').digest('base64url');
    expect(url.searchParams.get('code_challenge')).toBe(challenge);
    expect(note?.openRecords).toBe(true);
  });

  it('the return: exchanges the code, tidies the address, claims guest progress, syncs, reopens records', async () => {
    const b = browser({href: 'https://game.example/play/?code=abc123&keep=1#top', note: true});
    const {records, svc, seen} = open(b);
    await records.connect();
    expect(svc.called('/auth/v1/token')[0]?.body).toEqual({auth_code: 'abc123', code_verifier: VERIFIER});
    expect(seen.replaced).toEqual(['/play/?keep=1#top']);
    expect(b.tab.getItem(signInNoteKey.name)).toBeNull();
    expect(b.store.load(cloudSessionKey)?.user).toBe(USER);
    expect(seen.opened).toBe(1);
    const devices = svc.called('/bmbp_devices')[0];
    expect(Object.fromEntries(devices?.query ?? [])).toEqual({select: 'device_id,progress', player_id: `eq.${USER}`,
      order: 'device_id.asc', offset: '0', limit: '500'});
    expect(devices?.auth).toMatch(/^Bearer eyJ.*sig-one$/);
    // Only the claimed local stream is uploaded; the pulled streams are already acknowledged.
    expect(svc.called('/bmbp_save_progress').map(c => (c.body as {device: string}).device)).toEqual([GUEST_ROW]);
    expect(svc.called('/bmbp_save_progress')[0]?.body).toMatchObject({expected_player: USER,
      progress: {stats: {runs: 3, kills: 50}}});
    expect(svc.called('/bmbp_save_team_run')[0]?.body).toEqual({expected_player: USER, run: TEAM_RUN, score: 402000,
      players: 3, won: false});
    const t = records.totals().stats;
    expect([t.runs, t.kills, t.bestSolo]).toEqual([8, 375, 210000]);
    expect(records.screen('title', false).account).toMatchObject({identity: 'ZAPMASTER', signedIn: true,
      status: 'Cloud record synced · offline play will sync when you return.', profile: {listed: true, saved: true}});
  });

  it('a reload with a saved session claims nothing new and never resends a team show', async () => {
    const b = browser({href: 'https://game.example/play/?code=abc123', note: true});
    await open(b).records.connect();
    const again = open({...b, href: 'https://game.example/play/'});
    await again.records.connect();
    expect(again.svc.called('/auth/v1/token')).toEqual([]);
    expect(again.svc.called('/bmbp_save_team_run')).toEqual([]);
    expect(again.records.screen('title', false).account.signedIn).toBe(true);
  });

  it('a cancelled or failed return removes the note and says so', async () => {
    const b = browser({href: 'https://game.example/play/?error=access_denied&error_description=denied', note: true});
    const {records, seen} = open(b);
    await records.connect();
    expect(seen.replaced).toEqual(['/play/']);
    expect(seen.opened).toBe(0);
    expect(b.tab.getItem(signInNoteKey.name)).toBeNull();
    expect(records.screen('title', false).account).toMatchObject({signedIn: false, error: true,
      status: 'Google sign-in did not finish. Your progress is kept here; try again.'});
    const bad = open(browser({href: 'https://game.example/play/?code=stale', note: true}),
      {...ONLINE, 'POST /auth/v1/token': 'auth.token.bad'});
    await bad.records.connect();
    expect(bad.records.screen('title', false).account.signedIn).toBe(false);
  });

  it('a ?code= this tab did not ask for is left alone, and a leftover note never fires later', async () => {
    const stray = open(browser({href: 'https://game.example/play/?code=someone-elses'}));
    await stray.records.connect();
    expect(stray.svc.called('/auth/v1/token')).toEqual([]);
    expect(stray.seen.replaced).toEqual([]);
    const cancelled = browser({note: true}); // the player went to Google, then came back without signing in
    const first = open(cancelled);
    await first.records.connect();
    expect(cancelled.tab.getItem(signInNoteKey.name)).toBeNull();
    expect(first.seen.opened).toBe(0);
  });

  it('refreshes the token shortly before it expires', async () => {
    const b = browser({session: true});
    const {records, svc} = open(b, ONLINE, NOW_MS + 3590_000);
    await records.connect();
    expect(svc.called('/auth/v1/token')[0]?.query.get('grant_type')).toBe('refresh_token');
    expect(svc.called('/auth/v1/token')[0]?.body).toEqual({refresh_token: 'saved-refresh'});
    expect(svc.called('/bmbp_devices')[0]?.auth).toMatch(/sig-two$/);
  });

  it('when another tab refreshed the tokens first, this tab uses the new ones instead of signing out', async () => {
    const b = browser({session: true}), later = NOW_MS + 3590_000;
    const other = {access: 'other-access', refresh: 'other-refresh', expiresAt: later / 1000 + 3600, user: USER};
    const {records, svc} = open(b, {...ONLINE, 'POST /auth/v1/token': () => {
      createStore(b.local, b.tab).save(cloudSessionKey, other); // the other tab's refresh landed a moment earlier
      return 'auth.token.bad';
    }}, later);
    await records.connect();
    expect(records.screen('title', false).account.signedIn).toBe(true);
    expect(svc.called('/bmbp_devices')[0]?.auth).toBe('Bearer other-access');
    expect(b.store.load(cloudSessionKey)?.refresh).toBe('other-refresh');
  });

  it('a sign-in or sign-out in another tab is followed here', async () => {
    const b = browser({guest: false}), {records} = open(b);
    await records.connect();
    createStore(b.local, b.tab).save(cloudSessionKey, {access: 'saved-access', refresh: 'saved-refresh',
      expiresAt: NOW_MS / 1000 + 3600, user: USER});
    records.onStorage(cloudSessionKey.name);
    await records.sync();
    expect(records.screen('title', false).account).toMatchObject({signedIn: true, identity: 'ZAPMASTER'});
    createStore(b.local, b.tab).remove(cloudSessionKey);
    records.onStorage(cloudSessionKey.name);
    expect(records.screen('title', false).account.signedIn).toBe(false);
  });

  it('signing out syncs first, signs this device out, and new runs are a local contestant\'s', async () => {
    const b = browser({session: true});
    const {records, svc} = open(b);
    await records.connect();
    await records.signOut();
    expect(svc.called('/auth/v1/logout')[0]?.query.get('scope')).toBe('local');
    expect(b.store.load(cloudSessionKey)).toBeNull();
    expect(records.screen('title', false).account).toMatchObject({signedIn: false,
      status: 'Signed out · new runs save as a local contestant.'});
  });
});

describe('syncing', () => {
  it('queues a sync asked for while one runs, instead of dropping it', async () => {
    const {records, svc} = open(browser({session: true}));
    await records.connect();
    const before = svc.called('/bmbp_devices').length;
    await Promise.all([records.sync(), records.sync()]);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(svc.called('/bmbp_devices').length - before).toBe(2);
  });

  it('signing out mid-sync waits for a follow-up sync, so the latest progress is sent first', async () => {
    const {records, svc} = open(browser({session: true}));
    await records.connect();
    const before = svc.called('/bmbp_devices').length;
    const running = records.sync();
    await records.signOut();
    await running;
    const logout = svc.calls.findIndex(c => c.path.endsWith('/auth/v1/logout'));
    expect(svc.calls.slice(0, logout).filter(c => c.path.endsWith('/bmbp_devices')).length - before).toBe(2);
  });

  it('the first frame after connecting does not sync again; then it syncs every 30 seconds', async () => {
    const {records} = open(browser({session: true}));
    await records.connect();
    records.tick(1000);
    records.tick(30_000);
    expect(records.screen('title', false).account.busy).toBe(false);
    records.tick(31_000);
    expect(records.screen('title', false).account.busy).toBe(true);
    await records.sync();
  });

  it('stops quietly when the contestant changed during the sync', async () => {
    const b = browser({guest: false});
    const ledger = new RecordsLedger(b.store, recordsTestIds(), null);
    const {svc} = open(b);
    const client = new CloudClient({url: 'https://bmbp-example.supabase.co', key: 'k'}, svc.fetch);
    const out = await syncRecords({ledger, client, owner: USER, acks: {}, current: () => false});
    expect(out).toBeUndefined();
    expect(svc.called('/bmbp_save_progress')).toEqual([]);
    expect(Object.keys(ledger.rows)).toEqual([]);
  });

  it('an unexpected or failed response leaves progress here and says sync is waiting', async () => {
    for (const devices of ['rest.unexpected', 'rest.error']) {
      const {records} = open(browser({session: true}), {...ONLINE, 'GET /rest/v1/bmbp_devices': devices});
      await records.connect();
      expect(records.screen('title', false).account).toMatchObject({error: true, retry: true,
        status: 'Sync is waiting. Your progress is kept here; retry when online.'});
      expect(records.totals().stats.kills).toBe(0); // the guest stream stays the guest's: no sign-in finished here
    }
  });

  it('with no profile yet, a local default name that is marked as not saved', async () => {
    const {records} = open(browser({session: true}), {...ONLINE, 'GET /rest/v1/bmbp_players': 'rest.players.none'});
    await records.connect();
    expect(records.screen('title', false).account.profile).toEqual({name: 'CONTESTANT 5B0C', listed: false,
      saved: false});
  });
});

describe('profile and leaderboard', () => {
  it('checks the arcade name, then saves it', async () => {
    const {records, svc} = open(browser({session: true}));
    await records.connect();
    await records.saveProfile('<script>', true);
    expect(records.screen('title', false).account.status).toBe('Choose 2–20 letters, numbers, spaces, dots, dashes, ' +
      'or underscores.');
    await records.saveProfile('  NEW NAME ', false);
    expect(svc.called('/bmbp_set_profile')[0]?.body).toEqual({expected_player: USER, arcade_name: 'NEW NAME',
      listed: false});
    expect(records.screen('title', false).account).toMatchObject({identity: 'NEW NAME',
      status: 'Arcade name saved. Your winnings are private.'});
    expect((await records.board('solo')).join).toBe(true);
  });

  it('shows the top shows, marks yours, and keeps names as text', async () => {
    const {records} = open(browser({session: true}));
    await records.connect();
    const solo = await records.board('solo');
    expect(solo).toMatchObject({who: 'CONTESTANT', status: 'Top 50 contestants · all time', state: 'ready'});
    expect(solo.rows).toEqual([{rank: '1', name: 'ZAPMASTER · YOU', score: '$950,000', me: true},
      {rank: '2', name: '<b>Bob</b>', score: '$812,500', me: false}]);
    const coop = await records.board('coop');
    expect(coop).toMatchObject({who: 'TEAM', status: 'Top 50 team shows · all time'});
  });

  it('an empty board, a failed board, and a stale answer', async () => {
    const empty = open(browser({session: true}),
      {...ONLINE, 'POST /rest/v1/rpc/bmbp_leaderboard': 'rpc.leaderboard.empty'});
    await empty.records.connect();
    expect((await empty.records.board('coop')).status).toBe('No team shows on this board yet. Play a show with ' +
      'friends and set the first one.');
    const failed = open(browser({session: true}), {...ONLINE, 'POST /rest/v1/rpc/bmbp_leaderboard': 'rpc.error'});
    await failed.records.connect();
    expect(await failed.records.board('solo')).toMatchObject({state: 'error',
      status: 'The leaderboard is unavailable right now. Try Refresh when you are online.'});
    const first = failed.records.board('solo'), second = failed.records.board('coop');
    expect((await first).state).toBe('stale');
    expect((await second).state).toBe('error');
  });
});
