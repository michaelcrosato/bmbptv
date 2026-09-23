import { TAU } from '../core/constants.js';
import { pxText, rect, textWidth } from './font.js';
import { ICONS, makeSprite } from './sprites.js';
import { pres } from '../ui/state.js';
// Title-screen art is drawn at startup with the arena's pixel tools, so the menus need no image files.
export const SHOW_INK = '#07121b',
  SHOW_PINK = '#ed2998',
  SHOW_GOLD = '#ffdb37',
  SHOW_CREAM = '#fff0bd';
export const HOST_SPRITE = makeSprite(
  [
    '...........ooooo..............',
    '.........oohhhhhoooo..........',
    '........ohhhhhhHhhhhoo........',
    '.......ohhhHhhhhhhhhhho.......',
    '.......ohHhhhhhhhhhhhHho......',
    '.......ohhsssssssshhhho.......',
    '.......ohsssssssssssHho.......',
    '........osssHHssHHssso........',
    '........ossseesseessso........',
    '....ooo.osssssSSssssso........',
    '...oKKKoossswwwwwwssso........',
    '...oKKKoossssmmmmsssso........',
    '...okKKo.oSssssssssSo.........',
    '....okko..ooSssssSoo..........',
    '....okko....oSSSSo............',
    '...ossso...owwwwwwo...........',
    '..ossssso.ooowggwooo.....oo...',
    '..oSsssSoppbwggwbppo....osso..',
    '..ooSSoopppbwggwbpppo..ossso..',
    '...opppppppbwggwbppppooossSo..',
    '...opppppppbbwggbbpppppppSo...',
    '....oPpppppbbwggbbppppppPo....',
    '.....oPppppbbwggbbppppPoo.....',
    '......opppybbwggbbpppPo.......',
    '......oppyybbwggbbppppo.......',
    '......opppbbbwggwbbpppo.......',
    '......oPppbbwwggwwbbpPo.......',
    '......oPppbwwwggwwwbpPo.......',
    '......oPPpbwwwwwwwwbPPo.......',
    '......oPPpbwwwwwwwwbPPo.......',
  ],
  {
    o: SHOW_INK,
    h: '#c5ccd6',
    H: '#7d8796',
    s: '#f2bf93',
    S: '#c88b62',
    e: '#1a1a2e',
    w: '#fff7e8',
    m: '#6b1030',
    p: '#ff3aa8',
    P: '#b81a74',
    b: '#1d4fe0',
    g: SHOW_GOLD,
    y: SHOW_GOLD,
    k: '#2a2f3a',
    K: '#9aa4b4',
  },
);
export const SHOW_STAR = makeSprite(
  ['....o....', '...oyo...', '...oyo...', 'ooooyoooo', 'oyyyyyyyo', '.oyyyyyo.', '..oyyyo..', '.oyyoyyo.', '.oo...oo.'],
  { o: SHOW_INK, y: SHOW_GOLD },
);
/**
 * A w x h canvas: `into` (a <canvas> from index.html) or a new one.
 * @param {number} w
 * @param {number} h
 * @returns {[HTMLCanvasElement, CanvasRenderingContext2D]}
 */
export function showCanvas(w, h, into = document.createElement('canvas')) {
  const c = into;
  c.width = w;
  c.height = h;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  g.imageSmoothingEnabled = false;
  return [c, g];
}
/**
 * A seeded random number generator (the same pictures every time).
 * @param {number} seed
 * @returns {() => number}
 */
export function showRandom(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export function showPaperTile() {
  const [c, g] = showCanvas(64, 64),
    rand = showRandom(11);
  rect(0, 0, 64, 64, '#0b44d6', g);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const r = rand();
      if (((x + y) % 8 === 0 && r < 0.3) || ((x - y + 64) % 8 === 0 && r < 0.12) || r < 0.015)
        rect(x, y, 1, 1, r < 0.006 ? '#041a66' : '#0834b4', g);
    }
  return c;
}
export function showPaper() {
  return pres.showPaperURL || (pres.showPaperURL = showPaperTile().toDataURL());
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} cx
 * @param {number} cy
 * @param {number} rIn
 * @param {number} rOut
 * @param {number} spikes
 * @param {string} color
 */
export function showBurst(g, cx, cy, rIn, rOut, spikes, color) {
  for (let y = Math.floor(cy - rOut); y <= cy + rOut; y++)
    for (let x = Math.floor(cx - rOut); x <= cx + rOut; x++) {
      const dx = x + 0.5 - cx,
        dy = y + 0.5 - cy,
        a = ((Math.atan2(dy, dx) / TAU + 1) * spikes) % 1,
        edge = rIn + (rOut - rIn) * Math.abs(a * 2 - 1);
      if (dx * dx + dy * dy <= edge * edge) rect(x, y, 1, 1, color, g);
    }
}
/**
 * @param {string} label
 * @param {number} z
 * @param {string} color
 */
