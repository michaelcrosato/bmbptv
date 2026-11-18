// A 52in1 round of moments (plan 4.6; tools/hub/session-protocol.md, *Moments*): the moment the welcome names
// (info.moment), set up from AIHub.rng(info.moment) the same on every copy, with a standard new contestant under the
// hub's name (plan D4). Its set-up step runs at once, so 52in1's countdown shows it waiting, still; play begins with
// the hub's clock. The simulation judges it (sim/moments/), and session-link.ts reports it once: when the run ends,
// cleared or failed, or at time-up, cleared only when its goal was to last.
import type {AIHubClient, HubInfo} from '../../aihub/aihub-api.ts';
import {momentConfig, momentLasts, type World} from '../../sim/sim-api.ts';
import type {GameApp} from '../game-app.ts';

// The moment's seed: the first number of its own stream, the same on every copy whenever it is drawn.
export function momentRunSeed(c: AIHubClient, id: string): number {
  return Math.floor(c.rng(id)() * 4294967296) >>> 0;
}

// Start the moment and run its set-up step. Returns the moment's id (the first moment's for an id the game lacks).
export function startMoment(app: GameApp, c: AIHubClient, info: HubInfo): string {
  const me = info.players.find(p => p.id === info.me);
  const config = momentConfig(info.moment ?? '', me?.name ?? 'P1');
  app.startRun(config, momentRunSeed(c, config.moment));
  app.advance(1);
  return config.moment;
}

// Whether the moment counts as cleared: the run's verdict once it has ended; at time-up, whether lasting clears it.
export function momentWon(w: World | null, id: string): boolean {
  if (w?.team.ended) return w.team.win;
  return momentLasts(id) && !!w?.players.some(p => p.connected && p.hp > 0);
}

// The result's time: AIHub.time() as the moment ends, in whole milliseconds since play began.
export function momentTime(c: AIHubClient): number {
  const t = c.time();
  return Number.isFinite(t) ? Math.max(0, Math.round(t)) : 0;
}
