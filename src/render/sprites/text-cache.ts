// Pixel-font labels rendered once and reused: a floating "$1,500" or a "P2 / YOU" tag costs one drawImage per
// frame instead of a rectangle per lit font cell. The oldest labels are dropped past the cap.
import {upper} from '../../lang/lang-api.ts';
import {context2d, INK, makeCanvas, paintText, plainPixelText, textRuns, textWidth, type Ctx,
  type Sprite} from './pixel-kit.ts';

const CAP = 400;

// A label at scale `z` (1 for pixel-font text, which is drawn scaled; the real size for text with device-font runs,
// which would blur if scaled), with room above and below for accents and descenders.
function paintLabel(text: string, color: string, shadow: boolean, z: number): Sprite {
  const pad = labelPad(text, z);
  const c = makeCanvas(textWidth(text, z) + z, 8 * z + 2 * pad), g = context2d(c);
  paintText(g, text, 0, pad, z, color, shadow);
  return c;
}

const isPixelText = (text: string) => textRuns(text).every(r => r.pixel);
// Room above and below the 7 rows for accents, cedillas and the device font's marks; none for plain pixel text.
const labelPad = (text: string, z: number) => (plainPixelText(text) ? 0 : 3 * z);

export class TextCache {
  private readonly labels = new Map<string, Sprite>();

  // Same placement as pxText: z is the pixel size, align is relative to x.
  draw(g: Ctx, text: string | number, x: number, y: number, z = 1, color: string = INK.white,
    align: 'left' | 'center' | 'right' = 'left', shadow = true): void {
    const s = upper(String(text));
    if (!s) return;
    const scale = isPixelText(s) ? 1 : z;     // pixel text is drawn once and scaled; device-font text at its size
    const key = `${color}|${shadow ? 1 : 0}|${scale}|${s}`;
    let label = this.labels.get(key);
    if (!label) {
      label = paintLabel(s, color, shadow, scale);
      this.labels.set(key, label);
      if (this.labels.size > CAP) this.labels.delete(this.labels.keys().next().value as string);
    }
    const w = textWidth(s, z), k = z / scale, pad = labelPad(s, z);
    if (align === 'center') x -= w / 2; else if (align === 'right') x -= w;
    g.drawImage(label, Math.round(x), Math.round(y - pad), label.width * k, label.height * k);
  }

  get size(): number { return this.labels.size; }
}
