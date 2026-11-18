// A 52in1 round (AI Hub Session Protocol v1, tools/hub/session-protocol.md). The game opens straight into it: no
// title, menus or prompts. It connects, builds the round the hub deals and calls ready() with no key press; the round
// holds still until the hub's clock starts play (AIHub.time() >= 0) on every device at once. Parallel: every copy
// plays the same show from the hub's seed with a standard new contestant (plan D4), and the score is the winnings,
// reported about once a second and once when the show ends or the hub calls time. Pausing, restarting and quitting
// do nothing in a round: the hub starts and ends rounds. Outside a session nothing here runs.
import {sessionClient, type AIHubClient, type HubInfo, type HubStats} from '../../aihub/aihub-api.ts';
import {formatMoney, t} from '../../lang/lang-api.ts';
import {routeConfig, runPlayer, type World} from '../../sim/sim-api.ts';
import type {GameApp} from '../game-app.ts';

const PROGRESS_MS = 1000;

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
  private over = false;        // reported, or the round ended: the game takes no more input
  private nextProgress = 0;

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
    c.on('time-up', () => this.report());
    c.on('end', () => this.stop());
    const info = await c.connect({mode: ['parallel'], seats: [1, 4]});
    if (!info) { this.client = null; this.app.toTitle(); return; }   // no hub after all: the game on its own
    this.info = info;
    const me = info.players.find(p => p.id === info.me);
    this.holding = true;
    this.app.startRun({...routeConfig([runPlayer(me?.name ?? 'P1')]), records: false}, info.seed >>> 0);
    c.ready();
  }

  frame(now: number): void {
    const c = this.client, w = this.app.world;
    if (!c || !this.info || !w) return;
    if (this.holding && c.time() >= 0) this.holding = false;
    if (this.holding || this.over || now < this.nextProgress) return;
    this.nextProgress = now + PROGRESS_MS;
    c.progress({score: w.team.score, label: t('session.progress', {room: t(`room.${w.circuit.current}.short`),
      money: formatMoney(w.team.score)})});
  }

  // The show is over (the contestant is out, or beat The House): the hub shows the results, not the game.
  ended(): boolean {
    if (!this.active() || !this.info) return false;
    this.report();
    return true;
  }

  private report(): void {
    const c = this.client, w = this.app.world;
    if (!c || !w || this.over) return;
    this.over = true;
    c.result({score: w.team.score, stats: showStats(w)});
  }

  // The round's last message: no more input or sound.
  private stop(): void {
    this.over = true;
    this.app.input.setPlaying(false);
    this.app.audio.stopAll();
  }
}
