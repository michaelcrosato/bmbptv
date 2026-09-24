// The overlay manager: a stack of screens over the canvas. Only the top screen shows; the others wait below, hidden
// and inert. Opening remembers where focus was and closing gives it back, so Back always returns you to the control
// you left. While any screen is open the canvas is inert, and Tab cycles inside the top screen.
import type {ScreenId, ScreenInstance} from '../ui-api.ts';
import {focusables} from './menu-nav.ts';
import {h} from './ui-dom.ts';

export interface Layer { id: ScreenId; inst: ScreenInstance; el: HTMLElement; returnFocus: HTMLElement | null }

export class OverlayStack {
  private readonly layers: Layer[] = [];
  private readonly root: HTMLElement;
  private readonly doc: Document;

  constructor(root: HTMLElement, doc: Document) {
    this.root = root;
    this.doc = doc;
  }

  top(): Layer | null { return this.layers[this.layers.length - 1] ?? null; }
  size(): number { return this.layers.length; }
  has(id: ScreenId): boolean { return this.layers.some(l => l.id === id); }

  push(id: ScreenId, inst: ScreenInstance): void {
    const top = this.top();
    const active = this.doc.activeElement instanceof HTMLElement ? this.doc.activeElement : null;
    let returnFocus = active;
    if (top?.id === id) { returnFocus = top.returnFocus; this.drop(top); this.layers.pop(); }
    const el = h(this.doc, 'div', {class: `overlay-layer overlay-${id}`, 'data-overlay': id}, inst.root);
    inst.root.setAttribute('role', 'dialog');
    inst.root.setAttribute('aria-modal', 'true');
    if (inst.label) inst.root.setAttribute('aria-labelledby', inst.label);
    this.layers.push({id, inst, el, returnFocus});
    this.root.append(el);
    this.sync();
    this.focusTop();
  }

  // Close the top screen and give focus back to where it was when that screen opened.
  pop(): Layer | null {
    const layer = this.layers.pop();
    if (!layer) return null;
    this.drop(layer);
    this.sync();
    const back = layer.returnFocus, below = this.top()?.el;
    if (back && below?.contains(back) && focusables(below).includes(back)) back.focus({preventScroll: true});
    else this.focusTop();
    return layer;
  }

  clear(): void {
    while (this.layers.length) this.drop(this.layers.pop() as Layer);
    this.sync();
  }

  focusTop(): void {
    const top = this.top();
    if (!top) return;
    const target = top.inst.focus?.() ?? focusables(top.el)[0] ?? null;
    if (target) target.focus({preventScroll: true});
    else { top.inst.root.tabIndex = -1; top.inst.root.focus({preventScroll: true}); }
  }

  // Tab and Shift+Tab stay inside the top screen.
  trapTab(e: KeyboardEvent): void {
    const top = this.top();
    if (!top) return;
    e.stopPropagation();
    const list = focusables(top.el), active = this.doc.activeElement as HTMLElement | null;
    if (!list.length) { e.preventDefault(); this.focusTop(); return; }
    const i = active ? list.indexOf(active) : -1;
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); list[list.length - 1]?.focus(); }
    else if (!e.shiftKey && (i < 0 || i === list.length - 1)) { e.preventDefault(); list[0]?.focus(); }
  }

  private drop(layer: Layer): void {
    try { layer.inst.dispose?.(); } finally { layer.el.remove(); }
  }

  private sync(): void {
    this.layers.forEach((l, i) => {
      const hide = i !== this.layers.length - 1;
      l.el.hidden = hide;
      l.el.inert = hide;
    });
    const canvas = this.doc.getElementById('game');
    if (canvas) canvas.inert = this.layers.length > 0;
    this.root.classList.toggle('has-overlay', this.layers.length > 0);
  }
}
