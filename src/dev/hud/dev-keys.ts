// Dev Mode's page keys (a window capture listener, so they come before the game's). While the panel is open and focus
// is outside it: Escape closes it, Tab brings focus back into it, and nothing reaches the game. While a test is paused
// for inspection: "." steps one frame, Escape opens the panel, Tab stays among the on-screen controls, and no key
// reaches the game. During play, keys used on the on-screen controls stay with them. F8 and F9 always pass on.

// Keys that work the on-screen controls (buttons, scrolling the diagnostics) and must not also reach the game.
const HUD_KEYS: readonly string[] = ['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft',
  'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'];

export interface KeyHost {
  panelOpen(): boolean;
  inPanel(el: Element): boolean;
  closePanel(): void;
  openPanel(): void;
  focusPanel(): void;
  stepping(): boolean;
  step(n: number): void;
  onHud(el: Element | null): boolean;
  hudFocusables(): HTMLElement[];
}

export class DevKeys {
  private readonly win: Window;
  private readonly host: KeyHost;
  private readonly listener = (e: KeyboardEvent) => this.key(e);

  constructor(win: Window, host: KeyHost) {
    this.win = win;
    this.host = host;
    win.addEventListener('keydown', this.listener, true);
  }

  dispose(): void { this.win.removeEventListener('keydown', this.listener, true); }

  private key(e: KeyboardEvent): void {
    if (e.code === 'F8' || e.code === 'F9') return;
    const h = this.host, target = e.target instanceof Element ? e.target : null;
    if (h.panelOpen()) {
      if (target && h.inPanel(target)) return;
      if (e.key === 'Escape') { e.preventDefault(); h.closePanel(); }
      else if (e.key === 'Tab') { e.preventDefault(); h.focusPanel(); }
      e.stopImmediatePropagation();
      return;
    }
    if (!h.stepping()) {
      if (h.onHud(target) && HUD_KEYS.includes(e.code)) e.stopImmediatePropagation();
      return;
    }
    if (e.code === 'Period') { e.preventDefault(); h.step(1); }
    else if (e.code === 'Escape') { e.preventDefault(); h.openPanel(); }
    else if (e.code === 'Tab') this.cycle(e);
    e.stopImmediatePropagation();
  }

  // Tab and Shift+Tab go round the on-screen controls.
  private cycle(e: KeyboardEvent): void {
    const items = this.host.hudFocusables(), active = this.win.document.activeElement as HTMLElement | null;
    const i = active ? items.indexOf(active) : -1;
    const next = items[i < 0 ? 0 : (i + (e.shiftKey ? items.length - 1 : 1)) % items.length];
    if (!next) return;
    e.preventDefault();
    next.focus();
  }
}
