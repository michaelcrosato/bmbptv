// A 52in1 round (AI Hub Session Protocol v1, tools/hub/session-protocol.md). The game opens straight into it: no
// title, menus or prompts. It connects with every online mode it has, builds the round the hub deals and calls
// ready() with no key press; the round holds still until the hub's clock starts play (AIHub.time() >= 0) on every
// device at once. Parallel: every copy plays the same show from the hub's seed with a standard new contestant (plan
// D4), and the score is the winnings, reported about once a second and once when the show ends or the hub calls
// time. Shared world: one show for everyone, run by the host's copy (shared-round.ts). Moments: one short moment of
// the show (moment-round.ts), reported once, cleared or failed, when it ends or at time-up. Pausing, restarting and
// quitting do nothing in a round, and Dev Mode is not offered: the hub starts and ends rounds. At the end the game
// takes no input, makes no sound and keeps its last picture. Outside a session nothing here runs.
import {sessionClient, type AIHubClient, type HubInfo, type HubStats} from '../../aihub/aihub-api.ts';
import {formatMoney, t} from '../../lang/lang-api.ts';
import {routeConfig, runPlayer, type World} from '../../sim/sim-api.ts';
import type {GameApp} from '../game-app.ts';
import {momentTime, momentWon, startMoment} from './moment-round.ts';
import {SharedRound} from './shared-round.ts';

const PROGRESS_MS = 1000;
// Every online mode built, as connect() names them.
export const ONLINE_MODES: readonly string[] = ['parallel', 'shared-world', 'moments'];

// The stats the game already keeps that say how a show went (at most six; the hub shows them with the results).
export function showStats(w: World): HubStats {
  const records = Object.values(w.circuit.records);
  return {
    [t('session.stat.kills')]: w.players.reduce((n, p) => n + p.stats.kills, 0),
    [t('session.stat.rooms')]: records.filter(r => r.cleared).length,
    [t('session.stat.secrets')]: records.filter(r => r.secretVisited).length,
    [t('session.stat.chain')]: w.players.reduce((n, p) => Math.max(n, p.stats.bestChain), 0),
    [t('session.stat.prizes')]: w.team.prizes,
  };
}

export class SessionLink {
  private readonly app: GameApp;
  private client: AIHubClient | null;
  info: HubInfo | null = null;
  private holding = false;     // set up, waiting for the hub's start
  private over = false;        // reported, time is up, or the round ended: the game takes no more input
  private nextProgress = 0;
  private shared: SharedRound | null = null;
  private moment: string | null = null;  // the moment this round plays, in a round of moments

  constructor(app: GameApp) {
    this.app = app;
    this.client = sessionClient(app.deps.win);
  }

  active(): boolean { return this.client?.active === true; }
  // The simulation holds still before the start and after the end.
  holds(): boolean { return this.active() && (this.holding || this.over); }

  async begin(): Promise<void> {
    const c = this.client;
    if (!c) return;
    c.on('time-up', () => this.timeUp());
    c.on('end', () => this.stop());
    const info = await c.connect({mode: [...ONLINE_MODES], seats: [1, 4]});
    if (!info) { this.client = null; this.app.toTitle(); return; }   // no hub after all: the game on its own
    this.info = info;
    this.holding = true;
    if (info.mode === 'shared-world') this.shared = new SharedRound(this.app, c, info);
    else if (info.mode === 'moments') this.moment = startMoment(this.app, c, info);
    else this.parallel(info);
    c.ready();
  }

  frame(now: number): void {
    const c = this.client;
    if (!c || !this.info) return;
    if (this.holding && c.time() >= 0) this.holding = false;
    if (this.shared) { if (!this.over) this.shared.frame(this.holding); return; }
    const w = this.app.world;
    // A moment reports only its result (progress is for parallel rounds).
    if (!w || this.moment !== null || this.holding || this.over || now < this.nextProgress) return;
    this.nextProgress = now + PROGRESS_MS;
    c.progress({score: w.team.score, label: t('session.progress', {room: t(`room.${w.circuit.current}.short`),
      money: formatMoney(w.team.score)})});
  }

  // The show is over (the contestant or the team is out, or beat The House), or the moment is cleared or failed: the
  // hub shows the results, not the game. In a shared world the host reports for everyone; a guest only stops.
  ended(): boolean {
    if (!this.active() || !this.info) return false;
    if (this.shared) { this.over = true; this.shared.finish(this.app.world?.team.win === true); }
    else this.report();
    return true;
  }

  private parallel(info: HubInfo): void {
    const me = info.players.find(p => p.id === info.me);
    this.app.startRun({...routeConfig([runPlayer(me?.name ?? 'P1')]), records: false}, info.seed >>> 0);
  }

  // The hub calls time: the result so far, at once (the hub waits graceMs for it).
  private timeUp(): void {
    if (!this.shared) { this.report(); return; }
    this.over = true;
    this.shared.finish(false);
  }

  // The result, once. A moment's says whether it was cleared and when; then it stops where it is, taking no input.
  private report(): void {
    const c = this.client, w = this.app.world;
    if (!c || !w || this.over) return;
    this.over = true;
    if (this.moment === null) { c.result({score: w.team.score, stats: showStats(w)}); return; }
    c.result({won: momentWon(w, this.moment), time: momentTime(c)});
    this.app.input.setPlaying(false);
  }

  // The round's last message: no more input, sound or messages; the picture stays.
  private stop(): void {
    this.over = true;
    this.shared?.stop();
    this.app.input.setPlaying(false);
    this.app.audio.stopAll();
  }
}
