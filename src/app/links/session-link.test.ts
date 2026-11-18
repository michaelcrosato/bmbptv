import {describe, expect, it} from 'vitest';
import type {AIHubClient, HubEvents, HubInfo} from '../../aihub/aihub-api.ts';
import {newRunWorld, type RunConfig, type RunPlayer, type World} from '../../sim/sim-api.ts';
import type {GameApp} from '../game-app.ts';
import {SessionLink} from './session-link.ts';
import {SEAT_COLORS} from '../../core/core-api.ts';
import {seatsOf} from './shared-round.ts';

const PLAYERS = [{id: 0, name: 'Red Fox', color: '#e8443a'}, {id: 1, name: 'Blue Otter', color: '#3b82f6'},
  {id: 2, name: '<b>Green</b>', color: 'red;x:1'}];

// 52in1's client, as a round sees it: it records what the game reports, and the test plays the hub's part.
function fakeClient(info: Partial<HubInfo>) {
  const handlers = new Map<string, ((...a: unknown[]) => void)[]>();
  const calls = {connect: [] as unknown[], ready: 0, finish: [] as unknown[], result: [] as unknown[], progress: 0};
  let clock = -Infinity;
  const client = {
    active: true, seeded: false,
    connect: o => { calls.connect.push(o); return Promise.resolve({me: 0, players: PLAYERS, host: 0, isHost: true,
      server: false, mode: 'shared-world', round: 1, limitMs: 60000, play: 'co-op', seed: 77, ...info}); },
    ready: () => { calls.ready++; },
    answer: () => undefined,
    time: () => clock,
    on: (event, fn) => {
      handlers.set(event, [...(handlers.get(event) ?? []), fn as (...a: unknown[]) => void]);
      return () => undefined;
    },
    progress: () => { calls.progress++; },
    result: r => { calls.result.push(r); },
    finish: f => { calls.finish.push(f); },
    send: () => true,
    rng: () => () => 0.5,
    fail: () => undefined,
  } satisfies AIHubClient;
  const emit = <K extends keyof HubEvents>(event: K, ...args: HubEvents[K]) => {
    for (const fn of handlers.get(event) ?? []) fn(...args);
  };
  return {client, calls, emit, setTime: (t: number) => { clock = t; }};
}

// The app's surface a round uses, with the co-op link's round calls written down.
function fakeApp(client: AIHubClient) {
  const log: string[] = [];
  const coop = {
    seated: false,
    hostRound: (_c: unknown, seat: {me: number; host: number}, names: readonly string[], own: number) => {
      log.push(`host ${names.join(',')} own ${own} me ${seat.me}`);
    },
    joinRound: (_c: unknown, seat: {me: number}, name: string) => { log.push(`join ${seat.me} ${name}`); },
    seatedAll: () => coop.seated,
    startRound: (launch: (players: RunPlayer[]) => void) => {
      log.push('start');
      launch(PLAYERS.map(p => ({name: p.name, perks: [], build: null})));
      return true;
    },
    seatColors: (colors: readonly string[] | null) => { log.push(`colors ${colors?.join(',')}`); },
    stopRound: () => { log.push('stop'); },
  };
  const app = {
    deps: {win: {AIHub: client}}, coop, world: null as World | null, playing: true, stopped: false,
    startRun(config: RunConfig, seed: number) { this.world = newRunWorld(config, seed); log.push(`run ${seed}`); },
    toTitle: () => { log.push('title'); },
    input: {setPlaying: (on: boolean) => { app.playing = on; }},
    audio: {stopAll: () => { app.stopped = true; }},
  };
  return {app, log, link: new SessionLink(app as unknown as GameApp)};
}

async function round(info: Partial<HubInfo> = {}) {
  const hub = fakeClient(info), made = fakeApp(hub.client);
  await made.link.begin();
  return {...hub, ...made};
}

describe('a 52in1 round', () => {
  it('connects with every online mode built, for one to four players, and readies with no key press', async () => {
    const r = await round({mode: 'parallel'});
    expect(r.calls.connect).toEqual([{mode: ['parallel', 'shared-world'], seats: [1, 4]}]);
    expect(r.calls.ready).toBe(1);
    expect(r.log).toEqual(['run 77']);
    expect(r.link.holds()).toBe(true);
    r.setTime(0);
    r.link.frame(0);
    expect(r.link.holds()).toBe(false);
  });

  it('parallel: the winnings at time-up, once', async () => {
    const r = await round({mode: 'parallel'});
    r.setTime(10);
    r.link.frame(0);
    r.emit('time-up', {graceMs: 5000});
    r.emit('time-up', {graceMs: 5000});
    expect(r.link.ended()).toBe(true);
    expect(r.calls.result).toHaveLength(1);
    expect(r.calls.finish).toEqual([]);
  });
});

