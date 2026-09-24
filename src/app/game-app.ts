// The app: owns the World, runs the frame loop, switches modes, routes input (menus first), turns device input into
// quantized input frames with the camera, and hands each step's events to audio, render, the UI and records.
import {aimFromVector, NEUTRAL_INPUT, quantizeAim, quantizeAxis, type InputFrame} from '../core/core-api.ts';
import {createAudio, type GameAudio} from '../audio/audio-api.ts';
import {InputDevices, type RawInput, type UiAction} from '../input/input-api.ts';
import {browserStore, settingsKey, type Settings, type Store} from '../persistence/persistence-api.ts';
import {createRenderer, makeRoomViewRegistry, type Renderer, type RoomView} from '../render/render-api.ts';
import {demoConfig, makeRoomRegistry, newRunWorld, routeConfig, step, type AnyRoomSim, type Command, type PerkId,
  type RoomRegistry, type SimEvent, type StepContext, type World, SIM_TUNING} from '../sim/sim-api.ts';
import {buildTuningTable, type TuningDecl} from '../tuning/tuning-api.ts';
import {createUi, type AppMode, type Ui, type UiActions} from '../ui/ui-api.ts';
import {createFrameLoop, type FrameLoop} from './frame-loop.ts';
import {Viewport} from './viewport.ts';

export interface AppDeps {
  doc: Document;
  win: Window;
  rooms: readonly AnyRoomSim[];
  views: readonly RoomView[];
  tuning: readonly TuningDecl[];     // the plug-in rooms' declarations (the simulation's own are added here)
  seed?: () => number;
}

export class GameApp {
  readonly rooms: RoomRegistry;
  readonly store: Store;
  readonly renderer: Renderer;
  readonly input: InputDevices;
  readonly audio: GameAudio;
  readonly ui: Ui;
  readonly loop: FrameLoop;
  readonly viewport: Viewport;
  settings: Settings;
  world: World | null = null;
  ctx: StepContext;
  mode: AppMode = 'title';
  localPid = 0;
  commands: Command[] = [];
  events: SimEvent[] = [];
  private hudClock = 0;
  private readonly deps: AppDeps;

  constructor(deps: AppDeps) {
    this.deps = deps;
    const doc = deps.doc, canvas = doc.getElementById('game') as HTMLCanvasElement;
    this.rooms = makeRoomRegistry(deps.rooms);
    this.store = browserStore();
    const reduced = deps.win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.settings = this.store.load(settingsKey(reduced));
    this.ctx = {tuning: buildTuningTable([...SIM_TUNING, ...deps.tuning]), rooms: this.rooms};
    this.renderer = createRenderer(canvas, makeRoomViewRegistry(deps.views));
    this.input = new InputDevices(canvas, deps.win);
    this.audio = createAudio('assets/');
    this.audio.setVolumes(this.settings);
    this.ui = createUi({doc, actions: this.actions(), view: {
      settings: () => this.settings, world: () => this.world, localPid: () => this.localPid, mode: () => this.mode,
      rooms: this.rooms, tuning: () => this.ctx.tuning, touch: () => this.input.touchUsed}});
    this.viewport = new Viewport(deps.win, doc, (w, h, dpr, safe) => this.renderer.resize(w, h, dpr, safe));
    this.input.onAction((a, e) => this.route(a, e));
    this.loop = createFrameLoop({
      frame: () => this.input.poll(), speed: () => 1, step: () => this.step(),
      draw: dt => this.draw(dt), crash: error => this.crash(error),
    });
  }

  start(): void {
    this.viewport.start();
    this.toTitle();
    this.loop.start();
    this.deps.win.addEventListener('pagehide', () => this.audio.stopAll());
    this.deps.doc.addEventListener('visibilitychange', () => {
      if (this.deps.doc.hidden && this.mode === 'play') this.pause();
    });
  }

  setMode(mode: AppMode): void {
    this.mode = mode;
    this.ui.setMode(mode);
    this.input.setPlaying(mode === 'play');
    this.audio.music(mode === 'play');
  }

  newWorld(world: World): void {
    this.world = world;
    this.ctx = {tuning: this.ctx.tuning, rooms: this.rooms};
    this.commands = [];
    this.renderer.clearEffects();
  }

  toTitle(): void {
    this.newWorld(newRunWorld(demoConfig(), this.seed()));
    this.setMode('title');
    this.ui.open('title');
  }

  startRoute(perk: string): void {
    this.newWorld(newRunWorld(routeConfig([{name: 'P1', perk: perk as PerkId}]), this.seed()));
    this.ui.close();
    this.setMode('play');
  }

  pause(): void { if (this.mode === 'play') { this.setMode('paused'); this.ui.open('pause'); } }
  resume(): void { if (this.mode === 'paused') { this.ui.close(); this.setMode('play'); } }

