// The keyboard while a screen is open. A window capture listener handles Tab (trapped), Escape (Back), held-key
// repeats and keys pressed while focus is outside the screen; a listener on the overlay root handles the rest after
// the focused control had its turn, then stops the key so it never reaches the arena. Dev keys pass through.
import type {Layer, OverlayStack} from './overlay-stack.ts';
import {stepFocus, stepTab, type NavDir} from './menu-nav.ts';

export interface MenuKeyHandlers {
  back(): void;
  primary(layer: Layer): void;
  mute(): void;
  letter(layer: Layer, code: string): void;   // P, Q, Z and F (resume, the map, the arena view, full screen)
  idleKey(e: KeyboardEvent): void;            // no screen open: the rule card's keys
}

const DEV_KEYS = ['F6', 'F7', 'F8', 'F9', 'F10', 'Backquote'];
const ARROWS: Record<string, NavDir> = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right'};

const TEXT_FIELDS = 'input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea, ' +
  '[contenteditable=true]';
export function isTyping(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest(TEXT_FIELDS);
}
const onControl = (t: EventTarget | null) => t instanceof Element &&
  !!t.closest('button, a[href], summary, input, select');

export class MenuKeys {
  private readonly stack: OverlayStack;
  private readonly on: MenuKeyHandlers;

  constructor(win: Window, overlayRoot: HTMLElement, stack: OverlayStack, on: MenuKeyHandlers) {
    this.stack = stack;
    this.on = on;
    win.addEventListener('keydown', e => this.capture(e), true);
    overlayRoot.addEventListener('keydown', e => this.bubble(e));
    // WebKit does not focus a clicked button; focusing it keeps "return focus" and later keyboard use right.
    overlayRoot.addEventListener('click', e => {
      const b = e.target instanceof Element ? e.target.closest<HTMLElement>('button, a[href], summary') : null;
      if (b && b !== overlayRoot.ownerDocument.activeElement) b.focus({preventScroll: true});
    }, true);
  }

  private capture(e: KeyboardEvent): void {
    const top = this.stack.top();
    if (!top) { this.on.idleKey(e); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || DEV_KEYS.includes(e.code)) return;
    if (e.code === 'Tab') { this.stack.trapTab(e); return; }
    const stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.code === 'Escape') { stop(); if (!e.repeat) this.on.back(); return; }
    if (e.repeat && ['Enter', 'NumpadEnter', 'Space'].includes(e.code) && !isTyping(e.target)) { stop(); return; }
    const active = top.el.ownerDocument.activeElement;
    if (!active || !top.el.contains(active)) { e.stopPropagation(); this.key(e, top); }
  }

  private bubble(e: KeyboardEvent): void {
    const top = this.stack.top();
    if (!top || DEV_KEYS.includes(e.code)) return;
    e.stopPropagation();
    this.key(e, top);
  }

  private key(e: KeyboardEvent, top: Layer): void {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || e.defaultPrevented) return;
    if (top.inst.key?.(e)) { e.preventDefault(); return; }
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (target?.getAttribute('role') === 'tab' && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.code)) {
      e.preventDefault();
      const tabs = [...(target.closest('[role=tablist]')?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])];
      if (e.code === 'Home' || e.code === 'End') {
        const t = e.code === 'Home' ? tabs[0] : tabs[tabs.length - 1];
        t?.click(); t?.focus();
      } else stepTab(target, e.code === 'ArrowLeft' ? -1 : 1);
      return;
    }
    const dir = ARROWS[e.code];
    if (dir) {
      if (target instanceof HTMLInputElement && target.type === 'range' && (dir === 'left' || dir === 'right')) return;
      e.preventDefault();
      stepFocus(top.el, dir, false);
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyM') { this.on.mute(); return; }
    if (['KeyP', 'KeyQ', 'KeyZ', 'KeyF'].includes(e.code)) { this.on.letter(top, e.code); return; }
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !onControl(e.target)) {
      e.preventDefault();
      this.on.primary(top);
    }
  }
}
