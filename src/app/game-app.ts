// The app: owns the World, runs the frame loop, switches modes, routes input (menus first), turns device input into
// quantized input frames with the camera, and hands each step's events to audio, render, the UI and records.
// Co-op, Dev Mode and the editor join through their link files (links.ts); screens act through ui-actions.ts.
import {aimFromVector, NEUTRAL_INPUT, quantizeAim, quantizeAxis, type InputFrame} from '../core/core-api.ts';
import {createAudio, type GameAudio} from '../audio/audio-api.ts';
import {hubSettings} from '../aihub/aihub-api.ts';
import {fillPage, hasLine, setControlLabel, startLanguage, t, type LanguageInfo,
  type LineBlock} from '../lang/lang-api.ts';
import {InputDevices, type RawInput, type UiAction} from '../input/input-api.ts';
import {browserStore, cameraChoiceKey, forgetRetiredKeys, importLegacySaves, settingsKey, type Settings,
  type Store} from '../persistence/persistence-api.ts';
import {buildShowArt, createRenderer, makeRoomViewRegistry, type Renderer, type RoomView,
  type ShowArt} from '../render/render-api.ts';
import {demoConfig, makeRoomRegistry, makeSim, newRunWorld, SIM_TUNING, step, type AnyRoomSim, type Command,
  type RoomRegistry, type RunConfig, type SimEvent, type StepContext, type World} from '../sim/sim-api.ts';
import {buildTuningTable, type TuningDecl, type TuningTable} from '../tuning/tuning-api.ts';
import {createUi, type AppMode, type Ui} from '../ui/ui-api.ts';
import {ContestantLink} from './contestants/contestant-link.ts';
import {createCoopLink} from './links/coop-link.ts';
import {MusicLink} from './links/music-link.ts';
import {PadLink} from './links/pad-link.ts';
import {behindMenu} from './frame/menu-frame.ts';
import {SessionLink} from './links/session-link.ts';
import {createDevLink} from './links/dev-link.ts';
import {createEditorLink} from './links/editor-link.ts';
import {createFrameLoop, type FrameLoop} from './frame/frame-loop.ts';
import {StepBlend} from './frame/step-blend.ts';
import type {CoopLink, DevLink, EditorLink} from './links.ts';
import {makeUiActions, newUiPresses, withUiPresses} from './links/ui-actions.ts';
import {RecordsLink} from './records/records-link.ts';
import {TogetherLink} from './together/together-link.ts';
import {Viewport} from './viewport.ts';

export interface AppDeps {
  doc: Document;
  win: Window;
  rooms: readonly AnyRoomSim[];
  views: readonly RoomView[];
  tuning: readonly TuningDecl[];     // the plug-in rooms' declarations (the simulation's own are added here)
  lines: LineBlock;                  // every line players read, in English (src/lines.ts)
  seed?: () => number;
}

export class GameApp {
  readonly deps: AppDeps;
  readonly language: LanguageInfo;
  readonly session: SessionLink;      // a 52in1 round, when 52in1 opened the page for one
  private readonly music: MusicLink;
  private readonly pad: PadLink;         // rumble, and a DualSense's light bar, triggers and touchpad in 52in1
  readonly rooms: RoomRegistry;
  readonly decls: readonly TuningDecl[];
  readonly store: Store;
  readonly renderer: Renderer;
  readonly input: InputDevices;
  readonly audio: GameAudio;
  readonly ui: Ui;
  readonly loop: FrameLoop;
  readonly viewport: Viewport;
  readonly coop: CoopLink;
  readonly dev: DevLink;
  readonly editor: EditorLink;
  readonly records: RecordsLink;
  readonly contestants: ContestantLink;
  readonly together: TogetherLink;       // same-screen co-op: PLAY TOGETHER and its shows
  settings: Settings;
  world: World | null = null;
  ctx: StepContext;
  baseTuning: TuningTable;           // the table new runs start from (Dev Mode may change it)
  mode: AppMode = 'title';
  localPid = 0;
  commands: Command[] = [];
  inputOverride: ((w: World, pid: number) => InputFrame) | null = null; // test bots drive the local player
  readonly uiPresses = newUiPresses(); // presses from the UI's buttons, for the local player's next frame
  private hudClock = 0;
  private roomShown = '';
  private readonly blend = new StepBlend(); // drawing between the last two steps

