// A 52in1 round in a shared world (plan 4.7; tools/hub/session-protocol.md, *Shared world*): one show for every
// player, run by the host's copy over the hub's channel (net's HubTransport, decision 0019). The host's copy seats
// every player the hub dealt, each a standard new contestant (plan D4) under the hub's name and in the hub's seat
// colour, and starts the show once everyone is seated or play begins; a server (AIHub.server) runs it with no
// player, camera, input or HUD of its own. Guests send what their player does and draw the host's show. The host
// reports once, for everyone together (co-op): on a win, a defeat or time-up.
import type {AIHubClient, HubInfo, HubStats} from '../../aihub/aihub-api.ts';
import {t} from '../../lang/lang-api.ts';
import type {HubChannel} from '../../net/net-api.ts';
import {routeConfig, type World} from '../../sim/sim-api.ts';
import type {GameApp} from '../game-app.ts';

// The hub's seat colours, P1 to P4 (a colour the hub gives is used when it reads as one).
export const SEAT_COLORS_52IN1: readonly string[] = ['#e8443a', '#3b82f6', '#22c55e', '#f5b700'];
const COLOR = /^#[0-9a-f]{6}$/i;

// Each seat's name and colour, by player id (ids run 0..N-1 in seat order).
export function seatsOf(info: HubInfo): {names: string[]; colors: string[]} {
  const byId = new Map(info.players.map(p => [p.id, p]));
  const count = Math.min(4, Math.max(0, ...info.players.map(p => (Number.isInteger(p.id) ? p.id + 1 : 0))));
  const names: string[] = [], colors: string[] = [];
  for (let id = 0; id < count; id++) {
    const p = byId.get(id), fallback = SEAT_COLORS_52IN1[id] as string;
    names.push(typeof p?.name === 'string' && p.name.trim() ? p.name : `P${id + 1}`);   // lines-ok seat tag
    colors.push(typeof p?.color === 'string' && COLOR.test(p.color) ? p.color : fallback);
  }
  return {names, colors};
}

// What each player did, beside the results (at most six stats, names at most 16 characters).
export function playerStats(w: World, pid: number): HubStats {
  const p = w.players[pid], records = Object.values(w.circuit.records);
  if (!p) return {};
  return {
    [t('session.stat.kills')]: p.stats.kills,
    [t('session.stat.chain')]: p.stats.bestChain,
    [t('session.stat.prizes')]: Object.values(p.stats.prizes).reduce((n, k) => n + k, 0),
    [t('session.stat.rooms')]: records.filter(r => r.cleared).length,
    [t('session.stat.secrets')]: records.filter(r => r.secretVisited).length,
  };
}

// The hub's client as the transport's channel.
export function hubChannel(c: AIHubClient): HubChannel {
  return {send: (data, o) => c.send(data, o), onMessage: fn => c.on('message', fn), onLeave: fn => c.on('leave', e =>
    fn(e.id))};
}

export class SharedRound {
  private readonly app: GameApp;
  private readonly client: AIHubClient;
  private readonly info: HubInfo;
  private readonly ids: number[];
  private started = false;
  private finished = false;

  constructor(app: GameApp, client: AIHubClient, info: HubInfo) {
    this.app = app;
    this.client = client;
    this.info = info;
    const {names, colors} = seatsOf(info), seat = {me: info.me, host: info.host, limits: info.limits};
    this.ids = names.map((_, id) => id);
    app.coop.seatColors(colors);
    if (info.isHost) app.coop.hostRound(hubChannel(client), seat, names, info.server ? -1 : info.me);
    else app.coop.joinRound(hubChannel(client), seat, names[info.me] ?? '');
  }

  // Each frame. The host starts the show when every guest is seated, or when play begins (the rest join as they
  // arrive); the World holds still until then on every copy.
  frame(holding: boolean): void {
    if (!this.info.isHost || this.started || (holding && !this.app.coop.seatedAll())) return;
    this.started = this.app.coop.startRound(players =>
      this.app.startRun({...routeConfig(players, true), records: false}, this.info.seed >>> 0));
  }

  // The host's one report: everyone in one place, whether the team made it, each player's winnings and stats.
  finish(won: boolean): void {
    if (!this.info.isHost || this.finished) return;
    this.finished = true;
    const w = this.app.world && this.app.world.config.kind === 'route' ? this.app.world : null;
    const scores: Record<number, number> = {}, stats: Record<number, HubStats> = {};
    for (const id of this.ids) {
      const p = w?.players[id];
      if (!w || !p) continue;
      scores[id] = p.stats.cash;
      stats[id] = playerStats(w, id);
    }
    this.client.finish({standings: [this.ids], won, scores, stats});
  }

  stop(): void { this.app.coop.stopRound(); }
}
