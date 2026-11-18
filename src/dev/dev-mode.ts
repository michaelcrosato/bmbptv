// Dev Mode's controller: opens and closes the panel, starts tests and the map tour, turns a run into a test, pauses
// and steps frames, sends every game change as a recorded command, keeps a running test's tuning in step with the
// panel, and drives the on-screen diagnostics. Works only in local solo runs.
import {lineText} from '../lang/lang-api.ts';
import {devMarkRanges, devRunConfig, packLoadout, roomName, type Command, type DevLoadout, type PerkId, type RunConfig,
  type Side, type SpecialWeaponId, type WeaponId, type World} from '../sim/sim-api.ts';
import {buildTuningTable, type TuningDecl, type TuningValue} from '../tuning/tuning-api.ts';
import type {AppMode, ScreenId} from '../ui/ui-api.ts';
import type {DevHost, DevMode} from './dev-api.ts';
import {diagSections, dockLine, tuned} from './hud/dev-diag.ts';
import {devDownload} from './panel/dev-dom.ts';
import {DevHud} from './hud/dev-hud.ts';
import {DevKeys} from './hud/dev-keys.ts';
import {BOOST_IDS, devOptionDecls, devRoomOptions, devTourList} from './model/dev-options.ts';
import {DevOverlay} from './hud/dev-overlay.ts';
import {DevPanel, type PanelHost} from './panel/dev-panel.ts';
import {testReport} from './hud/dev-report.ts';
import {buildDevSchema, roomTabName, type DevTab} from './model/dev-schema.ts';
import {tourDue, tourView} from './model/dev-tour.ts';
import {ACTION_NAMES, DEV_TEXT, STATUS} from './dev-text.data.ts';
import {DevSettings} from './model/dev-settings.ts';
import './dev.css';

const special = (v: string): SpecialWeaponId | null => (v === 'none' || v === 'blaster' ? null : v as SpecialWeaponId);
export function createDevMode(host: DevHost): DevMode { return new DevController(host); }

class DevController implements DevMode, PanelHost {
  readonly host: DevHost;
  readonly values: DevSettings;
  readonly tabs: readonly DevTab[];
  readonly win: Window;
  readonly picks = new Map<string, string>();       // the panel tools' choices, kept while the page is open
  private readonly tuningKeys: ReadonlySet<string>;
  private readonly panel: DevPanel;
  private readonly hud: DevHud;
  private readonly marks: DevOverlay;
  private returnMode: AppMode | null = null;
  private returnScreen: ScreenId | null = null;   // a menu screen closed while the panel is open (its keys)
  private stepping = false;
  private hudClock = 0;
  private tourTick = -1;
  private lastStatus = '';
  // Tuning changes sent to this World and not yet seen in its table (commands apply at the next step).
  private readonly sent = new Map<string, TuningValue>();
  private sentFor: World | null = null;
  private readonly keys: DevKeys;

  constructor(host: DevHost) {
    this.host = host;
    this.win = host.win;
    const own = devOptionDecls(host.rooms);
    this.values = new DevSettings([...own, ...host.decls], host.store);
    const first = own.filter(d => d.tab === 'quick' || d.tab === 'diagnostics'); // the rest follow the game's own
    const roomNames = Object.fromEntries(host.rooms.all().map(r => [r.id, roomTabName(lineText(roomName(r.entry)))]));
    this.tabs = buildDevSchema(first, [...host.decls, ...own.filter(d => !first.includes(d))], roomNames);
    this.tuningKeys = new Set(host.decls.map(d => d.key));
    this.panel = new DevPanel(host.doc, this);
    const stage = host.doc.getElementById('stage') ?? host.doc.body;
    this.marks = new DevOverlay(host.doc, stage, host);
    this.hud = new DevHud(host.doc, stage, {openPanel: () => this.open(), toggleStats: () => this.toggleStats(),
      nextMap: () => this.nextMap(), step: n => this.step(n), resume: () => this.resume(),
      saveSession: () => this.saveSession(), setSpeed: v => this.setSpeed(v)});
    this.keys = new DevKeys(host.win, {panelOpen: () => this.panel.isOpen(),
      inPanel: el => this.panel.root.contains(el), closePanel: () => this.close(), openPanel: () => this.open(),
      focusPanel: () => this.panel.focusFirst(),
      stepping: () => this.stepping, step: n => this.step(n), onHud: el => this.hud.contains(el),
      hudFocusables: () => this.hud.focusables()});
  }

