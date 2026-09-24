// Menu navigation shared by every screen: which controls can take focus, spatial focus moves for arrow keys and the
// gamepad, slider and select steps for the pad, tab switching, and "activate what has focus" for pad A.

export type NavDir = 'up' | 'down' | 'left' | 'right';
export interface NavBox { x: number; y: number; w: number; h: number }

// How far apart two spans are along one axis: 0 when they overlap.
const gap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, b0 - a1, a0 - b1);

// The best box to move to from `from` in a direction. Boxes in line (overlapping this one across the direction: the
// next row under a wide button, the next button along a row) come first, nearest ahead; so Down from a wide button
// lands on the row under it, not on a small link further down that happens to be centred, and Right along a footer
// stays in the footer. With none in line: nearest ahead, with the sideways gap weighted three times. Boxes less
// than 3 px ahead do not count. Returns an index into `boxes`, or -1 (no wrap at the edges).
export function spatialPick(from: NavBox, boxes: readonly NavBox[], dir: NavDir): number {
  const cx = from.x + from.w / 2, cy = from.y + from.h / 2, across = dir === 'left' || dir === 'right';
  let best = -1, bestScore = Infinity, bestInLine = false;
  boxes.forEach((b, i) => {
    const dx = b.x + b.w / 2 - cx, dy = b.y + b.h / 2 - cy;
    const ahead = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    if (ahead <= 3) return;
    // Left and right go to controls beside this one, never to one below that merely starts further across.
    if (dir === 'right' ? b.x < from.x + from.w - 8 : dir === 'left' ? b.x + b.w > from.x + 8 : false) return;
    const side = across ? gap(from.y, from.y + from.h, b.y, b.y + b.h) : gap(from.x, from.x + from.w, b.x, b.x + b.w);
    const inLine = side === 0;
    if (bestInLine && !inLine) return;
    const score = ahead + 3 * side + 0.01 * Math.abs(across ? dy : dx); // the centre offset only breaks ties
    if (score < bestScore || (inLine && !bestInLine)) { bestScore = score; best = i; bestInLine = inLine; }
  });
  return best;
}

const FOCUSABLE = 'button, a[href], input, select, textarea, summary, [tabindex]';

// Inside a closed <details> (other than its summary)? Such a control still has a box in Chromium but cannot take
// focus, so counting it would leave arrows, the pad and Tab stuck on the summary above it.
function folded(e: HTMLElement): boolean {
  for (let d = e.closest('details'); d; d = d.parentElement?.closest('details') ?? null) {
    if (!d.open && !d.querySelector(':scope > summary')?.contains(e)) return true;
  }
  return false;
}

// Controls that can take focus right now: enabled, visible, not inside a hidden, inert or folded part.
export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(e => e.tabIndex >= 0 &&
    !(e as HTMLButtonElement).disabled && !e.closest('[hidden], [inert]') && e.getClientRects().length > 0 &&
    !folded(e));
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

// Down from a tab goes into the panel it shows: its first control, wherever that sits across the screen.
function enterPanel(root: HTMLElement, tab: HTMLElement): boolean {
  const panel = root.ownerDocument.getElementById(tab.getAttribute('aria-controls') ?? '');
  const first = panel && root.contains(panel) ? focusables(panel)[0] : undefined;
  if (!first) return false;
  first.focus({preventScroll: true});
  first.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
  return true;
}

// One focus move inside `root` (arrow keys and the pad). `pad` also lets left/right change sliders and selects.
export function stepFocus(root: HTMLElement, dir: NavDir, pad: boolean): void {
  const active = root.ownerDocument.activeElement as HTMLElement | null;
  const horizontal = dir === 'left' || dir === 'right', delta = dir === 'left' || dir === 'up' ? -1 : 1;
  if (active && root.contains(active)) {
    if (horizontal && active.getAttribute('role') === 'tab') { stepTab(active, delta); return; }
    if (dir === 'down' && active.getAttribute('role') === 'tab' && enterPanel(root, active)) return;
    if (pad && horizontal && stepValue(active, delta)) return;
  }
  const list = focusables(root);
  if (!active || !list.includes(active)) { list[0]?.focus(); return; }
  const pick = pickFrom(active, list.filter(e => e !== active), dir);
  if (!pick) return;
  pick.focus({preventScroll: true});
  pick.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
}

const SCROLLER = '.dlg-body';
// Is `e` inside a scrolling part but scrolled out of its view? Such a control's box lies under the fixed footer or
// above the header, so its position says nothing about where it is to the player.
function scrolledAway(e: HTMLElement): boolean {
  const scroller = e.closest<HTMLElement>(SCROLLER);
  if (!scroller) return false;
  const r = e.getBoundingClientRect(), s = scroller.getBoundingClientRect();
  return r.bottom <= s.top + 1 || r.top >= s.bottom - 1;
}

// Inside a scrolling body, moves stay in the body (scrolling it) until nothing lies ahead there; then Up and Down go
// on to the header or footer. From the header or footer, only the part of the body in view counts.
function pickFrom(active: HTMLElement, others: HTMLElement[], dir: NavDir): HTMLElement | undefined {
  const from = box(active), scroller = active.closest(SCROLLER), vertical = dir === 'up' || dir === 'down';
  const pools = scroller ? [others.filter(e => scroller.contains(e)),
    vertical ? others.filter(e => !scroller.contains(e)) : []] : [others.filter(e => !scrolledAway(e)), others];
  for (const pool of pools) {
    const pick = pool[spatialPick(from, pool.map(box), dir)];
    if (pick) return pick;
  }
  return undefined;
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
