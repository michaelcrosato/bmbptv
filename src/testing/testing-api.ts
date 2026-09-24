// The test API, loaded only by the test build (main-test.ts): Playwright drives and inspects the game through
// window.__bmbp. Never shipped in the main bundle.
import type {GameApp} from '../app/app-api.ts';
import {practiceConfig, routeConfig, type PerkId, type RunConfig} from '../app/app-api.ts';
import {checkSession, endRun, makeSim, replaySession, type BoostId, type ReplayReport,
  type Sim} from '../sim/sim-api.ts';
import {botFrame} from './bot.ts';

export interface TestSummary {
  mode: string; room: string; phase: string; tick: number; enemies: number; score: number;
  lives: number[]; ended: boolean;
}

export interface TestApi {
  mode(): string;
  world(): unknown;
  summary(): TestSummary | null;
  startRoute(perk?: string): void;
  startPractice(room: string, loadout?: string): void;
  startRun(config: RunConfig, seed?: number): void;
  bot(on: boolean): void;
  steps(n: number): void;
  rooms(): string[];
  devSession(): unknown;                        // the current run's session recording (Dev Mode's "save session")
  tuning(): Record<string, unknown>;            // the running tuning table's changed values
  replaySession(data: unknown): ReplayReport | {ok: false; errors: string[]}; // check and replay it in this build
  ui: UiTestApi;                                // UI browser tests: states that are slow to reach by playing
  coop: CoopTestApi;                            // co-op browser tests (on the host's World)
}

// UI browser tests: end the run, lay out a gift choice, switch touch mode, as if the game had got there.
export interface UiTestApi { endRun(won: boolean): void; offerGifts(): void; touch(on: boolean): void }
const TEST_GIFTS: [BoostId, number][] = [['damage', 1], ['rate', 3], ['luck', 5]];

function uiTestApi(app: GameApp): UiTestApi {
  const act = (fn: (s: Sim) => void) => {
    if (!app.world) return;
    const s = makeSim(app.world, app.ctx.tuning, app.rooms);
    fn(s);
    app.dispatch(s.events);
  };
  return {
    endRun: won => act(s => endRun(s, won)),
    offerGifts: () => act(s => {
      const w = s.w;
      w.phase = 'intermission';
      w.team.giftT = 10;
      w.team.gifts = TEST_GIFTS.map(([boost, tier], i) => ({id: 9000 + i, owner: app.localPid, boost, tier,
        x: 329 + i * 151, y: 280, sponsor: 'TEST', taken: false}));
    }),
    touch: on => { app.input.touchUsed = on; },
  };
}

// Co-op: set a player's lives; with 0, the player is out, for outFor seconds of play (30 unlock a spare-life claim).
export interface CoopTestApi { setLives(pid: number, lives: number, outFor?: number): void }
function coopTestApi(app: GameApp): CoopTestApi {
  return {setLives: (pid, lives, outFor = 0) => {
    const w = app.world, p = w?.players[pid];
    if (!w || !p) return;
    if (lives > 0) { p.lives = lives; return; }
    w.t = Math.max(w.t, outFor);                 // the run clock only times claims and enemy sway
    Object.assign(p, {lives: 0, deadT: 0, vehicle: null, outSince: w.t - outFor});
  }};
}

export function installTestApi(app: GameApp, win: Window): void {
  const api: TestApi = {
    mode: () => app.mode,
    world: () => JSON.parse(JSON.stringify(app.world)),
    summary: () => {
      const w = app.world;
      if (!w) return null;
      return {mode: app.mode, room: w.circuit.current, phase: w.phase, tick: w.tick, enemies: w.enemies.length,
        score: w.team.score, lives: w.players.map(p => p.lives), ended: w.team.ended};
    },
    startRoute: (perk = 'A') => app.startRun(routeConfig([{name: 'P1', perk: perk as PerkId}])),
    startPractice: (room, loadout = '') => app.startRun(practiceConfig(room, 'P1', 5, 'blaster', loadout)),
    startRun: (config, seed) => app.startRun(config, seed),
    bot: on => { app.inputOverride = on ? (w, pid) => botFrame(w, pid) : null; },
    steps: n => app.advance(n),
    rooms: () => app.rooms.all().map(r => r.id),
    devSession: () => app.dev.session?.() ?? null,
    tuning: () => ({...app.ctx.tuning.values}),
    replaySession: data => {
      const got = checkSession(data);
      return got.ok ? replaySession(got.session, app.decls, app.rooms) : got;
    },
    ui: uiTestApi(app),
    coop: coopTestApi(app),
  };
  (win as unknown as {__bmbp: TestApi}).__bmbp = api;
}