  // --- State ---
  private world(): World | null { return this.host.world(); }
  private active(): boolean { return this.world()?.config.kind === 'dev' && this.host.solo(); }
  private ended(): boolean { return !!this.world()?.team.ended; }
  state(): {active: boolean; solo: boolean; ended: boolean; running: boolean} {
    const w = this.world();
    return {active: this.active(), solo: this.host.solo(), ended: this.ended(),
      running: !!w && w.config.kind !== 'demo' && w.config.kind !== 'editor' && !w.team.ended &&
        this.returnMode !== 'title'};
  }
  speed(): number { return this.active() ? this.values.num('sim.speed') : 1; }
  paused(): boolean { return this.stepping; }
  damageNumbers(): boolean { return this.active() && this.values.bool('inspect.damageNumbers'); }
  status(text: string): void { this.lastStatus = text; this.panel.status(text); }

  // --- The panel ---
  toggle(): void { if (this.panel.isOpen()) this.close(); else this.open(); }
  // Opening holds a local game (its menu screen is put aside); an online game keeps running under the panel.
  open(): void {
    const mode = this.host.mode();
    if (this.panel.isOpen() || mode === 'editor') return;
    if (!this.stepping && this.host.solo()) { this.returnMode = mode; this.returnScreen = this.host.screen(); }
    if (this.returnScreen) this.host.showScreen(null);
    if (this.returnMode) this.host.setMode('dev');
    this.panel.show();
    if (!this.host.solo()) this.status(STATUS.soloOnly);
  }
  close(): void {
    if (!this.panel.isOpen()) return;
    if (this.stepping) { this.panel.hide(); this.refreshHud(); this.hud.focusDock(); return; }
    const back = this.returnMode, screen = this.returnScreen, moved = !!back && this.host.mode() !== 'dev';
    this.leave();
    this.panel.hide(moved ? 'keep' : 'back');
    // When the game moved on while the panel was open (the run ended), keep what it shows now.
    if (back && !moved) this.host.setMode(back === 'dev' ? 'play' : back);
    if (screen && !moved) this.host.showScreen(screen);
    this.refreshHud();
  }
  groupToggled(id: string, open: boolean): void { this.panel.groupToggled(id, open); }
  // The room editor takes over from the panel; the game goes back to what it was doing (a paused test resumes), so the
  // editor returns there when it closes.
  openEditor(): void {
    if (this.stepping) { this.leave(); this.panel.hide('keep'); this.host.setMode('play'); } else this.close();
    this.host.openEditor();
  }
  private leave(): void { this.stepping = false; this.returnMode = null; this.returnScreen = null; }

  // An action or a step ended the run: the results screen takes over from the panel and the dock.
  private afterRunEnded(): boolean {
    if (!this.ended()) return false;
    this.leave();
    this.panel.hide('keep');
    this.refreshHud();
    return true;
  }

  // --- Tests ---
  tourCount(): number { return devTourList(this.host.rooms).length; }
  startLabel(): string {
    return this.values.str('test.mode') === 'all' ? `PLAY ALL ${this.tourCount()} MAPS` : DEV_TEXT.start;
  }
  startTest(): void { this.start({all: this.values.str('test.mode') === 'all'}); }

