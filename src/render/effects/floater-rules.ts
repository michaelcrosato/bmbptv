// Floating text rules. Texts that land close together share the spot: counted texts of one kind merge into one
// showing the biggest number ("$500" and "$1,500", "x3 CASH" and "x4 CASH"), a repeated label refreshes instead of
// doubling, and at most STACK lines stay per spot (older extras fade out fast). Each frame the texts are laid out in
// screen space: newer at their spot, older lifted above them, and every text kept fully inside the visible view,
// whatever the camera's zoom or portrait turn.
import {textWidth} from '../sprites/pixel-kit.ts';

// A floater stays anchored where it appeared; `rise` is how far it has floated up the screen since.
export interface Floater {
  x: number; y: number; text: string; color: string; size: number; t: number; max: number; rise: number;
}

// near: world units apart (sideways, up and down) that count as one spot. hold: seconds a merged text still shows.
// fade: seconds left for a text pushed out of a full stack.
export const FLOAT_RULES = {life: 1.05, nearX: 80, nearY: 56, stack: 3, hold: 0.7, fade: 0.18} as const;

const NUMBER_RE = /\d{1,3}(?:,\d{3})+|\d+/g;
// A text's one number and its kind, the words around it: "$1,500" is ('$#', 1500), "x5 CASH" is ('x# CASH', 5).
// A text with no number, or more than one, is not counted: it merges only with the very same text.
export function countedText(text: string): {kind: string; value: number} | null {
  const found = text.match(NUMBER_RE);
  if (found?.length !== 1) return null;
  return {kind: text.replace(NUMBER_RE, '#'), value: Number((found[0] as string).replace(/,/g, ''))};
}

const near = (a: Floater, b: Floater) =>
  Math.abs(a.x - b.x) < FLOAT_RULES.nearX && Math.abs(a.y - b.y) < FLOAT_RULES.nearY;
const fading = (f: Floater) => f.t <= FLOAT_RULES.fade;

// How a new text meets one already showing at its spot: 'bigger' replaces it, 'same' (the very text, or a number of
// its kind no bigger) keeps it instead, null lets both show.
function meet(shown: string, text: string): 'bigger' | 'same' | null {
  if (shown === text) return 'same';
  const a = countedText(shown), b = countedText(text);
  if (!a || !b || a.kind !== b.kind) return null;
  return b.value > a.value ? 'bigger' : 'same';
}

// Add a text to the list by the rules above: a bigger number replaces a smaller one of its kind at the spot; a
// smaller or equal one, or a repeated label, keeps the one showing up a little longer instead. Returns false when
// nothing new was added.
export function addFloater(list: Floater[], f: Floater): boolean {
  for (let i = list.length - 1; i >= 0; i--) {
    const o = list[i] as Floater;
    if (fading(o) || !near(o, f)) continue;
    const how = meet(o.text, f.text);
    if (how === 'bigger') { list.splice(i, 1); continue; }
    if (how === 'same') { o.t = Math.max(o.t, FLOAT_RULES.hold); return false; }
  }
  list.push(f);
  let shown = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const o = list[i] as Floater;
    if (fading(o) || !near(o, f)) continue;
    if (++shown > FLOAT_RULES.stack) o.t = FLOAT_RULES.fade;
  }
  return true;
}

// A screen rectangle in CSS pixels.
export interface ScreenBox { l: number; t: number; r: number; b: number }
// The screen the texts are laid out on: `toScreen` maps a world point to CSS pixels, `scale` is CSS pixels per world
// unit, `box` the part of the screen every text must stay inside and `avoid` the parts it keeps clear of (the HUD).
export interface FloaterView {
  scale: number;
  box: ScreenBox;
  avoid?: readonly ScreenBox[];
  toScreen(x: number, y: number): {x: number; y: number};
}
// Move `top` past every placed box it overlaps, up (dir -1) or down (dir 1), until it overlaps none.
function clear(top: number, h: number, l: number, r: number, boxes: readonly ScreenBox[], dir: number,
  gap: number): number {
  for (let pass = 0, moved = true; moved && pass <= boxes.length; pass++) {
    moved = false;
    for (const b of boxes) {
      if (l < b.r && r > b.l && top < b.b && top + h > b.t) { top = dir < 0 ? b.t - h - gap : b.b + gap; moved = true; }
    }
  }
  return top;
}

// Where each text sits this frame, as offsets from its anchor along the screen's axes in world units (what an
// upright frame at the anchor draws in): `dx[i]` sideways to the text's centre, `dy[i]` down to the text's top
// (negative: above the anchor). Newer texts keep their spot; older ones move up past them, or below when the top of
// the view or the HUD is in the way, and every text is pulled inside the view's box.
export function placeFloaters(list: readonly Floater[], view: FloaterView, dx: number[] = [],
  dy: number[] = []): number[] {
  const {scale, box} = view, gap = scale, boxes: ScreenBox[] = [...(view.avoid ?? [])];
  dx.length = list.length; dy.length = list.length;
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i] as Floater, at = view.toScreen(f.x, f.y);
    const half = (textWidth(f.text, 1) + 1) * f.size * scale / 2, h = 8 * f.size * scale;
    const x = box.r - box.l < half * 2 ? (box.l + box.r) / 2 : Math.max(box.l + half, Math.min(box.r - half, at.x));
    const start = at.y - f.rise * scale;
    let top = clear(start, h, x - half, x + half, boxes, -1, gap);
    if (top < box.t) top = clear(Math.max(box.t, start), h, x - half, x + half, boxes, 1, gap);
    top = Math.max(box.t, Math.min(box.b - h, top));
    boxes.push({l: x - half, r: x + half, t: top, b: top + h});
    dx[i] = (x - at.x) / scale;
    dy[i] = (top - at.y) / scale;
  }
  return dy;
}
