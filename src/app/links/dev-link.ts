// Dev Mode joins the app here. F8 loads the panel on demand (a separate bundle), F9 pauses and steps frames, the speed
// control scales the frame loop, and every local run is recorded as a session (Dev Mode's "save session").
import type {InputFrame} from '../../core/core-api.ts';
import type {DevHost, DevMode} from '../../dev/dev-api.ts';
import {lineText} from '../../lang/lang-api.ts';
import {makeDevRun, SessionRecorder, type Command, type RunConfig, type Session, type SimEvent,
  type World} from '../../sim/sim-api.ts';
import {buildId} from '../../net/net-api.ts';
import type {GameApp} from '../game-app.ts';
import type {DevLink} from '../links.ts';

export function createDevLink(app: GameApp): DevLink { return new AppDevLink(app); }

class AppDevLink implements DevLink {
  private readonly app: GameApp;
  private mode: DevMode | null = null;
  private loading: Promise<DevMode | null> | null = null;
  private recorder: SessionRecorder | null = null;
  private notices: string[] | null = null;
  private fps = 60;
  private stepMs = 0;
  private build = '';                        // the same build id co-op compares (sessions name the build)
  private ownStart = false;                  // Dev Mode itself is starting this run (it sends its own commands)

  constructor(app: GameApp) { this.app = app; }

  active(): boolean { return this.app.world?.config.kind === 'dev' && this.app.coop.role() === 'solo'; }
  speed(): number { return this.mode?.speed() ?? 1; }
  paused(): boolean { return this.mode?.paused() ?? false; }
  damageNumbers(): boolean { return this.mode ? this.mode.damageNumbers() : this.active(); }

  handle(action: 'dev' | 'devStep' | 'diagnostics'): boolean {
    if (this.app.session.active()) return true;          // a 52in1 round offers no Dev Mode: the keys do nothing
    if (action === 'dev') { void this.load().then(m => m?.toggle()); return true; }
    if (!this.mode) return false;
    return action === 'devStep' ? this.mode.stepKey() : this.mode.diagnosticsKey();
  }

  frame(dt: number): void {
    if (dt > 0) this.fps += (1 / dt - this.fps) * 0.1;
    this.mode?.frame(dt);
  }

  close(): void { this.mode?.dispose(); }

  runStarted(config: RunConfig, seed: number): void {
    this.build ||= buildId(this.app.decls.map(d => [d.key, d.def]));
    this.recorder = config.kind === 'demo' ? null :
      new SessionRecorder({build: this.build, seed, config, tuning: this.app.ctx.tuning});
    // A test started again from the pause menu or the results: once the app has set the new run up (it clears the
    // command queue after this call), its first step gets the test's loadout and boosts again.
    if (config.kind !== 'dev' || this.ownStart || !this.mode) return;
    const commands = this.mode.restartCommands(config), w = this.app.world;
    queueMicrotask(() => { if (this.app.world === w) this.app.commands.push(...commands); });
  }

  afterStep(w: World, frames: readonly InputFrame[], commands: readonly Command[], events: readonly SimEvent[],
    ms: number): void {
    this.recorder?.record(frames, commands, w);
    this.stepMs += (ms - this.stepMs) * 0.1;
    if (this.notices) for (const e of events) if (e.k === 'notice') this.notices.push(lineText(e.text));
  }

  session(): Session | null { return this.recorder?.session() ?? null; }
  recording(): boolean { return this.recorder !== null; }

  private load(): Promise<DevMode | null> {
    this.loading ??= import('../../dev/dev-api.ts').then(api => (this.mode = api.createDevMode(this.host())), error => {
      console.error('Dev Mode failed to load:', error);
      this.app.ui.say('Dev Mode could not load. Reload the page to try again.');
      this.loading = null;
      return null;
    });
    return this.loading;
  }

  private host(): DevHost {
    const app = this.app, cam = app.renderer.camera;
    return {
      doc: app.deps.doc, win: app.deps.win, decls: app.decls, rooms: app.rooms, store: app.store,
      world: () => app.world, mode: () => app.mode, setMode: m => app.setMode(m), tuning: () => app.ctx.tuning,
      screen: () => app.ui.top(), showScreen: id => { if (id) app.ui.open(id); else app.ui.close(); },
      solo: () => app.coop.role() === 'solo' && !app.world?.config.online,
      startRun: (config, tuning, commands) => {
        app.ctx.tuning = tuning;
        this.ownStart = true;
        try { app.startRun(config); } finally { this.ownStart = false; }
        app.commands.push(...commands);
      },
      makeTest: () => {
        const w = app.world, was = w?.config.kind;
        if (!w || app.coop.role() !== 'solo' || !makeDevRun(w)) return false;
        if (was !== 'dev') this.recorder?.markTest();
        return true;
      },
      command: c => { app.commands.push(c); },
      advance: n => {
        this.notices = [];
        app.advance(n);
        const out = this.notices;
        this.notices = null;
        return out;
      },
      toTitle: () => app.toTitle(), openEditor: () => app.editor.open(),
      clearEffects: () => app.renderer.clearEffects(),
      canvas: () => app.deps.doc.getElementById('game') as HTMLCanvasElement,
      toScreen: (x, y) => cam.worldToScreen(x, y), viewScale: () => cam.view.scale,
      perf: () => ({fps: this.fps, stepMs: this.stepMs}), session: () => this.session(),
    };
  }
}