  loadout(): DevLoadout {
    const v = this.values, perk = v.str('test.perk');
    return {weapon: v.str('test.weapon') as WeaponId, health: v.num('test.lives'), shield: v.num('test.shield'),
      stored: special(v.str('test.stored')), third: special(v.str('test.third')), level: v.num('test.weaponLevel'),
      perk: perk === 'none' ? null : perk as PerkId, skipIntro: v.bool('test.skipIntro')};
  }
  loadoutArg(): string { return packLoadout(this.loadout()); }

  start(opts: {room?: string; all?: boolean; practice?: string} = {}): void {
    if (!this.host.solo()) { this.status(STATUS.leaveCoop); return; }
    const all = !!opts.all, loadout = this.loadout();
    const room = opts.room ?? (all ? devTourList(this.host.rooms)[0] ?? 'money' : this.values.str('test.room'));
    const practice = opts.practice ? this.host.rooms.get(room)?.practice.find(p => p.id === opts.practice) : undefined;
    if (practice) { loadout.health = practice.health; loadout.weapon = practice.weapon; }
    const commands: Command[] = practice ? [] : [{c: 'dev', action: 'loadout', arg: packLoadout(loadout)}];
    commands.push(...this.boostCommands(true));
    this.leave();
    this.panel.hide('game');
    this.host.startRun(devRunConfig({room, entry: Number(this.values.str('test.entry')) as Side, tour: all, loadout,
      practice: practice?.id}), buildTuningTable(this.host.decls, this.values.changed()), commands);
    this.status(all ? STATUS.tourStarted : STATUS.started + (devRoomOptions(this.host.rooms)[room] ?? room));
    this.refreshHud();
  }

  // A test started again from the pause menu or the results screen: its first step gets the selected loadout (a
  // practice setup brings its own) and boosts, as when it began.
  restartCommands(config: RunConfig): Command[] {
    this.status(STATUS.restarted);
    const loadout: Command[] = config.loadout ? [] : [{c: 'dev', action: 'loadout', arg: this.loadoutArg()}];
    return [...loadout, ...this.boostCommands(true)];
  }

  enable(): void {
    if (!this.host.solo()) { this.status(STATUS.soloOnly); return; }
    if (!this.state().running || !this.host.makeTest()) { this.status(STATUS.enableRefused); return; }
    this.syncRun(false);           // the run keeps its earned boosts
    this.status(STATUS.enabled);
    this.panel.render();
  }

  resume(): void {
    if (!this.active()) { this.status(STATUS.needTestInspect); return; }
    if (this.ended()) { this.status(STATUS.ended); return; }
    this.leave();
    this.panel.hide('game');
    this.host.setMode('play');
    this.refreshHud();
  }

  inspect(): void {
    if (!this.active()) { this.status(STATUS.needTestInspect); return; }
    if (this.ended()) { this.status(STATUS.ended); return; }
    this.leave();
    this.stepping = true;
    this.panel.hide('keep');
    this.host.setMode('dev');
    this.refreshHud();
    this.hud.focusDock();
  }

  endTest(): void {
    this.leave();
    this.panel.hide('game');
    this.host.toTitle();
    this.status(DEV_TEXT.readyStatus);
    this.refreshHud();
  }

  // --- Commands ---
  act(action: string, arg = ''): void {
    if (!this.host.solo()) { this.status(STATUS.soloOnly); return; }
    if (!this.active()) { this.status(STATUS.needTest); return; }
    if (this.ended()) { this.status(STATUS.ended); return; }
    const held = this.host.mode() !== 'play';
    // Tuning changes apply at the start of a step, after that step's actions have read the table: let them land
    // first, so "apply values" and loadouts use what the panel shows.
    if (held && this.tuningPending()) this.host.advance(1);
    this.host.command({c: 'dev', action, arg});
    const notes = held ? this.host.advance(1) : [];         // apply now while the game is held
    this.status(notes.length ? notes.join(' ') : `${STATUS.applied}${ACTION_NAMES[action] ?? action}.`);
    if (this.afterRunEnded()) return;
    this.panel.render();
    this.refreshHud();
  }

  clearEffects(): void { this.host.clearEffects(); this.act('clearEffects'); }