  private seed(): number { return this.deps.seed ? this.deps.seed() : (Math.random() * 2 ** 32) >>> 0; }

  // The one input router: menus take keys first, then the app's shortcuts.
  private route(action: UiAction, _event?: KeyboardEvent): boolean {
    if (this.ui.handle(action)) return true;
    if (action === 'camera' && this.mode === 'play') { this.renderer.camera.toggle(); return true; }
    if (action === 'fullscreen') { this.toggleFullscreen(); return true; }
    return false;
  }

  // Device input to a quantized frame, in world directions (the camera may be turned).
  frameFromInput(raw: RawInput, p: {x: number; y: number; aim: number}): InputFrame {
    const cam = this.renderer.camera, move = cam.worldVector(raw.move.x, raw.move.y);
    let aim = quantizeAim(p.aim);
    if (raw.pointer) {
      const at = cam.screenToWorld(raw.pointer.x, raw.pointer.y);
      aim = aimFromVector(at.x - p.x, at.y - p.y);
    } else if (raw.aimAngle !== null) aim = quantizeAim(raw.aimAngle - cam.view.rotation);
    return {mx: quantizeAxis(move.x), my: quantizeAxis(move.y), aim, fire: raw.fire, action: raw.action,
      exit: raw.exit, room: raw.room, extra: 0, auto: raw.touchAuto};
  }

  // Run n steps now, whatever the mode (tests and Dev Mode's frame stepping).
  advance(n: number): void { for (let i = 0; i < n; i++) this.step(true); }

  private step(force = false): void {
    const w = this.world;
    if (!w || (!force && this.mode !== 'play' && this.mode !== 'title')) return;
    const me = w.players[this.localPid];
    const frame = this.mode === 'play' && me ? this.frameFromInput(this.input.read(), me) : NEUTRAL_INPUT;
    const frames = w.players.map((_, i) => (i === this.localPid ? frame : NEUTRAL_INPUT));
    const events = step(w, frames, this.commands.splice(0), this.ctx);
    this.dispatch(events);
  }

  private dispatch(events: SimEvent[]): void {
    if (!events.length) return;
    this.renderer.onEvents(events, this.world);
    this.audio.onEvents(events, this.localPid);
    this.ui.onEvents(events, this.world);
    for (const e of events) if (e.k === 'run' && e.what === 'ended') this.ended();
  }

  private ended(): void {
    const w = this.world;
    if (w?.config.kind === 'route' && w.team.score > this.settings.best) this.setSettings({best: w.team.score});
    this.setMode('ended');
    this.ui.open('results');
  }

  private draw(dt: number): void {
    const s = this.input.sticks();
    this.renderer.draw(this.world, this.localPid, dt, performance.now(), {effects: this.settings.effects,
      glow: this.settings.glow, damageNumbers: this.world?.config.kind === 'practice', touchSticks: s});
    this.hudClock += dt;
    if (this.hudClock >= 0.08) { this.hudClock = 0; this.ui.hud(this.world, performance.now()); }
  }

  private crash(error: unknown): void {
    console.error('Game loop error:', error);
    this.setMode('paused');
    this.ui.open('pause');
    this.ui.say('BROADCAST INTERRUPTED. Restart the show to try again.');
  }

  setSettings(patch: Partial<Settings>): void {
    this.settings = {...this.settings, ...patch};
    this.store.save(settingsKey(false), this.settings);
    this.audio.setVolumes(this.settings);
    this.input.setTouchAuto(this.settings.touchAuto);
  }

  toggleFullscreen(): void {
    const doc = this.deps.doc;
    if (doc.fullscreenElement) void doc.exitFullscreen().catch(() => undefined);
    else void doc.documentElement.requestFullscreen?.({navigationUI: 'hide'}).catch(() => undefined);
  }

  private actions(): UiActions {
    return {
      openPerks: () => { this.setMode('perks'); this.ui.open('perks'); },
      startRoute: perk => this.startRoute(perk),
      startPractice: () => undefined,
      resume: () => this.resume(), pause: () => this.pause(), toTitle: () => this.toTitle(),
      continueRun: () => { this.commands.push({c: 'continue'}); },
      playAgain: () => { this.setMode('perks'); this.ui.open('perks'); },
      setSettings: patch => this.setSettings(patch),
      toggleSound: () => this.setSettings({muted: !this.settings.muted}),
      toggleFullscreen: () => this.toggleFullscreen(),
      toggleCamera: () => { this.renderer.camera.toggle(); },
      command: c => { this.commands.push(c); },
      roomKey: () => undefined, roomAction: () => undefined,
      openDev: () => undefined, openEditor: () => undefined,
      unlockAudio: () => this.audio.unlock(),
    };
  }
}