  constructor(deps: AppDeps) {
    this.deps = deps;
    this.language = startLanguage(deps.doc, deps.win, deps.lines);  // before anything draws a word
    const doc = deps.doc, canvas = doc.getElementById('game') as HTMLCanvasElement;
    this.rooms = makeRoomRegistry(deps.rooms);
    this.decls = [...SIM_TUNING, ...deps.tuning];
    this.store = browserStore();
    forgetRetiredKeys(this.store);   // the old online account, sign-in note and co-op seats (plan 1.3)
    const reduced = deps.win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    importLegacySaves(this.store, {reducedMotion: reduced}); // once: the old game's saves, never changed
    this.settings = this.store.load(settingsKey(reduced));
    this.records = new RecordsLink(this.store, deps.win);
    this.contestants = new ContestantLink(this.store);
    this.baseTuning = buildTuningTable(this.decls);
    this.ctx = {tuning: this.baseTuning, rooms: this.rooms};
    this.renderer = createRenderer(canvas, makeRoomViewRegistry(deps.views), this.rooms);
    this.renderer.camera.choice = {...this.store.load(cameraChoiceKey)};
    this.input = new InputDevices(canvas, deps.win);
    setControlLabel(action => this.buttonName(action));
    fillPage(doc);
    this.audio = createAudio();
    this.audio.setVolumes(this.settings);
    this.followHubVolumes(deps.win);
    this.music = new MusicLink(this);
    this.pad = new PadLink(this);
    this.input.setTouchAuto(this.settings.touchAuto);
    let showArt: ShowArt | null = null; // the title's lettering, stage and host: painted once, when first shown
    this.ui = createUi({doc, actions: makeUiActions(this), showArt: () => (showArt ??= buildShowArt()),
      records: this.records.records, view: {
      settings: () => this.settings, world: () => this.world, localPid: () => this.localPid, mode: () => this.mode,
      rooms: this.rooms, tuning: () => this.ctx.tuning, touch: () => this.input.touchUsed,
      canPause: () => this.coop.canPause(), coopRole: () => this.coop.role(), storageOk: () => this.store.ok,
      camera: () => this.renderer.camera.mode(),
      canSaveReplay: () => this.coop.role() !== 'guest' && (this.dev.recording?.() ?? false),
      contestants: () => this.contestants.roster(), lastName: () => this.contestants.lastName(),
      dualsense: () => hubSettings(deps.win)?.dualsense?.connected === true, language: () => this.language,
      localPids: () => this.together.localPids(), pads: () => this.input.padIndices(),
      padStyle: pad => this.input.padStyle(pad), pausedBy: () => this.together.pausedBy()}});
    this.viewport = new Viewport(deps.win, doc, (w, h, dpr, safe) => this.renderer.resize(w, h, dpr, safe));
    this.coop = createCoopLink(this);
    this.together = new TogetherLink(this);
    this.session = new SessionLink(this);
    this.dev = createDevLink(this);
    this.editor = createEditorLink(this);
    this.input.onAction((a, _e, pad) => this.route(a, pad));
    this.loop = createFrameLoop({
      frame: dt => this.frame(dt), speed: () => (this.dev.paused() ? 0 : this.dev.speed()), step: () => this.step(),
      draw: (dt, alpha) => this.draw(dt, alpha), crash: error => this.crash(error),
    });
  }

  start(): void {
    this.viewport.start();
    this.records.start((title, text) => this.ui.toast(title, text));
    if (this.session.active()) void this.session.begin(); else this.toTitle();
    this.loop.start();
    this.deps.win.addEventListener('pagehide', () => { this.audio.stopAll(); this.coop.close(); });
    this.deps.doc.addEventListener('visibilitychange', () => {
      if (this.deps.doc.hidden && this.mode === 'play') this.pause();
    });
  }