describe('a shared-world round', () => {
  it('the host seats everyone under the hub\'s names and colours, and starts once everyone is seated', async () => {
    const r = await round();
    expect(r.log).toEqual([`colors #e8443a,#3b82f6,${SEAT_COLORS[2]}`,
      'host Red Fox,Blue Otter,<b>Green</b> own 0 me 0']);
    r.link.frame(0);
    expect(r.log).not.toContain('start');           // still waiting for the guests' hellos
    r.app.coop.seated = true;
    r.link.frame(0);
    expect(r.log.slice(-2)).toEqual(['start', 'run 77']);
    expect(r.app.world?.config).toMatchObject({kind: 'route', online: true, records: false});
    expect(r.app.world?.players.map(p => p.name)).toEqual(['Red Fox', 'Blue Otter', '<b>Green</b>']);
    expect(r.link.holds()).toBe(true);              // the World holds still until play begins
    r.setTime(0);
    r.link.frame(0);
    expect(r.link.holds()).toBe(false);
    expect(r.log.filter(x => x === 'start')).toHaveLength(1);
  });

  it('the host starts when play begins even if a guest is missing', async () => {
    const r = await round();
    r.setTime(0);
    r.link.frame(0);
    expect(r.log).toContain('start');
  });

  it('the host reports once, for everyone together: a win, then nothing more', async () => {
    const r = await round();
    r.setTime(0);
    r.link.frame(0);
    r.app.world!.team.win = true;
    r.app.world!.players[1]!.stats.cash = 1200;
    expect(r.link.ended()).toBe(true);
    r.emit('time-up', {graceMs: 5000});
    expect(r.calls.finish).toHaveLength(1);
    expect(r.calls.finish[0]).toMatchObject({standings: [[0, 1, 2]], won: true, scores: {0: 0, 1: 1200, 2: 0}});
    const stats = (r.calls.finish[0] as {stats: Record<number, Record<string, number>>}).stats;
    expect(Object.keys(stats)).toEqual(['0', '1', '2']);
    expect(stats[1]).toMatchObject({'Kills': 0, 'Best chain': 0});
    expect(r.link.holds()).toBe(true);
    expect(r.calls.result).toEqual([]);
  });

  it('at time-up the host reports at once that the team did not make it, even before the show started', async () => {
    const r = await round();
    r.emit('time-up', {graceMs: 5000});
    expect(r.calls.finish).toEqual([{standings: [[0, 1, 2]], won: false, scores: {}, stats: {}}]);
  });

  it('a guest joins the host\'s copy and never reports', async () => {
    const r = await round({me: 1, isHost: false});
    expect(r.log[1]).toBe('join 1 Blue Otter');
    r.setTime(0);
    r.link.frame(0);
    expect(r.log).not.toContain('start');
    expect(r.link.ended()).toBe(true);
    r.emit('time-up', {graceMs: 5000});
    expect(r.calls.finish).toEqual([]);
    expect(r.calls.result).toEqual([]);
    expect(r.link.holds()).toBe(true);
  });

  it('a server hosts with no player of its own', async () => {
    const r = await round({me: 3, host: 3, isHost: true, server: true});
    expect(r.log[1]).toBe('host Red Fox,Blue Otter,<b>Green</b> own -1 me 3');
    r.setTime(0);
    r.link.frame(0);
    r.emit('time-up', {graceMs: 5000});
    expect(r.calls.finish[0]).toMatchObject({standings: [[0, 1, 2]], won: false});
  });

  it('the end stops input, sound and messages, and holds the picture', async () => {
    const r = await round();
    r.setTime(0);
    r.link.frame(0);
    const world = r.app.world;
    r.emit('end', {reason: 'finished', standings: [[0, 1, 2]]});
    expect(r.log).toContain('stop');
    expect([r.app.playing, r.app.stopped, r.link.holds()]).toEqual([false, true, true]);
    r.link.frame(0);
    expect(r.app.world).toBe(world);
  });
});

describe('the seats', () => {
  it('names and colours by player id; a colour that does not read as one is the seat\'s own', () => {
    const s = seatsOf({players: [PLAYERS[1]!, PLAYERS[0]!, PLAYERS[2]!]} as HubInfo);
    expect(s.names).toEqual(['Red Fox', 'Blue Otter', '<b>Green</b>']);
    expect(s.colors).toEqual(['#e8443a', '#3b82f6', '#22c55e']);
  });
});
