// The UI shell: the overlay stack and its keys, gamepad menu actions from the app's router, the HUD, the show feed
// (banners, captions, notices), the rule card and the screen-reader live region. Screens are registered by id.
import './styles/ui-base.css';
import './styles/ui-dialog.css';
import {heardWhole} from './hud/heard-whole.ts';
import type {SimEvent, World} from '../sim/sim-api.ts';
import {AwardToast} from './hud/award-toast.ts';
import {HudView} from './hud/hud-layer.ts';
import {RuleCardView} from './hud/card/rule-card.ts';
import {ShowFeed} from './hud/show-feed.ts';
import {activateFocused, cycleTabs, stepFocus, type NavDir} from './kit/menu-nav.ts';
import {MenuKeys} from './kit/menu-keys.ts';
import {MenuSounds} from './kit/menu-sounds.ts';
import {OverlayStack, type Layer} from './kit/overlay-stack.ts';
import {syncChoice} from './screens/choice/choice-screen.ts';
import {builtInScreens} from './screens/screen-registry.ts';
import type {AppMode, HudSlot, ScreenCtx, ScreenFactory, ScreenId, Ui, UiAction, UiActions, UiDeps,
  UiView} from './ui-api.ts';

const DIRS: Partial<Record<UiAction, NavDir>> = {up: 'up', down: 'down', left: 'left', right: 'right'};

export class UiShell implements Ui {
  private readonly doc: Document;
  private readonly actions: UiActions;
  private readonly view: UiView;
  private readonly stack: OverlayStack;
  private readonly factories: Partial<Record<ScreenId, ScreenFactory>>;
  private readonly ctx: ScreenCtx;
  private readonly hudView: HudView;
  private readonly feed: ShowFeed;
  private readonly card: RuleCardView;
  private readonly live: HTMLElement;
  private readonly awards: AwardToast;
  private readonly sounds: MenuSounds;

  constructor(deps: UiDeps) {
    this.doc = deps.doc;
    this.actions = deps.actions;
    this.view = deps.view;
    const overlays = this.doc.getElementById('overlays') as HTMLElement;
    this.live = this.doc.getElementById('a11yStatus') as HTMLElement;
    this.stack = new OverlayStack(overlays, this.doc);
    this.factories = builtInScreens();
    this.ctx = {doc: this.doc, actions: this.actions, view: this.view, ui: this, showArt: deps.showArt,
      records: deps.records, pop: () => this.pop()};
    const hudRoot = this.doc.getElementById('hud') as HTMLElement;
    this.hudView = new HudView(this.doc, hudRoot, this.actions, this.view,
      {openMap: () => this.openMapFromPlay(), pause: () => this.pauseFromPlay()});
    this.feed = new ShowFeed(this.doc, hudRoot, this.view);
    this.card = new RuleCardView(this.doc, this.actions, this.view, text => this.say(text));
    this.awards = new AwardToast(this.doc);
    const win = this.doc.defaultView ?? window;
    this.sounds = new MenuSounds(win, overlays, kind => this.actions.uiSound(kind));
    new MenuKeys(win, overlays, this.stack, {
      back: () => this.userBack(), primary: l => this.primary(l), mute: () => this.actions.toggleSound(),
      letter: (l, code) => this.letter(l, code), idleKey: e => this.card.key(e),
    });
  }

  register(id: ScreenId, screen: ScreenFactory): void { this.factories[id] = screen; }
  registered(id: ScreenId): boolean { return !!this.factories[id]; }
  top(): ScreenId | null { return this.stack.top()?.id ?? null; }
  slot(name: HudSlot): HTMLElement { return this.hudView.slot(name); }

  open(id: ScreenId, arg?: unknown): void {
    const make = this.factories[id];
    if (!make) return;
    this.stack.push(id, make(this.ctx, arg));
  }

  close(): void {
    const hadFocus = this.stack.top()?.el.contains(this.doc.activeElement) ?? false;
    this.stack.clear();
    if (hadFocus || this.doc.activeElement === this.doc.body) this.focusCanvas();
  }

  back(): void { this.stack.top()?.inst.back?.(); }

  // Back asked for by the player (Escape, pad B, P or Q that close a screen): it sounds.
  private userBack(): void {
    this.sounds.back(this.stack.top());
    this.back();
  }

  // Close the top screen. When the last one closes and it had held the game ('menu'), play goes on.
  private pop(): void {
    this.stack.pop();
    if (this.stack.size()) return;
    if (this.view.mode() === 'menu') this.actions.setMode('play');
    this.focusCanvas();
  }