  setMode(mode: AppMode): void {
    this.mode = mode;
    this.ui.setMode(mode);
    this.input.setPlaying(mode === 'play');
    // On air: the title and menus, play and the results; a pause or a tool holds the music in its place.
    this.audio.music(mode === 'play' || mode === 'title' || mode === 'menu' || mode === 'contestants' ||
      mode === 'ended');
  }

  // Start any kind of run: route, practice, Dev Mode test, editor test.
  startRun(config: RunConfig, seed = this.seed()): void {
    this.world = newRunWorld(config, seed);
    this.blend.reset();
    this.ctx = {tuning: config.kind === 'dev' ? this.ctx.tuning : this.baseTuning, rooms: this.rooms};
    this.dev.runStarted?.(config, seed);
    this.commands = [];
    this.renderer.clearEffects();
    if (config.kind !== 'demo') this.audio.restartMusic();
    this.ui.close();
    this.setMode(config.kind === 'demo' ? 'title' : 'play');
  }

  toTitle(): void {
    this.coop.close();
    this.together.end();
    this.records.stop();
    this.startRun(demoConfig());
    this.ui.open('title');
  }

  // Inside 52in1 the player's music and effects levels multiply the game's own, again whenever they change.
  // {key:action} in a line names the action on the device the player used last (keys, pad or touch), a pad's by its
  // make unless Settings > Controller picks one. While the touch buttons show (a phone before its first touch too),
  // keys are named by those buttons.
  buttonName(action: string): string {
    const last = this.input.lastDevice(), make = this.settings.buttonPrompts;
    const device = last !== 'pad' && this.input.touchUsed ? 'touch' : last;
    const style = make === 'auto' ? this.input.padStyle() : make;
    if (device === 'pad' && hasLine(`control.${action}.pad_${style}`)) return t(`control.${action}.pad_${style}`);
    return hasLine(`control.${action}.${device}`) ? t(`control.${action}.${device}`) : action;
  }

  private followHubVolumes(win: Window): void {
    const hub = hubSettings(win);
    if (!hub) return;
    const apply = () => this.audio.setHubLevels({music: Number(hub.music ?? 1), effects: Number(hub.effects ?? 1)});
    apply();
    hub.addEventListener('change', apply);
  }

  pause(): void {
    if (this.mode !== 'play' || !this.coop.canPause() || this.session.active()) return;  // a round never pauses
    this.setMode('paused');
    this.ui.open('pause');
  }
  resume(): void { if (this.mode === 'paused') { this.ui.close(); this.setMode('play'); } }

  seed(): number { return this.deps.seed ? this.deps.seed() : (Math.random() * 4294967296) >>> 0; }

