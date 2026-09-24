// Online co-op joins the app here: it registers the lobby and waiting screens, fills the HUD's team strip and revive
// panel, hands the session the host's World and the guest's hooks, and follows a guest's connection with the app's
// mode (play, waiting, results). OWNER: the net agent.
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {buildId, NetSession, newSeatToken, presetSettings, type GuestScreen, type NetSettings}
  from '../../net/net-api.ts';
import {coopSessionKey} from '../../persistence/persistence-api.ts';
import {demoConfig, routeConfig, type Command, type SimEvent, type World} from '../../sim/sim-api.ts';
import {CoopHud, coopLobbyScreen, coopWaitScreen, type CoopLobbyControls, type CoopWaitArgs} from '../../ui/ui-api.ts';
import type {GameApp} from '../game-app.ts';
import type {CoopLink, CoopRole} from '../links.ts';

class AppCoop implements CoopLink {
  private readonly app: GameApp;
  private readonly session: NetSession;
  private readonly hud: CoopHud;
  private hudAt = 0;
  private connection: NetSettings;
  private sent = '';                       // the contestant last handed to the session
  private unloading = false;

  constructor(app: GameApp) {
    this.app = app;
    this.connection = presetSettings(app.deps.win);
    this.session = new NetSession(buildId(app.decls.map(d => [d.key, d.def])), {
      world: () => app.world, music: () => app.audio.musicTime(), ctx: () => app.ctx,
      mode: () => (app.mode === 'play' ? 'play' : app.mode === 'ended' ? 'ended' : 'paused'),
      notice: e => app.dispatch([e]),
      started: (pid, fresh) => this.guestStarted(pid, fresh),
      toLobby: () => this.showLobby(),
      seatToken: code => this.seatToken(code),
      pageProtocol: () => app.deps.win.location.protocol,
    });
    app.deps.win.addEventListener('pagehide', () => { this.unloading = true; });
    app.ui.register('coop', ctx => coopLobbyScreen(ctx, this.controls()));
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
  canPause(): boolean { return this.role() !== 'guest'; }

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
      this.hud.update(this.app.world, this.app.ctx, this.app.localPid, pings);
    }
    const s = this.session.screen(now);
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

  toLobby(): boolean {
    const host = this.session.host;
    if (host?.running) {
      host.toLobby();
      this.showLobby();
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
        return s?.kind === 'wait' ? s : {title: 'ONLINE CO-OP', text: '', rejoin: false};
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
      app.audio.stopVoice();
      app.commands.length = 0;
      app.world = null;
    }
    app.ui.close();
    app.setMode('play');
  }

  private showLobby(): void {
    this.app.localPid = 0;
    this.app.startRun(demoConfig());
    this.app.ui.open('title');
    this.app.ui.open('coop', {from: 'title'});
  }

  // This tab's token for a room, kept per tab: the same seat after a reload.
  private seatToken(code: string): string {
    const store = this.app.store, saved = store.load(coopSessionKey);
    const token = saved.tokens[code] ?? newSeatToken(), tokens = {...saved.tokens};
    delete tokens[code];
    store.save(coopSessionKey, {tokens: {...tokens, [code]: token}});
    return token;
  }

  // Host or join as this player's contestant (the lobby offers neither before one is chosen).
  private enter(connection: NetSettings, go: (name: string) => void): void {
    const me = this.app.contestants.local();
    if (!me) return;
    this.connection = connection;
    this.sent = '';
    this.sendContestant();
    go(me.player.name);
  }

  private controls(): CoopLobbyControls {
    const s = this.session, store = this.app.store;
    return {
      state: () => {
        const codes = Object.keys(store.load(coopSessionKey).tokens);
        return {...s.state(), contestant: this.app.contestants.local()?.player.name ?? '',
          lastCode: codes[codes.length - 1] ?? '', connection: this.connection};
      },
      host: connection => this.enter(connection, name => s.hostShow(name, connection)),
      join: (code, connection) => this.enter(connection, name => s.joinShow(code, name, connection)),
      setReady: ready => s.setReady(ready),
      start: () => { s.start((players, cards) => this.app.startRun(routeConfig(players, true, cards))); },
      copyCode: () => s.copyCode(this.app.deps.win.navigator.clipboard),
      leave: () => s.end(true),
    };
  }
}

export function createCoopLink(app: GameApp): CoopLink { return new AppCoop(app); }