  private focusCanvas(): void {
    (this.doc.getElementById('game') as HTMLElement | null)?.focus({preventScroll: true});
  }

  private primary(layer: Layer): void { layer.inst.primary?.(); }

  // Letter keys on a screen: P resumes from pause, Q opens or closes the map, Z changes the arena view behind the
  // pause menu (its button says so), F toggles full screen anywhere.
  private letter(layer: Layer, code: string): void {
    if (code === 'KeyF') this.actions.toggleFullscreen();
    else if (code === 'KeyZ' && layer.id === 'pause') this.actions.toggleCamera();
    else if (code === 'KeyP' && layer.id === 'pause') this.userBack();
    else if (code === 'KeyQ' && layer.id === 'map') this.userBack();
    else if (code === 'KeyQ' && (layer.id === 'pause' || layer.id === 'title')) this.open('map', {from: layer.id});
  }

  // Escape, P, pad Start or the pause button during play. A co-op guest's pause menu is only on this screen: the
  // team plays on (the guest's player stands still while it is open).
  private pauseFromPlay(): void {
    if (this.view.mode() !== 'play') return;
    if (this.view.canPause?.() === false) this.open('pause'); else this.actions.pause();
  }

  // Q or pad Select during play: the map holds the game (unless a co-op guest, whose team plays on).
  private openMapFromPlay(): void {
    if (this.view.mode() !== 'play' || this.card.visible()) return;
    if (this.view.canPause?.() !== false) this.actions.setMode('menu');
    this.open('map', {from: 'play'});
  }

  // Gamepad buttons (and keyboard shortcuts while no screen is open), from the app's one input router. A screen that
  // tells controllers apart (PLAY TOGETHER) takes a pad's actions first.
  handle(action: UiAction, pad?: number): boolean {
    const top = this.stack.top();
    if (!top) return this.playAction(action);
    if (pad !== undefined && top.inst.pad?.(action, pad)) return true;
    const dir = DIRS[action];
    if (dir || action === 'tabPrev' || action === 'tabNext') this.sounds.navigated();
    if (dir) { stepFocus(top.el, dir, true); return true; }
    switch (action) {
      case 'pause': this.primary(top); return true;
      case 'back': this.userBack(); return true;
      case 'confirm': if (!activateFocused(top.el)) this.primary(top); return true;
      case 'tabPrev': case 'tabNext': cycleTabs(top.el, action === 'tabPrev' ? -1 : 1); return true;
      case 'map': this.letter(top, 'KeyQ'); return true;
      case 'mute': this.actions.toggleSound(); return true;
      default: return false;
    }
  }

  private playAction(action: UiAction): boolean {
    const mode = this.view.mode();
    if (action === 'mute') { this.actions.toggleSound(); return true; }
    if (mode !== 'play') return false;
    if (action === 'pause') { this.pauseFromPlay(); return true; }
    if (action === 'map') { this.openMapFromPlay(); return true; }
    if (action === 'camera') { this.actions.toggleCamera(); return true; }
    if (action === 'confirm' && this.card.visible()) { this.actions.dismissCard(); return true; }
    return false;
  }

  setMode(mode: AppMode): void { this.doc.body.dataset.mode = mode; }

  hud(world: World | null, now: number): void {
    this.stack.top()?.inst.tick?.(now);
    const covered = this.stack.size() > 0;
    this.hudView.update(world);
    this.feed.update(world, now);
    this.card.update(world, covered);
    syncChoice(this.ctx, world);
  }

  onEvents(events: readonly SimEvent[], world: World | null): void {
    const here = this.view.localPids?.() ?? [this.view.localPid()]; // same-screen co-op: every seat is here
    for (const e of events) {
      if (e.k === 'a11y' && (e.pid === undefined || here.includes(e.pid))) this.say(heardWhole(e.text));
      else if (e.k === 'banner' || e.k === 'caption' || e.k === 'notice') {
        this.feed.onEvent(e, world);
      }
      else if (e.k === 'run' && e.what === 'classChoice') syncChoice(this.ctx, world);
    }
  }

  toast(title: string, text: string): void {
    this.awards.show(title, text);
    this.say(`${title}: ${text}`);
  }

  say(text: string): void {
    // A repeated line must still change the text to be read again: it alternates a trailing no-break space.
    this.live.textContent = this.live.textContent === text ? `${text}\u00a0` : text;
  }
}
