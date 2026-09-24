// The show art for the menus, painted once with the arena's own tools (legacy drawShowArt, 7984-8049): the
// halftone paper, the BIG MONEY / BIG PRIZES / TV lettering on a gold starburst with its ribbon, and the stage with
// the host, curtains, bulbs, confetti, the podium and the prize shelf. Pixel scale; the UI enlarges it.
import {context2d, makeCanvas, makeSprite, pxText, rect, textWidth, type Ctx,
  type Sprite} from '../sprites/pixel-kit.ts';
import {buildIcons} from '../sprites/sprite-cache.ts';
import {SHOW_HOST_PALETTE, SHOW_HOST_ROWS, SHOW_SPARK_ROWS} from '../sprites/sprite-rows.data.ts';

const INK = '#07121b', PINK = '#ff169c', ROSE = '#b0086c', GOLD = '#ffdb37', AMBER = '#d99a12', CREAM = '#fff4d6';
const CYAN = '#6ef1d2';
const GOLDS: readonly [string, string, string] = ['#fff7b8', GOLD, '#f0a91b'];
const BLUES: readonly [string, string, string] = ['#9dbcff', '#3b6cff', '#1b3fc4'];
type Paint = (x: number, y: number, w: number, h: number, color: string) => void;

function sheet(w: number, h: number, draw: (g: Ctx, r: Paint, w: number, h: number) => void): Sprite {
  const c = makeCanvas(w, h), g = context2d(c);
  draw(g, (x, y, width, height, color) => rect(g, x, y, width, height, color), w, h);
  return c;
}

// Hard-edged polygon fill: every pixel is one solid colour, as in the sprites.
export function fillPoly(g: Ctx, pts: readonly (readonly [number, number])[], color: string): void {
  g.fillStyle = color;
  const ys = pts.map(q => q[1]);
  for (let y = Math.floor(Math.min(...ys)); y < Math.ceil(Math.max(...ys)); y++) {
    const xs: number[] = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length] as readonly [number, number];
      if ((a[1] <= y + 0.5) !== (b[1] <= y + 0.5)) xs.push(a[0] + (y + 0.5 - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    });
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      g.fillRect(Math.round(xs[i] as number), y, Math.round(xs[i + 1] as number) - Math.round(xs[i] as number), 1);
    }
  }
}

function burst(g: Ctx, x: number, y: number, outer: number, inner: number, points: number, color: string): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / points, d = i % 2 ? inner : outer;
    pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
  }
  fillPoly(g, pts, color);
}

function halftone(r: Paint, w: number, h: number, z = 1): void {
  r(0, 0, w, h, '#0a40d8');
  for (let y = 0; y < h; y += 4 * z) for (let x = y / z % 8 ? 2 * z : 0; x < w; x += 4 * z) r(x, y, z, z, '#0633b8');
}

function glyphs(label: string, z: number, color: string): Sprite {
  const c = makeCanvas(textWidth(label, z), 7 * z);
  pxText(context2d(c), label, 0, 0, z, color, 'left', false);
  return c;
}

// Title lettering: font glyphs with an ink outline, a pink drop, and a banded fill.
function title(g: Ctx, label: string, x: number, y: number, z: number, bands: readonly [string, string, string],
  edge = 2, drop = 3): void {
  const left = Math.round(x - textWidth(label, z) / 2);
  const stamp = (color: string, shift: number, size: number) => {
    const c = glyphs(label, z, color);
    for (let dy = -size; dy <= size; dy++) {
      for (let dx = -size; dx <= size; dx++) g.drawImage(c, left + dx + shift, y + dy + shift);
    }
  };
  stamp(INK, drop, edge + 1); stamp(PINK, drop, edge); stamp(INK, 0, edge);
  const [top, fill, low] = bands;
  for (const [color, from, rows] of [[fill, 0, 7], [top, 0, 2], [low, 5, 2]] as const) {
    const c = glyphs(label, z, color);
    g.drawImage(c, 0, from * z, c.width, rows * z, left, y + from * z, c.width, rows * z);
  }
}

function ribbon(g: Ctx, r: Paint, x: number, y: number, label: string): void {
  const w = textWidth(label, 1) + 18, left = Math.round(x - w / 2);
  for (const side of [-1, 1]) {
    const inner = x + side * (w / 2 - 4), end = x + side * (w / 2 + 11);
    fillPoly(g, [[inner, y + 3], [end, y + 3], [end - side * 5, y + 10], [end, y + 17], [inner, y + 17]], INK);
    fillPoly(g, [[inner, y + 4], [end - side * 2, y + 4], [end - side * 7, y + 10], [end - side * 2, y + 16],
      [inner, y + 16]], ROSE);
  }
  r(left - 1, y - 1, w + 2, 15, INK); r(left, y, w, 13, CREAM); r(left, y + 11, w, 2, '#e9cf8e');
  pxText(g, label, x - textWidth(label, 1) / 2, y + 3, 1, INK, 'left', false);
}

