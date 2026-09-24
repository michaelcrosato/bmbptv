// The keep's floor, painted once: worn flagstones from a fixed seed (the same pattern every time), the ceremonial
// carpet, inlaid rings, generator bases, debris and skulls. Also the torch glow sprite.
import {context2d, makeCanvas, type Ctx, type Sprite} from '../../../render/render-api.ts';
import {GNT_SOURCES} from '../gauntlet.data.ts';
import {gntRune} from './gauntlet-shapes-view.ts';

// The legacy floor generator (geoRandom): the call order below defines the pattern.
export function gntSeeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tiles(c: Ctx, rand: () => number): void {
  for (let y = 64; y < 492; y += 32) {
    for (let x = 56; x < 904; x += 32) {
      const v = rand();
      c.fillStyle = '#171e1d'; c.fillRect(x, y, 32, 32);
      c.fillStyle = v < 0.2 ? '#343a36' : v < 0.65 ? '#3b4039' : '#414439'; c.fillRect(x + 1, y + 1, 30, 30);
      c.fillStyle = '#565b492c'; c.fillRect(x + 2, y + 2, 28, 2);
      c.fillStyle = '#1c252446'; c.fillRect(x + 2, y + 29, 29, 2);
      if (rand() < 0.18) {
        c.strokeStyle = '#252d29'; c.lineWidth = 1; c.beginPath();
        c.moveTo(x + 9, y + 2); c.lineTo(x + 13, y + 11); c.lineTo(x + 8, y + 17); c.stroke();
      }
      if (rand() < 0.25) { c.fillStyle = '#73785328'; c.fillRect(x + rand() * 22 + 3, y + rand() * 22 + 3, 3, 2); }
    }
  }
}

function decor(c: Ctx, rand: () => number): void {
  c.fillStyle = '#471f2c'; c.fillRect(378, 122, 204, 137);
  c.strokeStyle = '#ae855533'; c.lineWidth = 4; c.strokeRect(383, 127, 194, 127);
  c.fillStyle = '#782e393d';
  for (let y = 129; y < 249; y += 9) c.fillRect(386, y, 188, 3);
  gntRune(c, 480, 192, 51, '#d3b16d66');
  gntRune(c, 480, 392, 43, '#81987e36');
  for (const src of GNT_SOURCES) {
    c.fillStyle = '#10191860'; c.beginPath(); c.ellipse(src.x, src.y + 8, 55, 31, 0, 0, Math.PI * 2); c.fill();
    gntRune(c, src.x, src.y, 37, '#62958044');
  }
  for (let i = 0; i < 90; i++) {
    const x = 70 + rand() * 815, y = 87 + rand() * 386;
    if (x > 330 && x < 630 && y < 300) continue;
    if (rand() < 0.5) {
      c.fillStyle = '#54634355'; c.fillRect(x, y, rand() * 8 + 2, 2); c.fillRect(x + 2, y - 2, 2, 5);
    } else { c.fillStyle = '#77736455'; c.fillRect(x, y, 3, 2); }
  }
  c.save();
  c.globalAlpha = 0.34;
  for (const [x, y] of [[98, 362], [856, 155], [248, 113], [691, 469]] as const) {
    c.fillStyle = '#bdaf8a'; c.fillRect(x - 3, y - 3, 6, 6);
    c.fillStyle = '#252820'; c.fillRect(x - 2, y - 1, 1, 2); c.fillRect(x + 1, y - 1, 1, 2);
    c.fillStyle = '#aaa388'; c.fillRect(x - 10, y + 8, 14, 2);
  }
  c.restore();
}

let floorCanvas: Sprite | null = null;
let torchGlow: Sprite | null = null;

export function gntFloorSprite(): Sprite {
  if (floorCanvas) return floorCanvas;
  const canvas = makeCanvas(960, 560), c = context2d(canvas), rand = gntSeeded(19585);
  c.imageSmoothingEnabled = true;
  c.fillStyle = '#141717';
  c.fillRect(0, 0, 960, 560);
  tiles(c, rand);
  decor(c, rand);
  floorCanvas = canvas;
  return canvas;
}

// The painted floor inside the rail (the rail's own fill and grid frame it, as in the legacy keep).
export function gntDrawFloor(g: Ctx): boolean {
  g.drawImage(gntFloorSprite(), 72, 82, 816, 395, 72, 82, 816, 395);
  return true;
}

export function gntTorchSprite(): Sprite {
  if (torchGlow) return torchGlow;
  const canvas = makeCanvas(192, 192), c = context2d(canvas), grad = c.createRadialGradient(96, 96, 0, 96, 96, 96);
  grad.addColorStop(0, '#ffcc753b');
  grad.addColorStop(0.28, '#dc9a4924');
  grad.addColorStop(1, '#dc7a2300');
  c.fillStyle = grad;
  c.fillRect(0, 0, 192, 192);
  torchGlow = canvas;
  return canvas;
}
