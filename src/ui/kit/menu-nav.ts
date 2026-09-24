// Menu navigation shared by every screen: which controls can take focus, spatial focus moves for arrow keys and the
// gamepad, slider and select steps for the pad, tab switching, and "activate what has focus" for pad A.

export type NavDir = 'up' | 'down' | 'left' | 'right';
export interface NavBox { x: number; y: number; w: number; h: number }

// The best box to move to from `from` in a direction: nearest ahead, with sideways distance weighted three times.
// Boxes less than 3 px ahead do not count. Returns an index into `boxes`, or -1 (no wrap at the edges).
export function spatialPick(from: NavBox, boxes: readonly NavBox[], dir: NavDir): number {
  const cx = from.x + from.w / 2, cy = from.y + from.h / 2;
  let best = -1, bestScore = Infinity;
  boxes.forEach((b, i) => {
    const dx = b.x + b.w / 2 - cx, dy = b.y + b.h / 2 - cy;
    const ahead = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    if (ahead <= 3) return;
    const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    const score = ahead + 3 * side;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}

const FOCUSABLE = 'button, a[href], input, select, textarea, summary, [tabindex]';

// Controls that can take focus right now: enabled, visible, not inside a hidden or inert part.
export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(e => e.tabIndex >= 0 &&
    !(e as HTMLButtonElement).disabled && !e.closest('[hidden], [inert]') && e.getClientRects().length > 0);
}

function box(e: HTMLElement): NavBox {
  const r = e.getBoundingClientRect();
  return {x: r.left, y: r.top, w: r.width, h: r.height};
}

// The tabs of the tablist that holds `tab`, enabled only.
function tabsOf(tab: HTMLElement): HTMLElement[] {
  const list = tab.closest('[role=tablist]');
  return list ? [...list.querySelectorAll<HTMLElement>('[role=tab]')].filter(t => !(t as HTMLButtonElement).disabled) :
    [];
}

// Move to the next tab (wrapping), select it and focus it.
export function stepTab(tab: HTMLElement, delta: number): void {
  const tabs = tabsOf(tab), i = tabs.indexOf(tab);
  if (i < 0 || !tabs.length) return;
  const next = tabs[(i + delta + tabs.length) % tabs.length] as HTMLElement;
  next.click();
  next.focus();
}

const changed = (e: HTMLElement) => {
  e.dispatchEvent(new Event('input', {bubbles: true}));
  e.dispatchEvent(new Event('change', {bubbles: true}));
};

// Pad left/right on a slider (5% a press) or a select (one option, no wrap). True when it handled the element.
function stepValue(e: HTMLElement, delta: number): boolean {
  if (e instanceof HTMLInputElement && e.type === 'range') {
    const before = e.value;
    const step = Math.max(1, Math.round((Number(e.max) - Number(e.min)) / 20));
    e.value = String(Math.min(Number(e.max), Math.max(Number(e.min), Number(e.value) + delta * step)));
    if (e.value !== before) changed(e);
    return true;
  }
  if (e instanceof HTMLSelectElement) {
    const opts = [...e.options];
    let i = e.selectedIndex + delta;
    while (opts[i]?.disabled) i += delta;
    if (i >= 0 && i < opts.length && i !== e.selectedIndex) { e.selectedIndex = i; changed(e); }
    return true;
  }
  return false;
}

// One focus move inside `root` (arrow keys and the pad). `pad` also lets left/right change sliders and selects.
export function stepFocus(root: HTMLElement, dir: NavDir, pad: boolean): void {
  const active = root.ownerDocument.activeElement as HTMLElement | null;
  const horizontal = dir === 'left' || dir === 'right', delta = dir === 'left' || dir === 'up' ? -1 : 1;
  if (active && root.contains(active)) {
    if (horizontal && active.getAttribute('role') === 'tab') { stepTab(active, delta); return; }
    if (pad && horizontal && stepValue(active, delta)) return;
  }
  const list = focusables(root);
  if (!active || !list.includes(active)) { list[0]?.focus(); return; }
  const others = list.filter(e => e !== active);
  const pick = others[spatialPick(box(active), others.map(box), dir)];
  if (!pick) return;
  pick.focus({preventScroll: true});
  pick.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
}

// Pad A: press the focused control. False when focus is not inside `root` (the caller runs the default action).
export function activateFocused(root: HTMLElement): boolean {
  const active = root.ownerDocument.activeElement as HTMLElement | null;
  if (!active || !root.contains(active)) return false;
  if (active.matches('button, summary, a, [role=button], input[type=checkbox], input[type=radio]') &&
    !(active as HTMLButtonElement).disabled) active.click();
  return true;
}

// The pad's bumpers: the next or previous tab of the first tablist on the screen.
export function cycleTabs(root: HTMLElement, delta: number): boolean {
  const selected = root.querySelector<HTMLElement>('[role=tablist] [role=tab][aria-selected=true]');
  if (!selected) return false;
  stepTab(selected, delta);
  return true;
}