export function showGlyphs(label, z, color) {
  const [c, g] = showCanvas(textWidth(label, z), 7 * z);
  pxText(label, 0, 0, z, color, 'left', false, g);
  return c;
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {HTMLCanvasElement} img
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
export function showRing(g, img, x, y, r, sx = 0, sy = 0) {
  for (let oy = -r; oy <= r; oy++)
    for (let ox = -r; ox <= r; ox++) if (ox * ox + oy * oy <= r * r + r) g.drawImage(img, x + ox + sx, y + oy + sy);
}
/**
 * @param {HTMLCanvasElement} img
 * @param {number} from
 * @param {string} color
 */
export function showShade(img, from, color) {
  const g = /** @type {CanvasRenderingContext2D} */ (img.getContext('2d'));
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = color;
  g.fillRect(0, Math.ceil(img.height * from), img.width, img.height);
  return g;
}
// Gold letters on a pink sticker with an ink edge, matching the arena's marquee sign.
/**
 * @param {CanvasRenderingContext2D} g
 * @param {string} label
 * @param {number} cx
 * @param {number} y
 * @param {number} z
 */
export function showWord(g, label, cx, y, z) {
  const x = Math.round(cx - textWidth(label, z) / 2),
    ink = showGlyphs(label, z, SHOW_INK),
    face = showGlyphs(label, z, SHOW_GOLD);
  showShade(face, 0.58, '#f0a91c');
  showRing(g, ink, x, y, 5, 2, 3);
  showRing(g, ink, x, y, 5);
  showRing(g, showGlyphs(label, z, SHOW_PINK), x, y, 4);
  showRing(g, ink, x, y, 1);
  g.drawImage(face, x, y);
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} cx
 * @param {number} y
 * @param {number} z
 */
export function showTV(g, cx, y, z) {
  const x = Math.round(cx - textWidth('TV', z) / 2),
    ink = showGlyphs('TV', z, SHOW_INK),
    face = showGlyphs('TV', z, '#1d4fe0'),
    fg = showShade(face, 0.55, '#1438b8');
  fg.fillStyle = '#8fb6ff';
  for (let yy = 1; yy < face.height; yy += 3)
    for (let xx = yy % 6 === 1 ? 1 : 2; xx < face.width; xx += 3) fg.fillRect(xx, yy, 1, 1);
  showRing(g, ink, x, y, 4, 2, 3);
  showRing(g, ink, x, y, 4);
  showRing(g, showGlyphs('TV', z, SHOW_GOLD), x, y, 3);
  showRing(g, ink, x, y, 1);
  g.drawImage(face, x, y);
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {string} label
 * @param {number} cx
 * @param {number} y
 */
export function showBanner(g, label, cx, y) {
  const tw = textWidth(label, 1),
    w = tw + 14,
    h = 13,
    x = Math.round(cx - w / 2);
  for (const tx of [x - 10, x + w + 2]) {
    rect(tx, y + 4, 8, h, SHOW_INK, g);
    rect(tx + 1, y + 5, 6, h - 2, '#e4cf95', g);
  }
  rect(x + 2, y + 3, w, h, SHOW_INK, g);
  rect(x - 1, y - 1, w + 2, h + 2, SHOW_INK, g);
  rect(x, y, w, h, SHOW_CREAM, g);
  rect(x, y + h - 2, w, 2, '#e4cf95', g);
  pxText(label, Math.round(cx - tw / 2), y + 3, 1, SHOW_INK, 'left', false, g);
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 */
export function showStar(g, x, y) {
  g.drawImage(SHOW_STAR, 0, 0, 9, 9, x, y, 18, 18);
}
/**
 * @param {boolean} stacked The tall splash logo (true) or the wide one beside the menu.
 * @param {HTMLCanvasElement} [into]
 */
export function showLogoArt(stacked, into) {
  if (stacked) {
    const [c, g] = showCanvas(256, 188, into);
    showBurst(g, 128, 116, 36, 64, 14, SHOW_GOLD);
    showBurst(g, 128, 116, 24, 44, 14, SHOW_PINK);
    showWord(g, 'BIG MONEY', 128, 10, 4);
    showWord(g, 'BIG PRIZES', 128, 48, 4);
    showTV(g, 128, 86, 9);
    showBanner(g, 'THE BROADCAST CIRCUIT', 128, 162);
    showStar(g, 214, 92);
    showStar(g, 6, 132);
    showStar(g, 226, 160);
    return c;
  }
  const [c, g] = showCanvas(292, 94, into);
  showBurst(g, 240, 40, 22, 42, 12, SHOW_GOLD);
  showBurst(g, 240, 40, 15, 29, 12, SHOW_PINK);
  showWord(g, 'BIG MONEY', 90, 10, 3);
  showWord(g, 'BIG PRIZES', 99, 40, 3);
  showTV(g, 240, 19, 6);
  showBanner(g, 'THE BROADCAST CIRCUIT', 112, 74);
  showStar(g, 179, 0);
  showStar(g, 262, 70);
  return c;
}
// The host, his podium and a pile of the arena's own prize sprites; the left half stays clear for the menu.
/** @param {HTMLCanvasElement} [into] */
export function showStageArt(into) {
  const W = 334,
    H = 188,
    L = 180,
    [c, g] = showCanvas(W, H, into),
    rand = showRandom(29),
    r =
      /**
       * A filled rectangle on the stage art.
       * @param {number} x
       * @param {number} y
       * @param {number} w
       * @param {number} h
       * @param {string} col
       */
      (x, y, w, h, col) => rect(x, y, w, h, col, g);
  // WHY: createPattern returns null only for an undecoded image; a drawn canvas is always ready.
  g.fillStyle = /** @type {CanvasPattern} */ (g.createPattern(showPaperTile(), 'repeat'));
  g.fillRect(0, 0, W, H);
  for (let x = L; x < W; x++) {
    const f = (x - L) % 14;
    r(x, 0, 1, H, f < 2 ? '#0a2a9c' : f < 6 ? '#1238c6' : f < 10 ? '#1d4fe0' : f < 12 ? '#3d6cf2' : '#1238c6');
  }
  r(L - 3, 0, 3, H, '#0a2a9c');
  r(L - 4, 0, 1, H, SHOW_INK);
  for (const bx of [214, 300])
    for (let y = 12; y < 124; y++) {
      const half = 3 + y * 0.3;
      for (let x = Math.round(bx - half); x <= bx + half; x++)
        if ((x + y) % 2 === 0 && (y % 2 === 0 || Math.abs(x - bx) < half * 0.55)) r(x, y, 1, 1, SHOW_GOLD);
    }
  const confetti = ['#ff3aa8', SHOW_GOLD, '#61e5cd', SHOW_CREAM, '#ff8a3d'];
  for (let i = 0; i < 46; i++) {
    const x = L + 4 + Math.floor(rand() * (W - L - 8)),
      y = 16 + Math.floor(rand() * 104),
      col = confetti[i % confetti.length];
    if (rand() < 0.5) r(x, y, 2, 3, col);
    else r(x, y, 3, 2, col);
  }
  r(L - 4, 0, W - L + 4, 11, SHOW_PINK);
  r(L - 4, 9, W - L + 4, 2, '#b81a74');
  for (let x = L - 4; x < W; x += 10) {
    for (let y = 0; y < 5; y++) {
      const w = Math.round(Math.sqrt(1 - (y / 5) ** 2) * 5);
      r(x + 5 - w, 11 + y, w * 2, 1, SHOW_PINK);
    }
    r(x + 4, 4, 2, 2, SHOW_CREAM);
  }
  g.drawImage(
    HOST_SPRITE,
    0,
    0,
    HOST_SPRITE.width,
    HOST_SPRITE.height,
    208,
    26,
    HOST_SPRITE.width * 3,
    HOST_SPRITE.height * 3,
  );
  const px = 194,
    pw = 116,
    py = 112,
    mid = px + pw / 2;
  r(px + 4, py + 4, pw, H - py, '#05102e');
  r(px, py, pw, H - py, SHOW_INK);
  r(px + 3, py + 3, pw - 6, 7, SHOW_GOLD);
  for (let x = px + 6, n = 0; x < px + pw - 6; x += 8, n++) r(x, py + 5, 4, 3, n % 3 ? SHOW_CREAM : '#b98c27');
  r(px + 3, py + 12, pw - 6, H - py - 12, '#163bc8');
  r(px + 3, py + 12, pw - 6, 2, '#4168f0');
  showBurst(g, mid, 140, 11, 24, 12, SHOW_GOLD);
  showBurst(g, mid, 140, 7, 15, 12, SHOW_PINK);
  showRing(g, showGlyphs('$', 3, SHOW_INK), mid - 7, 130, 1);
  g.drawImage(showGlyphs('$', 3, SHOW_CREAM), mid - 7, 130);
  r(L - 4, 174, W - L + 4, 14, '#c01d7c');
  for (let x = L; x < W; x += 12) r(x, 176, 2, 12, '#8e1560');
  r(L - 4, 174, W - L + 4, 2, SHOW_PINK);
  const icon = (/** @type {string} */ name, /** @type {number} */ x, /** @type {number} */ y) => {
    const i = ICONS[name];
    g.drawImage(i, 0, 0, i.width, i.height, x, y, i.width * 3, i.height * 3);
  };
  icon('cash', 164, 162);
  icon('cash', 170, 148);
  icon('toaster', 204, 150);
  icon('gold', 268, 164);
  icon('gold', 298, 156);
  icon('tv', 290, 122);
  for (const [x, y] of [
    [186, 40],
    [322, 58],
    [176, 96],
    [262, 20],
  ]) {
    r(x - 2, y, 5, 1, SHOW_CREAM);
    r(x, y - 2, 1, 5, SHOW_CREAM);
  }
  return c;
}
