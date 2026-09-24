// A stand-in 2D canvas for drawing in Node (tools/stress.test.ts): every call is accepted, except the ones Chromium
// rejects with an exception, which throw here too. A frame that throws stops the frame loop (BROADCAST INTERRUPTED),
// while silent problems (NaN coordinates, an unknown fill colour) only draw nothing, as in the browser.
const COLOR = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgb|rgba|hsl|hsla)\([^()]*\)|[a-z]+)$/i;
const finite = (...a: unknown[]) => a.every(x => typeof x === 'number' && Number.isFinite(x));

class CanvasError extends Error {}
const fail = (text: string): never => { throw new CanvasError(`canvas: ${text}`); };

function gradient(): {addColorStop(offset: number, color: string): void} {
  return {addColorStop(offset, color) {
    if (!finite(offset)) fail(`addColorStop(${offset}) is not finite`);
    if (offset < 0 || offset > 1) fail(`addColorStop(${offset}) is outside 0..1`);
    if (!COLOR.test(String(color).trim())) fail(`addColorStop colour ${JSON.stringify(color)} does not parse`);
  }};
}

// Drawing a canvas with no pixels throws (InvalidStateError).
function source(img: unknown, call: string): void {
  const c = img as {width?: number; height?: number; stressCanvas?: boolean} | null;
  if (!c || typeof c !== 'object') fail(`${call} of ${String(img)}`);
  else if (c.stressCanvas && (!c.width || !c.height)) fail(`${call} of a ${c.width}x${c.height} canvas`);
}

function pixels(w: number, h: number, call: string): {data: Uint8ClampedArray; width: number; height: number} {
  if (!finite(w, h)) fail(`${call}(${w}, ${h}) is not finite`);
  if (!Math.trunc(w) || !Math.trunc(h)) fail(`${call} of ${w}x${h} pixels`);
  return {data: new Uint8ClampedArray(Math.abs(Math.trunc(w) * Math.trunc(h)) * 4), width: w, height: h};
}

const CALLS: Record<string, (...a: never[]) => unknown> = {
  arc: (x: number, y: number, r: number, a: number, b: number) => {
    if (finite(x, y, r, a, b) && r < 0) fail(`arc radius ${r}`);
  },
  arcTo: (x1: number, y1: number, x2: number, y2: number, r: number) => {
    if (finite(x1, y1, x2, y2, r) && r < 0) fail(`arcTo radius ${r}`);
  },
  ellipse: (x: number, y: number, rx: number, ry: number, rot: number, a: number, b: number) => {
    if (finite(x, y, rx, ry, rot, a, b) && (rx < 0 || ry < 0)) fail(`ellipse radii ${rx}, ${ry}`);
  },
  roundRect: (x: number, y: number, w: number, h: number, r: unknown) => {
    const radii: unknown[] = Array.isArray(r) ? r : [r];
    if (finite(x, y, w, h) && radii.some(q => typeof q === 'number' && q < 0)) fail(`roundRect radii ${radii}`);
  },
  createLinearGradient: (...a: number[]) => (finite(...a) ? gradient() : fail(`createLinearGradient(${a})`)),
  createConicGradient: (...a: number[]) => (finite(...a) ? gradient() : fail(`createConicGradient(${a})`)),
  createRadialGradient: (...a: number[]) => {
    if (!finite(...a)) fail(`createRadialGradient(${a}) is not finite`);
    if ((a[2] as number) < 0 || (a[5] as number) < 0) fail(`createRadialGradient radius (${a})`);
    return gradient();
  },
  drawImage: (img: unknown) => { source(img, 'drawImage'); },
  createPattern: (img: unknown) => { source(img, 'createPattern'); return {setTransform: () => undefined}; },
  getImageData: (_x: number, _y: number, w: number, h: number) => pixels(w, h, 'getImageData'),
  createImageData: (w: number, h: number) => pixels(w, h, 'createImageData'),
  putImageData: (_d: unknown, x: number, y: number) => { if (!finite(x, y)) fail('putImageData'); },
  measureText: () => ({width: 10, actualBoundingBoxAscent: 7, actualBoundingBoxDescent: 2}),
  getTransform: () => ({a: 1, b: 0, c: 0, d: 1, e: 0, f: 0}),
  getLineDash: () => [],
  isPointInPath: () => false,
};

// A canvas whose size follows the DOM's rules (NaN becomes 0) and whose context throws like Chromium's.
export function stressCanvas(): HTMLCanvasElement {
  let width = 300, height = 150, ctx: CanvasRenderingContext2D | null = null;
  const size = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : 0; };
  const canvas = {
    stressCanvas: true, style: {},
    get width() { return width; }, set width(v: number) { width = size(v); },
    get height() { return height; }, set height(v: number) { height = size(v); },
    getContext: () => (ctx ??= stressContext(canvas)),
    toDataURL: () => 'data:,',
  };
  return canvas as unknown as HTMLCanvasElement;
}

function stressContext(canvas: unknown): CanvasRenderingContext2D {
  const state: Record<string, unknown> = {canvas, globalAlpha: 1, lineWidth: 1, filter: 'none',
    font: '10px sans-serif'};
  return new Proxy(state, {
    get: (target, key: string) => (key in target ? target[key] : CALLS[key] ?? (() => undefined)),
    set: (target, key: string, value) => { target[key] = value; return true; },
  }) as unknown as CanvasRenderingContext2D;
}

// Views make their own canvases through document.createElement('canvas'); Node has no document.
export function installStressDocument(): () => void {
  const g = globalThis as {document?: unknown}, saved = g.document;
  g.document = {createElement: () => stressCanvas()};
  return () => { g.document = saved; };
}
