// The drawing kit: sprites from pixel rows and palettes, the pixel font, and crisp shape helpers.
// All art in the game is drawn in code from data like this; there are no image files.
import {PIXEL_FONT} from '../../content/content-api.ts';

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

export function textWidth(text: string, z: number): number { return Math.max(0, text.length * 6 - 1) * z; }

// Pixel-font text. z is the pixel size; align is relative to x.
export function pxText(g: Ctx, text: string | number, x: number, y: number, z = 2, color: string = INK.white,
  align: 'left' | 'center' | 'right' = 'left', shadow = true): void {
  const s = String(text).toUpperCase();
  if (align === 'center') x -= textWidth(s, z) / 2;
  if (align === 'right') x -= textWidth(s, z);
  x = Math.round(x);
  y = Math.round(y);
  const paint = (dx: number, dy: number, col: string) => {
    g.fillStyle = col;
    for (let n = 0; n < s.length; n++) {
      const rows = PIXEL_FONT[s[n] as string];
      if (!rows) continue;
      for (let j = 0; j < 7; j++) {
        const row = rows[j] as string;
        for (let i = 0; i < 5; i++) if (row[i] === '1') g.fillRect(x + n * 6 * z + i * z + dx, y + j * z + dy, z, z);
      }
    }
  };
  if (shadow) paint(z, z, INK.shadow);
  paint(0, 0, color);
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
  color: string = INK.white, align: 'left' | 'center' | 'right' = 'center'): void {
  pxText(g, label, x, y, Math.min(size, maxWidth / Math.max(1, textWidth(label, 1))), color, align);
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
