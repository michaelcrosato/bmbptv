import {describe, expect, it} from 'vitest';
import {memoryStorage, randomRecordId, recordsFileKey} from '../persistence/persistence-api.ts';
import {createRecords, type Records} from './records-api.ts';
import {
  asRecordsWorld, recordsEndedEvent, RecordsTestLocks, recordsTestIds, recordsTestStore, recordsTestWorld,
  recordsStatEvent, type RecordsTestWorld,
} from './records-test-kit.ts';

const HOST_RUN = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
let tabs = 0; // every page gets its own ids, as random UUIDs would be
const tab = (local: Storage, locks: RecordsTestLocks | null = null, name = 'tab') => createRecords({
  store: recordsTestStore(local),
  uuid: recordsTestIds(`${String(++tabs).padStart(8, '0')}-0000-4000-8000-`), locks: locks?.tab(name) ?? null});
const play = (w: RecordsTestWorld, f: (w: RecordsTestWorld) => void) => { f(w); return asRecordsWorld(w); };
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('counting a run', () => {
  it('counts the show as started at once, then what the World and events say, once', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld();
    expect(r.beginRun(asRecordsWorld(w), 0)).toMatch(/^0000000/);
    expect(r.totals().stats.runs).toBe(1);
    const p = w.players[0]!;
    r.observe([recordsStatEvent('kills'), recordsStatEvent('gifts')], play(w, () => {
      p.stats.kills = 1; p.stats.shots = 30; p.stats.aliveTime = 2; p.stats.distance = 812.6; p.stats.prizes = {tv: 1};
      p.stats.prizeValue = 2500;
    }));
    r.flush();
    expect(r.totals().stats).toMatchObject({runs: 1, kills: 1, shots: 30, gifts: 1, aliveMs: 2000, distance: 812,
      prizeValue: 2500});
    expect(r.totals().prizes.tv).toBe(1);
    r.flush();
    r.flush();
    expect(r.totals().stats.kills).toBe(1);
  });

  it('records nothing for runs that do not count', () => {
    const local = memoryStorage(), r = tab(local);
    expect(r.beginRun(asRecordsWorld(recordsTestWorld(1, false)), 0)).toBeNull();
    expect(r.observe([recordsStatEvent('kills')], asRecordsWorld(recordsTestWorld(1, false)))).toEqual([]);
    expect(r.totals().stats.runs).toBe(0);
    expect(local.getItem(recordsFileKey.name)).toBeNull();
  });

  it('stops counting when Dev Mode takes the run over', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld();
    r.beginRun(asRecordsWorld(w), 0);
    r.observe([], play(w, () => { w.players[0]!.stats.kills = 4; }));
    r.observe([], play(w, () => { w.config.records = false; }));
    r.observe([], play(w, () => { w.players[0]!.stats.kills = 90; }));
    r.flush();
    expect(r.totals().stats.kills).toBe(4);
    expect(r.runId).toBeNull();
  });

  it('never saves Dev Mode steps, even when Dev Mode took over between two observes', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld();
    r.beginRun(asRecordsWorld(w), 0);
    r.observe([], play(w, () => { w.players[0]!.stats.kills = 4; }));
    w.config.records = false; // Dev Mode takes over; the app keeps ticking but no longer observes
    w.team.win = true; w.team.score = 9_000_000; w.players[0]!.stats.kills = 999;
    r.tick(10_000);
    r.flush();
    expect(r.totals().stats).toMatchObject({kills: 0, wins: 0, bestSolo: 0});
    expect(r.runId).toBeNull();
  });

  it('ending a run returns the awards its last save unlocked, for a toast', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld();
    r.beginRun(asRecordsWorld(w), 0);
    w.players[0]!.stats.prizes = {car: 1}; // quitting from pause before the next checkpoint
    expect(r.endRun().map(a => a.id)).toEqual(['firstPrize', 'car']);
    expect(r.endRun()).toEqual([]);
  });

  it('stops counting when a new run arrives without beginRun, and never guesses its id', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld();
    r.beginRun(asRecordsWorld(w), 0);
    r.observe([], play(w, () => { w.players[0]!.stats.kills = 6; }));
    const next = recordsTestWorld();
    next.seed = 2;
    next.players[0]!.stats.kills = 50;
    r.observe([], asRecordsWorld(next));
    r.flush();
    expect(r.runId).toBeNull();
    expect(r.totals().stats).toMatchObject({runs: 1, kills: 6});
  });

  it('marks rooms cleared and secret rooms entered, from events and from the circuit', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld();
    r.beginRun(asRecordsWorld(w), 0);
    r.observe([{k: 'run', what: 'roomCleared', room: 'money'}, {k: 'run', what: 'roomEntered', room: 'fanclub'}],
      play(w, () => { w.circuit.records.motor = {cleared: true, visited: true}; }));
    r.flush();
    const t = r.totals();
    expect([t.rooms.money, t.rooms.motor, t.secrets.fanclub, t.secrets.garage]).toEqual([1, 1, 1, 0]);
  });

  it('a cleared secret room counts as a cleared room, read from the circuit alone (a guest may miss events)', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld(2);
    r.beginRun(asRecordsWorld(w), 1, HOST_RUN);
    r.observe([], play(w, () => { w.circuit.records.garage = {cleared: true, visited: true}; }));
    r.flush();
    expect([r.totals().rooms.garage, r.totals().secrets.garage]).toEqual([1, 1]);
  });

  it('measures the longest life between deaths in whole steps', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld(), s = w.players[0]!.stats;
    r.beginRun(asRecordsWorld(w), 0);
    r.observe([], play(w, () => { s.aliveTime = 100; }));
    r.observe([], play(w, () => { s.deaths = 1; }));
    r.observe([], play(w, () => { s.aliveTime = 130; }));
    r.flush();
    expect(r.totals().stats.longestLifeMs).toBe(100000);
    r.observe([], play(w, () => { s.aliveTime = 290.5; })); // this life began at 100 s of alive time
    r.flush();
    expect(r.totals().stats.longestLifeMs).toBe(190500);
  });
});

