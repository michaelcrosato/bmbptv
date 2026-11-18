// Online co-op joins the app here: it registers the waiting screen, fills the HUD's team strip and revive panel,
// hands the session the host's World and the guest's hooks, and follows a guest's connection with the app's mode
// (play, waiting, results). The game opens no connection of its own: online play goes through 52in1's sessions, whose
// channel carries a round's shared world here (hostRound, joinRound; plan 4.7). A round has no waiting screens.
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {buildId, HubTransport, NetSession, newSeatToken, type GuestScreen, type HubChannel,
  type HubSeat} from '../../net/net-api.ts';
import {lineText, t, upper} from '../../lang/lang-api.ts';
import type {Command, RunPlayer, SimEvent, World} from '../../sim/sim-api.ts';
import {CoopHud, coopWaitScreen, type CoopWaitArgs} from '../../ui/ui-api.ts';
import type {GameApp} from '../game-app.ts';
import type {CoopLink, CoopRole} from '../links.ts';

class AppCoop implements CoopLink {
  private readonly app: GameApp;
  private readonly session: NetSession;
  private readonly hud: CoopHud;
  private hudAt = 0;
  private readonly token = newSeatToken();   // this page's seat token (a reload is a new player)
  private sent = '';                       // the contestant last handed to the session
  private unloading = false;
  private round = false;                   // a 52in1 round's shared world

  constructor(app: GameApp) {
    this.app = app;
    this.session = new NetSession(buildId(app.decls.map(d => [d.key, d.def])), {
      world: () => app.world, music: () => app.audio.musicTime(), ctx: () => app.ctx,
      mode: () => (app.mode === 'play' ? 'play' : app.mode === 'ended' ? 'ended' : 'paused'),
      notice: e => app.dispatch([e]),
      started: (pid, fresh) => this.guestStarted(pid, fresh),
      toLobby: () => this.app.toTitle(),
      seatToken: () => this.token,
      words: lineText,
    });
    app.deps.win.addEventListener('pagehide', () => { this.unloading = true; });
    app.ui.register('waiting', (ctx, arg) => coopWaitScreen(ctx, arg));
    this.hud = new CoopHud(app.deps.doc, app.ui.slot('coopTeam'), app.ui.slot('coopRevive'));
    app.contestants.onChange(() => this.sendContestant());
  }

  // This player's contestant to the session when it changed (another choice in the lobby, a purchase, a perk).
  private sendContestant(): void {
    const me = this.app.contestants.local(), key = JSON.stringify(me);
    if (key === this.sent) return;
    this.sent = key;
    this.session.setContestant(me);
  }

  role(): CoopRole { return this.session.role(); }
  // In a round nobody pauses, a guest included: the pause key does nothing (and no pause menu opens).
  canPause(): boolean { return this.round || this.role() !== 'guest'; }

  hostInputs(): {frames: Record<number, InputFrame>; commands: Command[]} {
    const w = this.app.world, host = this.session.host;
    return host && w ? host.inputs(w) : {frames: {}, commands: []};
  }

  hostAfterStep(world: World, events: readonly SimEvent[]): void { this.session.host?.afterStep(world, events); }

  guestStep(frame: InputFrame): {world: World | null; events: SimEvent[]} {
    const g = this.session.guest;
    if (!g) return {world: this.app.world, events: []};
    for (const c of this.app.commands.splice(0)) g.command(c);
    // A guest's menus are local and the team plays on: its player stands still (keeping its aim) while one is open.
    const out = g.step(this.app.ui.top() ? {...NEUTRAL_INPUT, aim: frame.aim} : frame);
    return {world: out.world ?? this.app.world, events: out.events};
  }

  frame(_dt: number, now: number): void {
    if (now - this.hudAt >= 80) {
      this.hudAt = now;
      const pings = new Map(this.session.state().seats.map(x => [x.pid, x.ping]));
      // A server with no player of its own has no HUD of its own either.
      this.hud.update(this.app.localPid < 0 ? null : this.app.world, this.app.ctx, this.app.localPid, pings);
    }
    // A round's guest shows the host's World as soon as it has one (the round holds still until play begins).
    const latest = this.session.guest?.feed.latest;
    if (this.round && !this.app.world && latest) this.app.world = latest;
    const s = this.round ? null : this.session.screen(now);
    if (s) this.follow(s);
    const music = this.app.mode === 'play' ? this.session.musicSeek(now, this.app.audio.musicTime()) : null;
    if (music !== null) this.app.audio.seekMusic(music);
  }

  // Back to the title, or the page is closing: a host ends the show for everyone; a guest leaves its seat, except
  // when the page closes (a reload takes the same seat back with this tab's token).
  close(): void {
    this.session.end(!this.unloading);
    this.app.localPid = 0;
  }

  hostRound(channel: HubChannel, seat: HubSeat, names: readonly string[], own: number): void {
    this.round = true;
    this.app.localPid = own;
    this.session.hostRound(new HubTransport(channel, seat), names, own);
  }

  joinRound(channel: HubChannel, seat: HubSeat, name: string): void {
    this.round = true;
    this.app.world = null;
    this.session.joinRound(new HubTransport(channel, seat), name);
  }

  seatedAll(): boolean { return this.session.seatedAll(); }
  startRound(launch: (players: RunPlayer[]) => void): boolean { return this.session.startRound(launch); }

  seatColors(colors: readonly string[] | null): void {
    this.hud.useColors(colors);
    this.app.renderer.seatColors(colors);
  }

  // The session ends quietly (its last words go nowhere: the hub ended the round); the World drawn stays.
  stopRound(): void { this.session.end(false); }

  toLobby(): boolean {
    const host = this.session.host;
    if (host?.running) {
      host.toLobby();
      this.app.toTitle();
      return true;
    }
    if (this.role() !== 'guest') return false;
    // Only the host restarts the show: a guest's restart (after a crash) goes back to the live game.
    this.app.ui.close();
    this.app.setMode('play');
    return true;
  }

  // A guest's screen follows the connection: play, the waiting screen, or the results the run-ended event opens. The
  // guest's own menu stays in front (its player stands still meanwhile); the waiting screen shows when it closes.
  private follow(s: GuestScreen): void {
    const app = this.app, mode = app.mode, menu = app.ui.top() !== null;
    if (s.kind === 'wait') {
      if ((mode === 'play' && !menu) || mode === 'ended') {
        app.setMode('waiting');
        app.ui.open('waiting', this.waitArgs());
      }
    } else if (mode === 'waiting' || (mode === 'ended' && s.kind === 'play')) {
      app.ui.close();
      app.setMode('play');
    } else if (s.kind === 'ended' && mode === 'play' && !menu && app.world?.team.ended) {
      app.setMode('ended');         // rejoined after the show ended: the results the run-ended event would open
      app.ui.open('results');
    }
  }

  private waitArgs(): CoopWaitArgs {
    return {
      read: () => {
        const s = this.session.screen();
        return s?.kind === 'wait' ? {title: upper(lineText(s.title)), text: lineText(s.text), rejoin: s.rejoin} :
          {title: upper(t('coop.wait.eyebrow')), text: '', rejoin: false};
      },
      rejoin: () => this.session.guest?.rejoin(),
      leave: () => this.app.toTitle(),
    };
  }

  private guestStarted(pid: number, fresh: boolean): void {
    const app = this.app;
    app.localPid = pid;
    if (fresh) {
      app.renderer.clearEffects();
      app.commands.length = 0;
      app.world = null;
    }
    app.ui.close();
    app.setMode('play');
  }
}

export function createCoopLink(app: GameApp): CoopLink { return new AppCoop(app); }
