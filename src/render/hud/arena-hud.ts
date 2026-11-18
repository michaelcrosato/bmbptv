// The canvas parts of the HUD, in screen pixels: the boss bar (now with the boss's name), the banner with its
// lower-third subtitle, the "NEXT ON BMBP" card (drawn last, over everything), the touch sticks, the room-test
// note and the full-screen flash (legacy drawArenaHUD 7262-7276, drawTouch 8917, render 3500).
import {lineText, t, upper} from '../../lang/lang-api.ts';
import type {BossBar, World} from '../../sim/sim-api.ts';
import {rect, ring, textWidth, type Ctx} from '../sprites/pixel-kit.ts';
import type {TextCache} from '../sprites/text-cache.ts';
import type {ViewState} from '../render-api.ts';

const CYAN = '#6ef1d2', GOLD = '#ffd766', PINK = '#ff678d';

export interface HudSticks {
  move: {x: number; y: number; dx: number; dy: number} | null;
  aim: {x: number; y: number; dx: number; dy: number} | null;
  radius: number;
}

function fitted(text: TextCache, g: Ctx, label: string, x: number, y: number, maxWidth: number, size: number,
  color: string, align: 'left' | 'center' | 'right' = 'center'): void {
  text.draw(g, label, x, y, Math.min(size, maxWidth / Math.max(1, textWidth(label, 1))), color, align);
}

// The boss bar: phase dividers, the name on the left, "PHASE n/N" on the right.
export function drawBossBar(g: Ctx, bar: BossBar, v: ViewState, top: number, text: TextCache): void {
  const max = v.w - v.safe.l - v.safe.r - 24, width = Math.min(300, max), x = v.w / 2 - width / 2;
  const color = bar.color || PINK, phases = Math.max(1, bar.phases);
  rect(g, x, top, width, 4, '#26363c');
  rect(g, x, top, width * Math.max(0, Math.min(1, bar.hp / Math.max(bar.max, 1e-6))), 4, color);
  for (let i = 1; i < phases; i++) rect(g, x + width * i / phases, top, 2, 4, '#07121d');
  fitted(text, g, upper(t('arena.boss_phase', {phase: bar.phase, phases})), x + width, top - 12, 90, 0.7, color,
    'right');
  fitted(text, g, upper(lineText(bar.name)), x, top - 12, width - 100, 0.7, color, 'left');
}

// The banner fades out over its last quarter second; its subtitle sits under it as a lower third.
export function drawBanner(g: Ctx, w: World, v: ViewState, y: number, text: TextCache): void {
  const b = w.broadcast.banner;
  if (!b || b.t <= 0) return;
  const max = v.w - v.safe.l - v.safe.r - 24, available = Math.min(440, max), alpha = g.globalAlpha;
  g.globalAlpha = alpha * Math.max(0, Math.min(1, b.t / 0.25));
  fitted(text, g, lineText(b.text), v.w / 2, y, available, 2, GOLD);
  if (b.sub) fitted(text, g, lineText(b.sub), v.w / 2, y + 20, available, 1, '#fff4d6');
  g.globalAlpha = alpha;
}

export function drawTransitionCard(g: Ctx, v: ViewState, next: string, text: TextCache): void {
  const max = v.w - v.safe.l - v.safe.r - 24;
  rect(g, 0, 0, v.w, v.h, '#07101bed');
  fitted(text, g, upper(t('arena.next_on')), v.w / 2, v.h / 2 - 22, max, 1, CYAN);
  fitted(text, g, next, v.w / 2, v.h / 2, max, 3, GOLD);
}

export function drawTouchSticks(g: Ctx, sticks: HudSticks): void {
  const alpha = g.globalAlpha;
  for (const [stick, color] of [[sticks.move, CYAN], [sticks.aim, GOLD]] as const) {
    if (!stick) continue;
    g.globalAlpha = alpha * 0.34; ring(g, stick.x, stick.y, sticks.radius, '#b6d9d2', 1.5);
    g.globalAlpha = alpha * 0.62;
    ring(g, stick.x + stick.dx * sticks.radius * 0.6, stick.y + stick.dy * sticks.radius * 0.6, 13, color, 2);
  }
  g.globalAlpha = alpha;
}

// Practice and tests don't count toward records; say so at the bottom centre of the screen, on a small dark plate so
// it reads cleanly over the bottom door and any room sign beneath it. On short screens with touch controls the perk
// and action buttons stand there (the HUD's max-height 500px layout, from 64 px left of centre), so the note sits
// just left of them.
export const testNoteShown = (records: boolean, opts: {testNote?: boolean}): boolean =>
  !records && opts.testNote !== false;

// What the note says: a themed room's practice is practice; Dev Mode's and the editor's runs are room tests.
export const testNoteLine = (kind: string): string => (kind === 'practice' ? 'arena.practice_note' : 'arena.test_note');

export function drawTestNote(g: Ctx, v: ViewState, text: TextCache, touch = false, line = 'arena.test_note'): void {
  const note = upper(t(line)), y = v.h - v.safe.b - 14, w = textWidth(note, 1), half = w / 2 + 5;
  const x = touch && v.h <= 500 ? Math.max(v.safe.l + 4 + half, v.w / 2 - 72 - half) : v.w / 2;
  rect(g, x - half, y - 3, w + 10, 13, '#07121dd9');
  text.draw(g, note, x, y, 1, '#83a6c0', 'center');
}

export function drawFlash(g: Ctx, v: ViewState, amount: number): void {
  if (amount <= 0) return;
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * Math.min(0.28, amount * 1.4);
  rect(g, 0, 0, v.w, v.h, '#dfffe6');
  g.globalAlpha = alpha;
}

// The mouse crosshair in world units (only inside the arena, never with touch).
export function drawCrosshair(g: Ctx, x: number, y: number): void {
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * 0.75;
  g.fillStyle = CYAN;
  g.fillRect(Math.round(x) - 8, Math.round(y), 5, 1); g.fillRect(Math.round(x) + 3, Math.round(y), 5, 1);
  g.fillRect(Math.round(x), Math.round(y) - 8, 1, 5); g.fillRect(Math.round(x), Math.round(y) + 3, 1, 5);
  rect(g, x - 1, y - 1, 2, 2, '#e8ffe6');
  g.globalAlpha = alpha;
}