describe('the end of a show', () => {
  it('reports awards unlocked at the end, and keeps them for the results screen', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld();
    r.beginRun(asRecordsWorld(w), 0);
    const news = r.observe([recordsEndedEvent], play(w, () => {
      w.team.win = true; w.team.score = 750000; w.team.ended = true;
    }));
    expect(news.map(a => a.id)).toEqual(['winner']);
    expect(r.runAwards().map(a => a.name)).toEqual(['You broke the bank']);
    expect(r.totals().stats).toMatchObject({wins: 1, winnings: 750000, bestSolo: 750000, bestCoop: 0});
    expect(r.observe([recordsEndedEvent], asRecordsWorld(w))).toEqual([]);
    expect(r.best()).toBe(750000);
  });

  it('counts a continue once: the next ending adds only what is new', () => {
    const r = tab(memoryStorage()), w = recordsTestWorld();
    r.beginRun(asRecordsWorld(w), 0);
    r.observe([recordsEndedEvent], play(w, () => { w.team.score = 1000; w.team.ended = true; }));
    r.observe([{k: 'run', what: 'continued', pid: 0}], play(w, () => {
      w.team.ended = false; w.team.usedContinues = 1;
    }));
    r.observe([recordsEndedEvent], play(w, () => { w.team.score = 3000; w.team.ended = true; }));
    expect(r.totals().stats).toMatchObject({runs: 1, continues: 1, winnings: 3000});
  });

  it('records a finished co-op show as a team show, owned by this contestant', () => {
    const local = memoryStorage(), r = tab(local), w = recordsTestWorld(3);
    r.beginRun(asRecordsWorld(w), 1, HOST_RUN);
    r.observe([recordsEndedEvent], play(w, () => { w.team.score = 402000; w.team.ended = true; }));
    const file = recordsTestStore(local).load(recordsFileKey);
    expect(file.teams[HOST_RUN]).toMatchObject({owner: 'guest', score: 402000, seats: 3, won: false, ack: ''});
    expect(r.totals().stats).toMatchObject({bestCoop: 402000, bestSolo: 0});
  });
});

