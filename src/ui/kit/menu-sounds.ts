// Menu sounds for every screen, heard from the overlay root's own events, so screens need no code for them: a click
// when a control is pressed (mouse, touch, Enter, Space or pad A), Back for the header's Back button and for Escape or
// pad B, and a tick when focus moves between a screen's controls by keys or the pad. The room editor is a work
// surface and stays quiet. Whether sound is on is the app's business (UiActions.uiSound).
import type {UiSoundKind} from '../ui-api.ts';
import type {Layer} from './overlay-stack.ts';

const PRESSABLE = 'button, summary, a[href], input[type=checkbox], input[type=radio]';
const QUIET = '[data-overlay="editor"]';
const NAV_MS = 100;  // a focus move this soon after a key or pad step is that step's (a click's focus is not)

export class MenuSounds {
  private readonly play: (kind: UiSoundKind) => void;
  private navAt = -Infinity;
  private busy = false;

  constructor(win: Window, root: HTMLElement, play: (kind: UiSoundKind) => void) {
    this.play = play;
    win.addEventListener('keydown', e => { this.navAt = e.timeStamp; }, true);
    root.addEventListener('click', e => this.pressed(e));
    root.addEventListener('focusin', e => this.focused(e));
  }

  // The pad stepped through a menu (its steps come from the app's frame loop, not from page events).
  navigated(): void { this.navAt = performance.now(); }

  // Escape, pad B, or a letter that closes the screen: only when the screen has a Back.
  back(layer: Layer | null): void {
    if (layer?.inst.back && !layer.el.matches(QUIET)) this.sound('back');
  }

  private pressed(e: MouseEvent): void {
    const c = e.target instanceof Element ? e.target.closest(PRESSABLE) : null;
    if (!c || c.closest(QUIET)) return;
    this.sound(c.classList.contains('dlg-back') ? 'back' : 'click');
  }

  private focused(e: FocusEvent): void {
    const from = e.relatedTarget, to = e.target;
    if (!(from instanceof Element) || !(to instanceof Element) || e.timeStamp - this.navAt > NAV_MS) return;
    const layer = to.closest('[data-overlay]');
    if (layer && layer.contains(from) && !layer.matches(QUIET)) this.sound('move');
  }

  // One action, one sound: a tab step clicks the tab and then focuses it, in one go.
  private sound(kind: UiSoundKind): void {
    if (this.busy) return;
    this.busy = true;
    queueMicrotask(() => { this.busy = false; });
    this.play(kind);
  }
}
