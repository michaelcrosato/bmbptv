// The drawing kit: sprites from pixel rows and palettes, the pixel font, and crisp shape helpers.
// All art in the game is drawn in code from data like this; there are no image files.
import {PIXEL_FONT, PIXEL_MARKS} from '../../content/content-api.ts';
import {upper} from '../../lang/lang-api.ts';

export type Ctx = CanvasRenderingContext2D;
export type Palette = Readonly<Record<string, string>>;
export type Sprite = HTMLCanvasElement;

export const INK = {cyan: '#6ef1d2', gold: '#ffd766', pink: '#ff678d', white: '#edf5dc', dark: '#07121d',
  red: '#f86a63', shadow: '#050c13'} as const;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function context2d(c: HTMLCanvasElement): Ctx {
  const g = c.getContext('2d');
  if (!g) throw new Error('Canvas 2D is not available');
  g.imageSmoothingEnabled = false;
  return g;
}

// One canvas pixel per character; '.' and characters missing from the palette stay transparent.
export function makeSprite(rows: readonly string[], pal: Palette): Sprite {
  const width = Math.max(...rows.map(r => r.length));
  const c = makeCanvas(width, rows.length), g = context2d(c);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = pal[row[x] as string];
      if (color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
    }
  });
  return c;
}

// The same sprite with every palette entry replaced by one colour (hit flashes).
export function tintPalette(pal: Palette, color: string): Palette {
  return Object.fromEntries(Object.keys(pal).map(k => [k, color]));
}

// Text in any language (plan 3.4): the 5x7 pixel font draws what it has; every run of characters it lacks goes to the
// device's font, matched in size (Chinese, Japanese and Korean at 12 px or more), so no character is ever skipped.
// Right-to-left text goes whole to the device's font, which orders and joins it.
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc\u200f\u202b\u202e\u2067]/;
const CJK = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;
const GLYPH = 6;   // a pixel glyph's advance, in font pixels

export interface TextRun { text: string; pixel: boolean }

interface Glyph { rows: readonly string[]; above?: readonly string[]; below?: readonly string[] }
const glyphs = new Map<string, Glyph | null>();

// A character's pixel glyph: its own, or a base capital with at most one mark above and one below (É, Ç, Ő, Ș).
function glyphOf(ch: string): Glyph | null {
  let g = glyphs.get(ch);
  if (g !== undefined) return g;
  g = null;
  const own = PIXEL_FONT[ch];
  if (own) g = {rows: own};
  else {
    const [base = '', ...marks] = [...ch.normalize('NFD')], rows = PIXEL_FONT[base];
    const found = marks.map(m => PIXEL_MARKS[m]);
    const above = found.filter(m => m?.above), below = found.filter(m => m?.below);
    if (rows && marks.length && found.every(Boolean) && above.length <= 1 && below.length <= 1) {
      g = {rows, above: above[0]?.above, below: below[0]?.below};
    }
  }
  glyphs.set(ch, g);
  return g;
}

const hasGlyph = (ch: string) => ch === ' ' || !!glyphOf(ch);

// Whether text is drawn by the pixel font alone, within its 7 rows (no marks above or below, no device font).
export const plainPixelText = (s: string): boolean => [...s].every(ch => ch === ' ' || !!PIXEL_FONT[ch]);

// Runs of characters the pixel font has and runs it lacks, in reading order (one run for right-to-left text).
export function textRuns(s: string): TextRun[] {
  if (RTL.test(s)) return [{text: s, pixel: false}];
  const runs: TextRun[] = [];
  for (const ch of s) {
    const pixel = hasGlyph(ch), last = runs[runs.length - 1];
    if (last && last.pixel === pixel) last.text += ch; else runs.push({text: ch, pixel});
  }
  return runs;
}

// Whether text draws wholly in the pixel font (as shown, in capitals); else part of it is in the device's own font,
// whose letters reach further above and below the line (Arabic, Chinese...).
export const inPixelFont = (text: string): boolean => textRuns(upper(text)).every(r => r.pixel);

// The device font for a run beside pixel text of size z: its capitals about as tall as the pixel font's 7 rows.
export function deviceFont(text: string, z: number): string {
  return `${Math.max(CJK.test(text) ? 12 : 9, Math.round(10 * z))}px system-ui, sans-serif`;
}

let measurer: Ctx | null | undefined;
function measureDevice(text: string, z: number): number {
  if (measurer === undefined) {
    try { measurer = context2d(makeCanvas(1, 1)); } catch { measurer = null; }
  }
  const font = deviceFont(text, z);
  if (!measurer) return [...text].length * parseInt(font, 10) * (CJK.test(text) ? 1 : 0.6);
  measurer.font = font;
  const width = measurer.measureText(text)?.width;
  return typeof width === 'number' ? Math.ceil(width) : [...text].length * parseInt(font, 10);
}