function splashLogo(spark: Sprite): Sprite {
  return sheet(224, 184, (g, r, w) => {
    burst(g, w / 2, 104, 70, 50, 16, INK); burst(g, w / 2, 104, 66, 47, 16, GOLD);
    burst(g, w / 2, 104, 54, 41, 16, '#fff09a');
    title(g, 'BIG MONEY', w / 2, 8, 3, GOLDS); title(g, 'BIG PRIZES', w / 2, 38, 3, GOLDS);
    title(g, 'TV', w / 2, 78, 7, BLUES, 3, 4);
    ribbon(g, r, w / 2, 150, 'THE BROADCAST CIRCUIT');
    for (const [x, y] of [[12, 72], [204, 12], [200, 118], [20, 128]] as const) g.drawImage(spark, x, y);
  });
}

function menuLogo(): Sprite {
  return sheet(272, 84, (g, r) => {
    burst(g, 234, 36, 35, 25, 12, INK); burst(g, 234, 36, 32, 23, 12, GOLD); burst(g, 234, 36, 24, 18, 12, '#fff09a');
    title(g, 'BIG MONEY', 98, 5, 3, GOLDS); title(g, 'BIG PRIZES', 98, 33, 3, GOLDS);
    title(g, 'TV', 234, 22, 4, BLUES, 2, 3);
    ribbon(g, r, 98, 64, 'THE BROADCAST CIRCUIT');
  });
}

// The host's half of the stage: curtain folds, spotlights, a bulb-lit valance and a side drape.
function curtains(g: Ctx, r: Paint, set: number, w: number, h: number): void {
  for (let x = set; x < w; x += 8) {
    r(x, 0, 8, h, (x - set) / 8 % 2 ? '#0d38c0' : '#1446dc'); r(x + 2, 0, 1, h, '#2d5ef2');
  }
  r(set - 2, 0, 2, h, INK);
  fillPoly(g, [[124, 0], [136, 0], [160, 74], [132, 74]], '#ffe98a38');
  fillPoly(g, [[188, 0], [198, 0], [190, 74], [160, 74]], '#ffe98a38');
  r(set, 0, w - set, 6, PINK);
  for (let x = set; x < w; x += 8) {
    fillPoly(g, [[x - 1, 6], [x + 9, 6], [x + 4, 11]], INK); fillPoly(g, [[x, 6], [x + 8, 6], [x + 4, 10]], PINK);
  }
  r(set, 4, w - set, 2, GOLD);
  for (let x = set + 3; x < w; x += 6) r(x, 1, 2, 2, (x / 6 | 0) % 2 ? CREAM : AMBER);
  r(w - 11, 0, 1, h, INK); r(w - 10, 0, 10, h, PINK); r(w - 7, 0, 2, h, ROSE); r(w - 3, 0, 2, h, ROSE);
}

function podium(g: Ctx, r: Paint, h: number): void {
  r(133, 66, 50, 5, INK); r(134, 67, 48, 2, GOLD);
  for (let x = 136; x < 181; x += 5) r(x, 69, 2, 1, (x / 5 | 0) % 2 ? CREAM : AMBER);
  r(135, 71, 46, h - 71, INK); r(136, 71, 44, h - 71, PINK); r(140, 75, 36, h - 75, INK);
  r(141, 76, 34, h - 76, '#1446dc');
  burst(g, 158, 94, 13, 6, 5, INK); burst(g, 158, 94, 11, 5, 5, GOLD);
}

// One stage pixel is one arena pixel; the host and the prizes are sprites at 2x, as in play.
function stage(icons: Record<string, Sprite>): Sprite {
  let seed = 11;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return sheet(209, 118, (g, r, w, h) => {
    const set = 114, colors = [PINK, GOLD, CYAN, CREAM];
    halftone(r, w, h);
    curtains(g, r, set, w, h);
    const confetti = () => r(set + 3 + random() * (w - set - 16), 12 + random() * 52, 1 + (random() < 0.4 ? 1 : 0),
      1 + (random() < 0.4 ? 1 : 0), colors[random() * 4 | 0] as string);
    for (let i = 0; i < 46; i++) confetti();
    const host = makeSprite(SHOW_HOST_ROWS, SHOW_HOST_PALETTE);
    g.drawImage(host, 158 - host.width, 12, host.width * 2, host.height * 2);
    r(set, h - 5, w - set, 5, '#0b1f6e'); r(set, h - 5, w - set, 1, GOLD);
    podium(g, r, h);
    const shelf = [['tv', 110, 56], ['cash', 110, 86], ['cash', 104, 100], ['gold', 116, 106], ['toaster', 174, 56],
      ['gold', 176, 86], ['gold', 184, 100], ['gold', 172, 106]] as const;
    for (const [icon, x, y] of shelf) { const s = icons[icon]; if (s) g.drawImage(s, x, y, s.width * 2, s.height * 2); }
    for (let i = 0; i < 8; i++) confetti();
  });
}

export function paintShowArt(): {paper: Sprite; splashLogo: Sprite; menuLogo: Sprite; stage: Sprite;
  prizeIcon(key: string): Sprite | null} {
  const spark = makeSprite(SHOW_SPARK_ROWS, {o: INK, y: GOLD, W: CREAM}), icons = buildIcons();
  return {paper: sheet(64, 64, (_g, r, w, h) => halftone(r, w, h, 4)), splashLogo: splashLogo(spark),
    menuLogo: menuLogo(), stage: stage(icons),
    prizeIcon: key => icons[key] ?? null}; // Player records' prize shelf
}
