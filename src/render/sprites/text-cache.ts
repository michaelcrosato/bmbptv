// Pixel-font labels rendered once and reused: a floating "$1,500" or a "P2 / YOU" tag costs one drawImage per
// frame instead of a rectangle per lit font cell. The oldest labels are dropped past the cap.
import {PIXEL_FONT} from '../../content/content-api.ts';
import {context2d, INK, makeCanvas, textWidth, type Ctx, type Sprite} from './pixel-kit.ts';

const CAP = 400;

function paintLabel(text: string, color: string, shadow: boolean): Sprite {
  const w = textWidth(text, 1);
  const c = makeCanvas(w + 1, 8), g = context2d(c);
  const paint = (dx: number, dy: number, col: string) => {
    g.fillStyle = col;
    for (let n = 0; n < text.length; n++) {
      const rows = PIXEL_FONT[text[n] as string];
      if (!rows) continue;
      for (let j = 0; j < 7; j++) {
        const row = rows[j] as string;
        for (let i = 0; i < 5; i++) if (row[i] === '1') g.fillRect(n * 6 + i + dx, j + dy, 1, 1);
      }
    }
  };
  if (shadow) paint(1, 1, INK.shadow);
  paint(0, 0, color);
  return c;
}

export class TextCache {
  private readonly labels = new Map<string, Sprite>();

  // Same placement as pxText: z is the pixel size, align is relative to x.
  draw(g: Ctx, text: string | number, x: number, y: number, z = 1, color: string = INK.white,
    align: 'left' | 'center' | 'right' = 'left', shadow = true): void {
    const s = String(text).toUpperCase();
    if (!s) return;
    const key = `${color}|${shadow ? 1 : 0}|${s}`;
    let label = this.labels.get(key);
    if (!label) {
      label = paintLabel(s, color, shadow);
      this.labels.set(key, label);
      if (this.labels.size > CAP) this.labels.delete(this.labels.keys().next().value as string);
    }
    const w = textWidth(s, z);
    if (align === 'center') x -= w / 2; else if (align === 'right') x -= w;
    g.drawImage(label, Math.round(x), Math.round(y), label.width * z, label.height * z);
  }

  get size(): number { return this.labels.size; }
}