  // The one input router: tools and menus take keys first, then the app's shortcuts. pad: the controller that sent the
  // action (same-screen co-op tells its players apart by it, and may set it aside).
  private route(action: UiAction, pad?: number): boolean {
    if ((action === 'dev' || action === 'devStep' || action === 'diagnostics') && this.dev.handle(action)) return true;
    if (!this.together.allow(action, pad)) return true;
    if (this.ui.handle(action, pad)) return true;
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
      exit: raw.exit, room: raw.room, extra: raw.extra, auto: raw.touchAuto};
  }

  private localFrame(): InputFrame {
    const w = this.world, me = w?.players[this.localPid];
    if (w && me && this.inputOverride) return this.inputOverride(w, this.localPid);
    if (this.mode !== 'play' || !me) return NEUTRAL_INPUT;
    const frame = withUiPresses(this.frameFromInput(this.input.read(), me), this.uiPresses);
    return behindMenu(frame, this.session.active() && !!this.ui.top());   // a round's map opens over live play
  }

  // Run n steps now, whatever the mode (tests and Dev Mode's frame stepping).
  advance(n: number): void { for (let i = 0; i < n; i++) this.step(true); }

  private step(force = false): void {
    if (!force && this.mode !== 'play' && this.mode !== 'title') return;
    if (!force && this.session.holds()) return;   // a 52in1 round holds still before its start and after its end
    this.blend.capture(this.world);
    if (this.coop.role() === 'guest') {
      const out = this.coop.guestStep(this.localFrame());
      this.world = out.world;
      this.dispatch(out.events);
      return;
    }
    const w = this.world;
    if (!w) return;
    const remote = this.coop.role() === 'host' ? this.coop.hostInputs() : {frames: {}, commands: []};
    const local = this.localFrame(), own = this.together.frames(w); // same-screen co-op: each controller's player
    const frames = w.players.map((_, pid) =>
      own[pid] ?? (pid === this.localPid ? local : remote.frames[pid] ?? NEUTRAL_INPUT));
    const cmds = [...this.commands.splice(0), ...remote.commands], t0 = performance.now();
    const events = step(w, frames, cmds, this.ctx);
    this.dev.afterStep?.(w, frames, cmds, events, performance.now() - t0);
    if (this.coop.role() === 'host') this.coop.hostAfterStep(w, events);
    this.dispatch(events);
  }

  dispatch(events: readonly SimEvent[]): void {
    if (!events.length) { this.records.observe(this.world, this.localPid, events); return; }
    this.renderer.onEvents(events, this.world);
    this.audio.onEvents(events, this.together.localPids());
    this.pad.onEvents(events);
    this.ui.onEvents(events, this.world);
    this.records.observe(this.world, this.localPid, events);
    for (const e of events) if (e.k === 'run' && e.what === 'ended') this.ended();
  }

  // The show is over: the device's best, the contestant's Prize Money and Prize Boxes, then the results.
  private ended(): void {
    if (this.session.ended()) { this.setMode('ended'); return; }  // 52in1 shows a round's results itself
    const w = this.world, newBest = !!w?.config.records && w.team.score > this.settings.best;
    if (w && newBest) this.setSettings({best: w.team.score});
    const team = w ? this.together.team(w) : null;   // a same-screen show: every seat banks its own
    const bank = w && !team ? this.contestants.runEnded(w) : null;
    this.setMode('ended');
    this.ui.open('results', {newBest, bank, team: team ?? undefined});
  }

  private frame(dt: number): void {
    this.input.poll();
    this.coop.frame(dt, performance.now());
    this.session.frame(performance.now());
    this.together.frame(performance.now());
    this.music.frame();
    this.pad.frame(performance.now());
    this.dev.frame(dt);
    this.editor.frame?.(dt);
    this.records.tick(Date.now());
    this.followRoom();
  }

  // When the show changes room: that room's own keys, and the page's data-room for its styles.
  private followRoom(): void {
    const id = this.world && this.world.config.kind !== 'demo' ? this.world.circuit.current : '';
    if (id === this.roomShown) return;
    this.roomShown = id;
    this.input.setRoomKeys(this.rooms.get(id)?.keys ?? []);
    if (id) this.deps.doc.body.dataset.room = id; else delete this.deps.doc.body.dataset.room;
  }

  // alpha: where the frame's moment lies between the last two steps (Dev Mode's frame stepping draws the step itself).
  private draw(dt: number, alpha: number): void {
    const w = this.world, me = w?.players[this.localPid], room = w ? this.rooms.get(w.circuit.current) : undefined;
    const roomHud = w && me && room?.hud ? room.hud(makeSim(w, this.ctx.tuning, this.rooms), me) : null;
    const shown = this.blend.view(w, this.dev.paused() ? 1 : alpha);
    this.renderer.draw(shown, this.localPid, dt, performance.now(), {effects: this.settings.effects,
      glow: this.settings.glow, touchSticks: this.input.sticks(), roomHud, showHud: this.settings.showHud,
      pointer: this.mode === 'play' ? this.input.pointer() : null, touch: this.input.touchUsed,
      damageNumbers: this.dev.damageNumbers?.() ?? this.dev.active(), // a Dev Mode inspection tool only
      sameScreen: this.together.active(), testNote: !this.session.active()});
    this.hudClock += dt;
    if (this.hudClock >= 0.08) { this.hudClock = 0; this.ui.hud(this.world, performance.now()); }
  }

  private crash(error: unknown): void {
    console.error('Game loop error:', error);
    if (this.coop.role() === 'host') this.coop.close(); // guests see the host leave, not a pause
    this.setMode('paused');
    this.ui.open('pause', {crashed: true});
    this.ui.say(t('app.crashed'));
    this.loop.start();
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
}