  private boostCommands(onlySet: boolean): Command[] {
    return BOOST_IDS.filter(id => !onlySet || this.values.num(`boost.${id}`) > 0)
      .map(id => ({c: 'dev', action: 'boost', arg: `${id}:${this.values.num(`boost.${id}`)}`}));
  }

  // A running test follows the panel: every tuning value that differs from the run's becomes a command (and, after a
  // preset or a file, every boost stack too).
  private syncRun(boosts: boolean): void {
    if (!this.active()) return;
    for (const key of this.tuningKeys) this.tuneRun(key);
    if (boosts) for (const c of this.boostCommands(false)) this.host.command(c);
  }
  // The run's value for a key: the last change sent to this World (it applies at the next step), else its table's.
  private runValue(key: string, fallback: TuningValue): TuningValue {
    const w = this.world();
    if (w !== this.sentFor) { this.sent.clear(); this.sentFor = w; }
    const sent = this.sent.get(key);
    return sent !== undefined ? sent : tuned(this.host.tuning(), key, fallback);
  }
  private tuningPending(): boolean {
    if (this.world() !== this.sentFor) return false;
    const table = this.host.tuning();
    for (const [key, value] of this.sent) if (tuned(table, key, value) !== value) return true;
    return false;
  }
  private tuneRun(key: string): void {
    const want: TuningValue = this.values.get(key);
    if (want === this.runValue(key, want)) return;
    this.sent.set(key, want);
    this.host.command({c: 'tune', key, value: JSON.stringify(want)});
  }

  // --- Settings (FieldHost) ---
  value(key: string): TuningValue { return this.values.get(key); }
  changed(key: string): boolean { return this.values.isChanged(key); }
  set(d: TuningDecl, raw: unknown): void {
    const error = this.values.set(d.key, raw);
    this.panel.refreshField(d);
    if (error) { this.status(error); return; }
    this.applyLive(d.key);
    this.status(`${d.label}${STATUS.set}${this.active() ? `${d.when || DEV_TEXT.live}.` : STATUS.startToUse}`);
  }
  reset(keys: readonly string[], title: string): void {
    this.values.reset(keys);
    for (const k of keys) this.applyLive(k);
    this.panel.render();
    // "Movement speed is back to its default." / "Player settings reset." / "Arrival controls settings reset."
    // A section with one setting ("All weapons") is still a section.
    const one = keys.length === 1 && this.values.decl(keys[0] ?? '')?.label === title;
    this.status(title + (one ? STATUS.resetOne : /settings$/i.test(title) ? STATUS.resetDone : STATUS.reset));
  }
  valuesReplaced(): void { this.syncRun(true); this.panel.render(); this.refreshHud(); }
  redraw(): void { this.panel.render(); }

  private applyLive(key: string): void {
    if (this.tuningKeys.has(key)) { if (this.active()) this.tuneRun(key); return; }
    if (key.startsWith('boost.') && this.active()) {
      this.host.command({c: 'dev', action: 'boost', arg: `${key.slice(6)}:${this.values.num(key)}`});
    }
    this.refreshHud();
  }

  // --- Files ---
  exportSettings(): void {
    devDownload(this.host.doc, this.win, 'bmbp-dev-settings.json', this.values.exportText());
    this.status(STATUS.exported);
  }
  exportReport(): void {
    const report = testReport(this.host, this.values, this.perf(), this.tour().text);
    devDownload(this.host.doc, this.win, 'bmbp-test-report.json', JSON.stringify(report, null, 2));
    this.status(STATUS.report);
  }
  saveSession(): void {
    const s = this.host.session();
    if (!s || !s.count) { this.status(STATUS.noSession); return; }
    devDownload(this.host.doc, this.win, `bmbp-session-${s.config.startRoom}-${s.count}.json`, JSON.stringify(s));
    this.status(STATUS.session);
  }