describe('co-op guests and tabs', () => {
  it('a guest who reloads and rejoins the same show never counts it twice', () => {
    const local = memoryStorage(), w = recordsTestWorld(2);
    const first = tab(local);
    first.beginRun(asRecordsWorld(w), 1, HOST_RUN);
    first.observe([], play(w, () => { w.players[1]!.stats.kills = 10; }));
    first.flush();
    // The reload: a new page on the same storage, the host still has the guest's run counters.
    const again = tab(local);
    again.beginRun(asRecordsWorld(w), 1, HOST_RUN);
    again.observe([], play(w, () => { w.players[1]!.stats.kills = 15; }));
    again.flush();
    expect(again.totals().stats).toMatchObject({runs: 1, kills: 15});
  });

  it('a host and a guest playing one show in two tabs of one browser each count only their own player', () => {
    const local = memoryStorage(), host = tab(local, null, 'host'), guest = tab(local, null, 'guest');
    const hw = recordsTestWorld(2), gw = recordsTestWorld(2);
    host.beginRun(asRecordsWorld(hw), 0, HOST_RUN);
    guest.beginRun(asRecordsWorld(gw), 1, HOST_RUN);
    const kills = (w: RecordsTestWorld) => { w.players[0]!.stats.kills = 30; w.players[1]!.stats.kills = 8; };
    host.observe([], play(hw, kills)); host.flush();
    guest.observe([], play(gw, kills)); guest.flush();
    host.observe([], play(hw, () => { hw.players[0]!.stats.kills = 31; })); host.flush();
    guest.observe([], play(gw, () => { gw.players[1]!.stats.kills = 9; })); guest.flush();
    host.onStorage(recordsFileKey.name);
    expect(host.totals().stats).toMatchObject({runs: 2, kills: 40});
  });

  it('two tabs writing at once never lose each other\'s progress', () => {
    const local = memoryStorage(), a = tab(local, null, 'a'), b = tab(local, null, 'bb');
    const wa = recordsTestWorld(), wb = recordsTestWorld();
    a.beginRun(asRecordsWorld(wa), 0);
    b.beginRun(asRecordsWorld(wb), 0);
    a.observe([], play(wa, () => { wa.players[0]!.stats.kills = 7; }));
    b.observe([], play(wb, () => { wb.players[0]!.stats.kills = 5; }));
    a.flush(); b.flush(); a.flush();
    expect(a.totals().stats).toMatchObject({runs: 2, kills: 12});
    b.onStorage(recordsFileKey.name);
    expect(b.totals().stats.kills).toBe(12);
  });

  it('with Web Locks a later session reuses this browser\'s stream instead of adding one', async () => {
    const local = memoryStorage(), locks = new RecordsTestLocks();
    const one = tab(local, locks, 'one');
    one.beginRun(asRecordsWorld(recordsTestWorld()), 0);
    await flush();
    one.flush();
    locks.tab('one').close();
    const two = tab(local, locks, 'two');
    two.beginRun(asRecordsWorld(recordsTestWorld()), 0);
    await flush();
    two.flush();
    expect(Object.keys(recordsTestStore(local).load(recordsFileKey).rows)).toHaveLength(1);
    expect(two.totals().stats.runs).toBe(2);
  });
});

describe('storage trouble', () => {
  it('never overwrites an unreadable records file, and can start fresh with a backup', () => {
    const local = memoryStorage({[recordsFileKey.name]: '{"v":1,"data":{"rows":'}), r: Records = tab(local);
    r.beginRun(asRecordsWorld(recordsTestWorld()), 0);
    r.flush();
    expect(local.getItem(recordsFileKey.name)).toBe('{"v":1,"data":{"rows":');
    expect(r.totals().stats.runs).toBe(1); // still counted for this page
    expect(r.screen('title', false).save).toMatchObject({storage: 'unreadable', startFresh: true, error: true});
    expect(r.startFresh()).toBe(true);
    expect(local.getItem(`${recordsFileKey.name}.unreadable`)).toBe('{"v":1,"data":{"rows":');
    expect(recordsTestStore(local).load(recordsFileKey).rows).not.toEqual({});
  });

  it('saves a running show every 5 seconds of wall time', () => {
    const local = memoryStorage(), r = tab(local), w = recordsTestWorld();
    r.beginRun(asRecordsWorld(w), 0);
    r.observe([], play(w, () => { w.players[0]!.stats.kills = 3; }));
    r.tick(4000);
    expect(tab(local).totals().stats.kills).toBe(0);
    r.tick(5000);
    expect(tab(local).totals().stats.kills).toBe(3);
  });
});

describe('record ids', () => {
  it('makes version-4 UUIDs even where crypto.randomUUID is missing (plain http pages)', () => {
    const fill = <T extends ArrayBufferView>(b: T) => { new Uint8Array(b.buffer).fill(255); return b; };
    const id = randomRecordId({getRandomValues: fill} as unknown as Crypto);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(randomRecordId()).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('an untouched browser', () => {
  it('writes no records file until there is something to keep', () => {
    const local = memoryStorage(), r = tab(local);
    r.flush();
    r.tick(60_000);
    expect(local.getItem(recordsFileKey.name)).toBeNull();
    expect(r.screen('title', false).hero[0]).toEqual({label: 'TIME ALIVE', value: '0m 0s'});
  });
});

describe('records saved while signed in (online records ended in November 2026)', () => {
  it('count as this device\'s player, with team shows and open runs', () => {
    const local = memoryStorage(), account = '5b0c6f1e-2a44-4c1b-9d3e-7f2a1c0b9e88';
    const row = '11111111-2222-4333-8444-555555555555';
    local.setItem(recordsFileKey.name, JSON.stringify({v: 1, data: {seq: 3,
      rows: {[row]: {owner: account, local: false, progress: {stats: {kills: 7, runs: 2, bestCoop: 4000}}}},
      teams: {[HOST_RUN]: {owner: account, score: 4000, seats: 2, won: false, seq: 2, ack: 'x'}},
      runs: {}, kept: {}}}));
    const r = tab(local);
    expect(r.totals().stats).toMatchObject({kills: 7, runs: 2, bestCoop: 4000});
    expect(r.pass(0).state).toBe('SAVED IN THIS BROWSER');
  });
});