const runWidth = (r: TextRun, z: number) =>
  r.pixel ? [...r.text].length * GLYPH * z : measureDevice(r.text, z) + z;

export function textWidth(text: string, z: number): number {
  let w = 0;
  for (const r of textRuns(text)) w += runWidth(r, z);
  return Math.max(0, w - z);
}

// Draws text (already in capitals) with its left edge at x and its top at y.
export function paintText(g: Ctx, s: string, x: number, y: number, z: number, color: string, shadow: boolean): void {
  const rtl = RTL.test(s);
  const paint = (dx: number, dy: number, col: string) => {
    g.fillStyle = col;
    let cx = x;
    for (const r of textRuns(s)) {
      if (r.pixel) {
        for (const ch of r.text) {
          const glyph = glyphOf(ch);
          if (glyph) {
            const rows = (from: number, list: readonly string[]) => list.forEach((row, j) => {
              const top = y + (from + j) * z + dy;
              for (let i = 0; i < 5; i++) if (row[i] === '1') g.fillRect(cx + i * z + dx, top, z, z);
            });
            rows(0, glyph.rows);
            if (glyph.above) rows(-3, glyph.above);
            if (glyph.below) rows(7, glyph.below);
          }
          cx += GLYPH * z;
        }
        continue;
      }
      g.save();
      g.font = deviceFont(r.text, z);
      g.textBaseline = 'alphabetic';
      g.direction = rtl ? 'rtl' : 'ltr';
      g.textAlign = rtl ? 'right' : 'left';
      const w = runWidth(r, z);
      g.fillText(r.text, (rtl ? cx + w : cx) + dx, y + 7 * z + dy);
      g.restore();
      cx += w;
    }
  };
  if (shadow) paint(z, z, INK.shadow);
  paint(0, 0, color);
}

// Pixel-font text. z is the pixel size; align is relative to x.
export function pxText(g: Ctx, text: string | number, x: number, y: number, z = 2, color: string = INK.white,
  align: 'left' | 'center' | 'right' = 'left', shadow = true): void {
  const s = upper(String(text));
  if (align === 'center') x -= textWidth(s, z) / 2;
  if (align === 'right') x -= textWidth(s, z);
  paintText(g, s, Math.round(x), Math.round(y), z, color, shadow);
}

export function rect(g: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function line(g: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, width = 1): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(Math.round(x1), Math.round(y1));
  g.lineTo(Math.round(x2), Math.round(y2));
  g.stroke();
}

export function ellipse(g: Ctx, x: number, y: number, rx: number, ry: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
  g.fill();
}

// A 12-sided pixel ring (the legacy look for range and pickup rings).
export function ring(g: Ctx, x: number, y: number, r: number, color: string, width = 2): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  for (let i = 0; i <= 12; i++) {
    const a = i * Math.PI * 2 / 12;
    const xx = Math.round(x + Math.cos(a) * r), yy = Math.round(y + Math.sin(a) * r);
    if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy);
  }
  g.stroke();
}

// Draw a sprite centred at (x, y), scaled by z, optionally mirrored.
export function drawSprite(g: Ctx, s: Sprite, x: number, y: number, z = 2, flip = false): void {
  const w = s.width * z, h = s.height * z;
  if (!flip) { g.drawImage(s, Math.round(x - w / 2), Math.round(y - h / 2), w, h); return; }
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(-1, 1);
  g.drawImage(s, Math.round(-w / 2), Math.round(-h / 2), w, h);
  g.restore();
}

// Pixel text shrunk to fit a width (never larger than `size`).
export function fittedText(g: Ctx, label: string, x: number, y: number, maxWidth: number, size = 2,
  color: string = INK.white, align: 'left' | 'center' | 'right' = 'center', shadow = true): void {
  const shown = upper(label);   // measured as drawn: pxText shows capitals
  pxText(g, shown, x, y, Math.min(size, maxWidth / Math.max(1, textWidth(shown, 1))), color, align, shadow);
}

// A dashed straight line; the dash pattern is cleared afterwards.
export function dashedLine(g: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, width: number,
  dash: readonly number[]): void {
  g.setLineDash(dash as number[]);
  line(g, x1, y1, x2, y2, color, width);
  g.setLineDash([]);
}

// A five-point star outline with a faint fill (the protection pickup and its orbiting stars).
export function star(g: Ctx, x: number, y: number, r: number, color: string): void {
  const alpha = g.globalAlpha;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.44 : r;
    if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = color; g.globalAlpha = alpha * 0.2; g.fill();
  g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = 1.7; g.lineJoin = 'round'; g.stroke();
}

// A stroked ellipse outline.
export function ellipseRing(g: Ctx, x: number, y: number, rx: number, ry: number, color: string, width: number): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.stroke();
}