  // --- Pause, step, speed, tour and diagnostics ---
  stepKey(): boolean {
    if (this.panel.isOpen()) { this.inspect(); return true; }
    if (this.stepping) { this.resume(); return true; }
    if (!this.active() || this.host.mode() !== 'play' || this.ended()) return false;
    this.inspect();
    return true;
  }
  step(n: number): void {
    if (!this.stepping || !this.active() || this.ended()) return;
    const notes = this.host.advance(n);
    if (notes.length) this.status(notes.join(' '));
    if (!this.afterRunEnded()) this.refreshHud();
  }
  setSpeed(v: number): void { this.values.set('sim.speed', v); this.panel.render(); this.refreshHud(); }
  nextMap(): void {
    const w = this.world();
    if (!w?.config.tour || !this.active() || this.ended()) return;
    this.tourTick = w.tick;
    this.host.command({c: 'dev', action: 'tourNext', arg: this.values.bool('tour.refill') ? this.loadoutArg() : ''});
    if (this.host.mode() !== 'play') { this.host.advance(1); this.afterRunEnded(); }
  }

  diagnosticsKey(): boolean {
    if (!this.hudVisible()) return false;
    this.toggleStats();
    return true;
  }
  toggleStats(): void {
    this.values.set('inspect.stats', !this.values.bool('inspect.stats'));
    this.panel.render();
    this.refreshHud();
  }

  frame(dt: number): void {
    if (this.stepping && (!this.active() || this.ended() || this.host.mode() !== 'dev')) this.stepping = false;
    this.tourStep();
    this.hudClock += dt;
    if (this.hudClock >= 0.25) { this.hudClock = 0; this.refreshHud(); }
    const w = this.world(), v = this.values, on = this.hudVisible() && v.bool('inspect.stats');
    const ranges = w && on && v.bool('inspect.ranges') ? devMarkRanges(w, this.host.tuning(), this.host.rooms) :
      {blast: 0, magnet: 0};
    this.marks.draw(w, on, {boxes: v.bool('inspect.boxes'), health: v.bool('inspect.health'),
      ids: v.bool('inspect.ids'), ranges: v.bool('inspect.ranges'), ...ranges});
  }

  // The tour moves on a few seconds after a room is done, once per step at most.
  private tourStep(): void {
    const w = this.world();
    if (!w || !this.active() || this.stepping || this.host.mode() !== 'play' || this.tourTick === w.tick) return;
    if (tourDue(w, this.values.num('tour.delay'))) this.nextMap();
  }
  private tour() { return tourView(this.world(), this.host.rooms, this.values.num('tour.delay')); }

  private hudVisible(): boolean {
    const w = this.world();
    if (!w || !this.active() || (this.host.mode() !== 'play' && !this.stepping)) return false;
    return !w.broadcast.briefing && !w.broadcast.entrance;
  }

  readouts(): [string, string][] {
    const w = this.world();
    if (!w || !this.active()) return [];
    const wanted = ['room', 'performance', 'player'];
    return diagSections(w, this.host.tuning(), this.perf(), this.tour().text, id => wanted.includes(id))
      .flatMap(sec => sec.rows);
  }

  private perf(): {fps: number; stepMs: number; speed: number} {
    return {...this.host.perf(), speed: this.values.num('sim.speed')};
  }

  private refreshHud(): void {
    const w = this.world(), v = this.values, visible = this.hudVisible(), stats = v.bool('inspect.stats');
    const tour = this.tour();
    this.hud.update({visible, stepping: this.stepping, stats, world: w, tour: tour.text, finishNext: tour.finishNext,
      sections: visible && stats && w ? diagSections(w, this.host.tuning(), this.perf(), tour.text,
        id => v.bool(`inspect.${id}`)) : [],
      dock: w ? `${dockLine(w)}${this.lastStatus ? ` — ${this.lastStatus}` : ''}` : '', speed: v.num('sim.speed'),
      position: v.str('inspect.position'), size: v.str('inspect.size')});
  }

  dispose(): void {
    this.keys.dispose();
    this.panel.hide('keep');
  }
}
