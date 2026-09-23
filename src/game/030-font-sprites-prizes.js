import { ARENA_H, ARENA_W, C, TAU } from '../core/constants.js';
import { ctx } from '../core/dom.js';
import { X_IDS } from '../rooms/experiment/room.js';
import { gPaintFloor } from '../rooms/gauntlet/render.js';
import { geo, resetGeometry } from '../rooms/geometry/room.js';
import { simRandom } from './010-core.js';
import { world } from './018-state.js';
import { adaptivePrepare } from './460-adaptive-geometry.js';
// A small original bitmap font keeps every in-game label crisp, with no font files.
/** @type {Record<string, string[]>} */
export const FONT = {
  A: ['01110', '11011', '11011', '11111', '11011', '11011', '11011'],
  B: ['11110', '11011', '11011', '11110', '11011', '11011', '11110'],
  C: ['01111', '11000', '11000', '11000', '11000', '11000', '01111'],
  D: ['11110', '11011', '11011', '11011', '11011', '11011', '11110'],
  E: ['11111', '11000', '11000', '11110', '11000', '11000', '11111'],
  F: ['11111', '11000', '11000', '11110', '11000', '11000', '11000'],
  G: ['01111', '11000', '11000', '11011', '11011', '11011', '01110'],
  H: ['11011', '11011', '11011', '11111', '11011', '11011', '11011'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00011', '00011', '00011', '11011', '11011', '01110'],
  K: ['11011', '11010', '11100', '11100', '11110', '11011', '11011'],
  L: ['11000', '11000', '11000', '11000', '11000', '11000', '11111'],
  M: ['10001', '11011', '11111', '10101', '10001', '10001', '10001'],
  N: ['11001', '11101', '11101', '11011', '11011', '11011', '11001'],
  O: ['01110', '11011', '11011', '11011', '11011', '11011', '01110'],
  P: ['11110', '11011', '11011', '11110', '11000', '11000', '11000'],
  Q: ['01110', '11011', '11011', '11011', '11111', '01110', '00011'],
  R: ['11110', '11011', '11011', '11110', '11100', '11010', '11011'],
  S: ['01111', '11000', '11000', '01110', '00011', '00011', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['11011', '11011', '11011', '11011', '11011', '11011', '01110'],
  V: ['11011', '11011', '11011', '11011', '11011', '01110', '00100'],
  W: ['10001', '10001', '10001', '10101', '11111', '11011', '10001'],
  X: ['11011', '11011', '01110', '00100', '01110', '11011', '11011'],
  Y: ['11011', '11011', '01110', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00011', '00110', '01100', '11000', '11000', '11111'],
  '0': ['01110', '11011', '11011', '11011', '11011', '11011', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '11011', '00011', '00110', '01100', '11000', '11111'],
  '3': ['11110', '00011', '00011', '01110', '00011', '00011', '11110'],
  '4': ['11011', '11011', '11011', '11111', '00011', '00011', '00011'],
  '5': ['11111', '11000', '11000', '11110', '00011', '00011', '11110'],
  '6': ['01110', '11000', '11000', '11110', '11011', '11011', '01110'],
  '7': ['11111', '00011', '00110', '00110', '01100', '01100', '01100'],
  '8': ['01110', '11011', '11011', '01110', '11011', '11011', '01110'],
  '9': ['01110', '11011', '11011', '01111', '00011', '00011', '01110'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '11011', '00011', '00110', '00100', '00000', '00100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ',': ['00000', '00000', '00000', '00000', '00110', '00110', '00100'],
  '/': ['00001', '00011', '00110', '00100', '01100', '11000', '10000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '%': ['11001', '11011', '00010', '00100', '01000', '11011', '10011'],
  '>': ['10000', '01000', '00100', '00010', '00100', '01000', '10000'],
  '<': ['00001', '00010', '00100', '01000', '00100', '00010', '00001'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '*': ['00000', '10101', '01110', '11111', '01110', '10101', '00000'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '×': ['00000', '11011', '01110', '00100', '01110', '11011', '00000'],
  '&': ['01100', '11010', '11100', '01101', '11011', '11010', '01101'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  '·': ['00000', '00000', '00000', '01100', '01100', '00000', '00000'],
  "'": ['00100', '00100', '00000', '00000', '00000', '00000', '00000'],
};
/** @typedef {string | CanvasGradient | CanvasPattern} Paint A fill or stroke style. */
/**
 * @param {string} s
 * @param {number} z
 */
export function textWidth(s, z) {
  return Math.max(0, s.length * 6 - 1) * z;
}
/**
 * @param {string | number} s
 * @param {number} x
 * @param {number} y
 * @param {number} [z]
 * @param {string} [color]
 * @param {string} [align] 'left', 'center' or 'right'
 * @param {boolean} [shadow]
 * @param {CanvasRenderingContext2D} [c]
 */
export function pxText(s, x, y, z = 2, color = C.white, align = 'left', shadow = true, c = ctx) {
  s = String(s).toUpperCase();
  if (align === 'center') x -= textWidth(s, z) / 2;
  if (align === 'right') x -= textWidth(s, z);
  x = Math.round(x);
  y = Math.round(y);
  const paint = /** @param {number} dx @param {number} dy @param {string} col */ (dx, dy, col) => {
    c.fillStyle = col;
    for (let n = 0; n < s.length; n++) {
      const rows = FONT[s[n]];
      if (!rows) continue;
      for (let j = 0; j < 7; j++)
        for (let i = 0; i < 5; i++)
          if (rows[j][i] === '1') c.fillRect(x + n * 6 * z + i * z + dx, y + j * z + dy, z, z);
    }
  };
  if (shadow) paint(z, z, '#050c13');
  paint(0, 0, color);
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {Paint} c
 * @param {CanvasRenderingContext2D} [g]
 */
export function rect(x, y, w, h, c, g = ctx) {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
/**
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {Paint} c
 * @param {number} [width]
 * @param {CanvasRenderingContext2D} [g]
 */
export function line(x1, y1, x2, y2, c, width = 1, g = ctx) {
  g.strokeStyle = c;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(Math.round(x1), Math.round(y1));
  g.lineTo(Math.round(x2), Math.round(y2));
  g.stroke();
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} rx
 * @param {number} ry
 * @param {Paint} c
 * @param {CanvasRenderingContext2D} [g]
 */
export function ellipse(x, y, rx, ry, c, g = ctx) {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {Paint} c
 */
export function ring(x, y, r, c, width = 2) {
  ctx.strokeStyle = c;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const a = (i * TAU) / 12;
    const xx = Math.round(x + Math.cos(a) * r),
      yy = Math.round(y + Math.sin(a) * r);
    i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
  }
  ctx.stroke();
}
/**
 * @param {string[]} rows One string per pixel row; each character is a palette key ('.' or a missing key: transparent).
 * @param {Record<string, string>} pal
 */
export function makeSprite(rows, pal) {
  const a = document.createElement('canvas');
  a.width = Math.max(...rows.map((r) => r.length));
  a.height = rows.length;
  const g = /** @type {CanvasRenderingContext2D} */ (a.getContext('2d'));
  rows.forEach((r, y) =>
    [...r].forEach((v, x) => {
      if (pal[v]) {
        g.fillStyle = pal[v];
        g.fillRect(x, y, 1, 1);
      }
    }),
  );
  return a;
}
export const BODY = [
  '.....oooooo.....',
  '....ohhhhho.....',
  '....ohhhhhh.....',
  '....osssssh.....',
  '....osessso.....',
  '.....osssso.....',
  '...ooaCCCaaoo...',
  '..oaACcccCAao...',
  '..osACcLcCAso...',
  '..osACcccCAso...',
  '..ooACcccCAoo...',
  '....oDDDDDo.....',
  '....oDPDPDo.....',
  '....oDPoPDo.....',
  '....oDPoPDo.....',
  '...ooDPoPDoo....',
  '...oBBo.oBBo....',
  '...oooo.oooo....',
];
export const PAL = {
  o: '#07121b',
  h: '#5d3531',
  s: '#dbaa82',
  e: '#293d40',
  a: '#7b9292',
  A: '#12646d',
  C: '#61e5cd',
  c: '#1f9f9c',
  L: '#cffbdd',
  D: '#153e52',
  P: '#28667a',
  B: '#283347',
};
export const gruntPal = {
  ...PAL,
  h: '#899689',
  s: '#bdc5a8',
  e: '#ff8b73',
  a: '#615d42',
  A: '#334d38',
  C: '#95ab66',
  c: '#617a49',
  L: '#c8d89d',
  D: '#3e4534',
  P: '#718064',
  B: '#313b36',
};
export const runnerPal = {
  ...PAL,
  h: '#8e3545',
  s: '#e1a17b',
  e: '#fff3ae',
  a: '#a44848',
  A: '#7e293f',
  C: '#f87770',
  c: '#c64758',
  L: '#ffd39b',
  D: '#552840',
  P: '#97445a',
  B: '#39233b',
};
export const gunnerPal = {
  ...PAL,
  h: '#734f9e',
  s: '#c2a8c9',
  e: '#80fff0',
  a: '#50376b',
  A: '#3c3058',
  C: '#ba79e0',
  c: '#8554b0',
  L: '#e3bcff',
  D: '#392c50',
  P: '#62557b',
  B: '#252a40',
};
// WHY any: spriteCache[name] is the two walk frames (a canvas array), spriteCache[name + 'White'] the hit flash (one canvas).
/** @type {Record<string, any>} */
export const spriteCache = {};
/**
 * @param {string} name
 * @param {Record<string, string>} pal
 */
export function registerSprite(name, pal) {
  spriteCache[name] = [
    makeSprite(BODY, pal),
    makeSprite(
      BODY.slice(0, 14).concat(['....oDPoPDo.....', '....oBBoPDo.....', '....ooooPBBo....', '........oooo....']),
      pal,
    ),
  ];
  spriteCache[name + 'White'] = makeSprite(BODY, Object.fromEntries(Object.keys(pal).map((k) => [k, '#fbffdf'])));
}
export function playerSpritesSetup() {
  for (const [name, pal] of Object.entries({ player: PAL, grunt: gruntPal, runner: runnerPal, gunner: gunnerPal }))
    registerSprite(name, pal);
}
/** @typedef {{ name: string, value: number, weight: number, rare?: boolean }} Prize Merchandise: display name, cash value, drop weight. */
/** @type {Record<string, Prize>} */
export const PRIZES = {
  toaster: { name: 'Toaster', value: 1000, weight: 22 },
  tv: { name: 'Color TV', value: 2500, weight: 12 },
  dvd: { name: 'DVD player', value: 1250, weight: 12 },
  phone: { name: 'Smart phone', value: 1800, weight: 8 },
  dishwasher: { name: 'Dishwasher', value: 2200, weight: 7 },
  fridge: { name: 'Fridge', value: 3000, weight: 6 },
  hotTub: { name: 'Hot tub', value: 7500, weight: 3 },
  mower: { name: 'Lawn mower', value: 2000, weight: 7 },
  couch: { name: 'Couch', value: 2800, weight: 9 },
  knives: { name: 'Steak knives', value: 750, weight: 13 },
  car: { name: 'Car', value: 20000, weight: 1, rare: true },
  gift: { name: 'Mystery prize', value: 5000, weight: 0 },
};
export function pickPrize(random = simRandom) {
  let roll = random() * 100;
  for (const [type, prize] of Object.entries(PRIZES)) {
    roll -= prize.weight;
    if (roll < 0) return type;
  }
  return 'toaster';
}
/** @type {Record<string, HTMLCanvasElement>} */
export const ICONS = {
  cash: makeSprite(
    [
      '..oooooooooo..',
      '.oggGGGGGGggo.',
      'ogGggGGggggGgo',
      'ogGgGggGgGgGgo',
      'ogGgGggGgGgGgo',
      'ogGggGGggggGgo',
      '.oggGGGGGGggo.',
      '..oooooooooo..',
    ],
    { o: '#173d35', g: '#3c9e62', G: '#beefa0' },
  ),
  gold: makeSprite(
    [
      '....oooooo....',
      '...oyYYYYYo...',
      '..oyYWWYYyyo..',
      '.oyYYYYYYYyyo.',
      'oyyyyyyyyyyyyo',
      'oYyyyyyyyyyYyo',
      'oyyyyyyyyyyyyo',
      '.oooooooooooo.',
    ],
    { o: '#75572c', y: '#cf922e', Y: '#ffd766', W: '#fff4b3' },
  ),
  tv: makeSprite(
    [
      '....o....o....',
      '.....oooo.....',
      '..oooooooooo..',
      '.oSSSSSSSSSSo.',
      '.oSbbbbbbbBSo.',
      '.oSbBBBBBbBSo.',
      '.oSbBBccBbBSo.',
      '.oSbBBBBBbBSo.',
      '.oSbbbbbbbBSo.',
      '.oSSSSSSSSSSo.',
      '..oSSSSSSSSo..',
      '..ooo....ooo..',
    ],
    { o: '#17242e', S: '#aec0b7', b: '#0e606d', B: '#2dacb4', c: '#acfff0' },
  ),
  gift: makeSprite(
    [
      '....yy..yy....',
      '...yYYyyYYy...',
      '....yyyyyy....',
      '.oooooooooooo.',
      '.oPPPyyPPPPPo.',
      '.oPpPyyPpPpPo.',
      '.oPPPyyPPPPPo.',
      '.oyyyyyyyyyyo.',
      '.oPPPyyPPPPPo.',
      '.oPpPyyPpPpPo.',
      '.oPPPyyPPPPPo.',
      '.oooooooooooo.',
    ],
    { o: '#46243d', P: '#f582a3', p: '#c65383', y: '#ffc76a', Y: '#fff2c3' },
  ),
  toaster: makeSprite(
    [
      '....oooooooo...',
      '...oBSSSSSBBo..',
      '..oBbbbbbbbBBo.',
      '..oSBBBBBBBBSo.',
      '..oSSSSSSSSSBo.',
      '..oSWWSSSSSSBo.',
      '..oSWWSSSSSSBo.',
      '..oSSSSSSSSSBo.',
      '...oooooooooo..',
    ],
    { o: '#283438', B: '#71898e', S: '#ccd9ce', W: '#f2f5db', b: '#303e42' },
  ),
  heart: makeSprite(
    [
      '..ooo...ooo..',
      '.oRRRo.oRRRo.',
      'oRRWWRoRRRRRo',
      'oRRWRRRRRRRRo',
      'oRRRRRRRRRRRo',
      '.oRRRRRRRRRo.',
      '..oRRRRRRRo..',
      '...oRRRRRo...',
      '....oRRRo....',
      '.....oRo.....',
      '......o......',
    ],
    { o: '#783749', R: '#ff7090', W: '#ffcad4' },
  ),
};
// Merchandise shares one 16 × 16 cell (32 × 32 in the arena).
export const prizePalette = {
  o: '#122631',
  s: '#7f989e',
  S: '#d7e4d6',
  W: '#f4ffe6',
  B: '#60bdcf',
  c: '#79e5cf',
  p: '#db7198',
  P: '#a94571',
  y: '#ffdb78',
  g: '#539b67',
  G: '#a8d888',
  r: '#e86168',
  R: '#963745',
  n: '#ac744d',
  N: '#69462e',
};
export const prizePixels = {
  dvd: [
    '................',
    '................',
    '................',
    '................',
    '..oooooooooooo..',
    '.oSSSSSSSSSSSSo.',
    '.oSssssssssssSo.',
    '.osooooooooosso.',
    '.osSSSSSSSoscco.',
    '.osssssssssssso.',
    '..oooooooooooo..',
    '...oo......oo...',
    '................',
  ],
  phone: [
    '.....oooooo.....',
    '....osSSSSso....',
    '....osoossso....',
    '....osBBBBso....',
    '....osBWWBso....',
    '....osBBBcso....',
    '....oscBBcso....',
    '....oscccBso....',
    '....osBBBcso....',
    '....oscBBBso....',
    '....osBBBBso....',
    '....osssssso....',
    '....ossWSsso....',
    '.....oooooo.....',
  ],
  dishwasher: [
    '..oooooooooooo..',
    '..oSSSSSSSSSSo..',
    '..oSsssyccssSo..',
    '..osooooooooso..',
    '..oSSSSSSSSSSo..',
    '..oSssssssssSo..',
    '..oSsSSSSSSsSo..',
    '..oSsSssssSsSo..',
    '..oSsSssssSsSo..',
    '..oSsSSSSSSsSo..',
    '..oSssssssssSo..',
    '..oSSSSSSSSSSo..',
    '..osssssssssso..',
    '...oo......oo...',
  ],
  fridge: [
    '...oooooooooo...',
    '...oSSSSSSSSo...',
    '...oSssssssSo...',
    '...oSssSSssSo...',
    '...oSyssssSSo...',
    '...oSyssssSSo...',
    '...oooooooooo...',
    '...oSSSSSSSSo...',
    '...oSyssssSSo...',
    '...oSyssssSSo...',
    '...oSssssssSo...',
    '...oSssssssSo...',
    '...oSSSSSSSSo...',
    '...osssssssso...',
    '....oo....oo....',
  ],
  hotTub: [
    '....c.....c.....',
    '...c.....c......',
    '....c.....c.....',
    '..oooooooooooo..',
    '.oSSSSSSSSSSSSo.',
    'oSBBccBBBccBBSSo',
    'oSBWBBccBBBBBSSo',
    'oSSSSSSSSSSSSSSo',
    'onNNnNNnNNnNNnNo',
    'onNNnNNnNNnNNnNo',
    'onNNnNNnNNnNNnNo',
    '.oNNnNNnNNnNNo..',
    '..oooooooooooo..',
  ],
  mower: [
    '...........oo...',
    '..........oso...',
    '.........oso....',
    '........oso.....',
    '.......oso......',
    '...ooooso.......',
    '..oSSSso........',
    '..osssso........',
    '.oGGGGGGo.......',
    'ogGGGGGgggo.....',
    'ogGGGGGGGggo....',
    'oogggggggggoo...',
    'osooGGGGGooso...',
    'ossooooooosso...',
    '.oo.......oo....',
  ],
  couch: [
    '................',
    '................',
    '..oooooooooooo..',
    '.oPPPPPPPPPPPPo.',
    '.oPppppPPppppPo.',
    '.oPppppPPppppPo.',
    'ooPppppPPppppPoo',
    'opoppppPPppppopo',
    'opoppppPPppppopo',
    'opoooooooooooopo',
    'oppPPPPPPPPPPppo',
    'oppppppppppppppo',
    '.oooooooooooooo.',
    '..oN........No..',
    '................',
  ],
  knives: [
    '................',
    '..oooooooooooo..',
    '.onNNNNNNNNNNno.',
    '.onWSNWSNWSNNno.',
    '.onWSNWSNWSNNno.',
    '.onWSNWSNWSNNno.',
    '.onWSNWSNWSNNno.',
    '.onSsNSsNSsNNno.',
    '.onnnNnnNnnNNno.',
    '.onNoNNoNNoNNno.',
    '.onNoNNoNNoNNno.',
    '.onNoNNoNNoNNno.',
    '.onnNNNNNNNNnno.',
    '..oooooooooooo..',
    '................',
  ],
  car: [
    '................',
    '................',
    '.....oooooo.....',
    '....oBBBBBBo....',
    '...oBBWWBBBBo...',
    '..orrrrrrrrrro..',
    '.orRRrrrrRRrrro.',
    'orrrrrrrrrrrrrro',
    'oyrrWWWWWWrrryro',
    'orrrrrrrrrrrrrro',
    'oSSSSSSSSSSSSSSo',
    '.oooossssssoooo.',
    '.osso......osso.',
    '..oo........oo..',
    '................',
  ],
};
export function prizeIconsSetup() {
  for (const [type, rows] of Object.entries(prizePixels)) ICONS[type] = makeSprite(rows, prizePalette);
  for (const type of Object.keys(PRIZES)) {
    const original = ICONS[type],
      cell = document.createElement('canvas');
    cell.width = cell.height = 16;
    /** @type {CanvasRenderingContext2D} */ (cell.getContext('2d')).drawImage(
      original,
      Math.floor((16 - original.width) / 2),
      Math.floor((16 - original.height) / 2),
    );
    ICONS[type] = cell;
  }
}
export const zombiePal = {
  ...gruntPal,
  h: '#5b7861',
  s: '#a2b278',
  e: '#ffd174',
  a: '#48513f',
  A: '#344848',
  C: '#778a71',
  c: '#435958',
  L: '#b9bd88',
  D: '#333e3b',
  P: '#56625a',
};
export const sprinterPal = { ...zombiePal, s: '#c0b17e', e: '#ffb277', C: '#b47765', c: '#794b46', P: '#634f48' };
export const brutePal = {
  ...zombiePal,
  s: '#b0bb79',
  e: '#ffbd67',
  h: '#727758',
  C: '#a3a47c',
  c: '#686c52',
  P: '#4c5543',
};
export function zombieSpritesSetup() {
  for (const [name, pal] of Object.entries({ zombie: zombiePal, zrunner: sprinterPal, zbrute: brutePal }))
    registerSprite(name, pal);
}
export const floorCanvas = document.createElement('canvas');
export function floorCanvasSetup() {
  floorCanvas.width = ARENA_W;
  floorCanvas.height = ARENA_H;
}
/** @param {string} which The floor style: a room id or 'pit', 'vault', 'boss', 'zombie'. */
export function makeFloor(which) {
  for (const id of X_IDS) document.body.classList.toggle(id + '-room', which === id);
  adaptivePrepare(which);
  if (X_IDS.includes(which) || which === 'halo' || which === 'robotron' || which === 'tilt') {
    resetGeometry(false);
    world.room = which;
    return;
  }
  if (which === 'gauntlet') {
    if (geo.active) resetGeometry(false);
    world.room = which;
    gPaintFloor();
    return;
  }
  if ((which === 'geometry') !== geo.active) resetGeometry(which === 'geometry');
  world.room = which;
  const g = /** @type {CanvasRenderingContext2D} */ (floorCanvas.getContext('2d'));
  g.imageSmoothingEnabled = false;
  const vault = which === 'vault',
    boss = which === 'boss';
  const base = vault ? '#343a32' : boss ? '#28303d' : which === 'zombie' ? '#303f35' : '#2c3e43',
    edge = vault ? '#6f6542' : boss ? '#584254' : which === 'zombie' ? '#69714a' : '#37585d';
  rect(0, 0, ARENA_W, ARENA_H, '#0a131e', g);
  rect(28, 22, 904, 516, '#182832', g);
  rect(52, 58, 856, 439, edge, g);
  rect(56, 62, 848, 431, base, g);
  let seed = 58291;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 63; y < 493; y += 32)
    for (let x = 57; x < 904; x += 32) {
      const tone = rand();
      g.fillStyle =
        tone < 0.25
          ? vault
            ? '#394032'
            : boss
              ? '#2b3340'
              : '#304248'
          : tone > 0.8
            ? vault
              ? '#30382e'
              : boss
                ? '#252c38'
                : '#283b40'
            : base;
      g.fillRect(x, y, 31, 31);
      line(x, y, x + 31, y, vault ? '#454a39' : boss ? '#343a46' : '#3a4b4f', 1, g);
      line(x, y, x, y + 31, '#202f36', 1, g);
      if (rand() < 0.09) {
        line(x + 12, y + 6, x + 8, y + 13, '#182c32', 1, g);
        line(x + 8, y + 13, x + 12, y + 18, '#182c32', 1, g);
      }
    }
  for (let i = 0; i < 190; i++) {
    const x = 60 + rand() * 840,
      y = 64 + rand() * 426;
    rect(x, y, rand() * 5 + 1, 1, '#72807822', g);
  }
  // Recessed service lanes and the central show emblem.
  g.strokeStyle = vault ? '#7b704533' : boss ? '#82677633' : '#85b6ae24';
  g.lineWidth = 2;
  g.strokeRect(83, 88, 794, 377);
  g.setLineDash([12, 10]);
  g.strokeRect(104, 107, 752, 339);
  g.setLineDash([]);
  g.globalAlpha = 0.12;
  g.strokeStyle = vault ? '#f5cf6b' : boss ? '#f9a2b9' : '#b5d6c4';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(480, 277, 107, 0, TAU);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(480, 277, 98, 0, TAU);
  g.stroke();
  g.save();
  pxText(
    which === 'vault' ? '$$' : which === 'boss' ? '08' : which === 'zombie' ? 'DEAD' : 'BMBP',
    480,
    245,
    which === 'pit' || which === 'zombie' ? 5 : 8,
    '#deedcf',
    'center',
    false,
    g,
  );
  pxText(
    which === 'vault' ? 'TAKE IT ALL' : which === 'boss' ? 'THE HOUSE' : which === 'zombie' ? 'AIR' : 'TELEVISION',
    480,
    310,
    2,
    '#deedcf',
    'center',
    false,
    g,
  );
  g.restore();
  g.globalAlpha = 1;
  for (const x of [59, 853])
    for (const y of [69, 448]) {
      rect(x, y, 48, 26, '#192e34', g);
      for (let n = 0; n < 7; n++) rect(x + 3 + n * 6, y + 3, 3, 20, '#0d2029', g);
    }
  // Heavy bevelled walls with indicator lamps, rivets, and stripe paint.
  for (const y of [24, 498]) {
    rect(32, y, 896, 37, '#101d29', g);
    rect(34, y + 2, 892, 5, '#5d737a', g);
    rect(34, y + 7, 892, 20, '#2b414d', g);
    rect(34, y + 28, 892, 7, '#192732', g);
    line(36, y + 36, 924, y + 36, '#6c8983', 1, g);
    for (let x = 48; x < 926; x += 32) {
      rect(x, y + 10, 2, 2, '#93a49b', g);
      rect(x, y + 22, 2, 2, '#0b151f', g);
    }
  }
  for (const x of [24, 907]) {
    rect(x, 52, 29, 455, '#162630', g);
    rect(x + 2, 54, 5, 451, '#4d646c', g);
    rect(x + 8, 54, 17, 451, '#293e49', g);
    for (let y = 72; y < 489; y += 31) {
      rect(x + 10, y, 10, 13, '#172a35', g);
      rect(x + 11, y + 2, 8, 2, '#405864', g);
      rect(x + 3, y, 2, 2, '#a9b6a2', g);
    }
  }
  for (const y of [62, 491])
    for (let x = 66; x < 899; x += 28) {
      if (x > 420 && x < 532) continue;
      rect(x, y, 16, 2, vault ? '#ac914b' : boss ? '#b95d78' : '#64b8a9', g);
    }
  for (const x of [54, 904])
    for (let y = 78; y < 477; y += 26) {
      if (y > 222 && y < 333) continue;
      rect(x, y, 2, 13, boss ? '#ba627c' : '#64b8a9', g);
    }
  const sign = /** @param {number} x @param {number} y @param {number} w @param {string} label @param {string} col */ (
    x,
    y,
    w,
    label,
    col,
  ) => {
    rect(x, y, w, 25, '#101a24', g);
    rect(x, y, w, 2, '#587077', g);
    rect(x + 4, y + 4, w - 8, 17, '#111c26', g);
    pxText(label, x + w / 2, y + 9, 1, col, 'center', true, g);
  };
  sign(101, 28, 216, vault ? 'CASH IS KING' : 'BMBP // LIVE FROM STUDIO 08', C.cyan);
  sign(643, 28, 216, boss ? 'THE HOUSE ALWAYS WINS' : 'BIG MONEY. BIG PRIZES.', C.gold);
  sign(103, 501, 212, 'YOUR LIFE. THEIR ENTERTAINMENT.', C.gold);
  sign(645, 501, 212, 'NO REFUNDS. NO REGRETS.', C.pink);
  for (const x of [25, 900])
    for (const y of [24, 495]) {
      rect(x, y, 34, 40, '#13222c', g);
      rect(x + 3, y + 3, 28, 32, '#4a5d65', g);
      rect(x + 6, y + 6, 22, 26, '#142532', g);
      for (let v = 0; v < 6; v++) rect(x + 8, y + 8 + v * 4, 18, 2, '#35434c', g);
      rect(x + 4, y + 4, 2, 2, '#c0c4a5', g);
    }
}
/**
 * @typedef {{ id: number, x: number, y: number, px: number, py: number, dx: number, dy: number, screenAngle: number, angle: number }} TouchStick
 *   A virtual stick held by one finger (pointerdown in 550-menu-input.js).
 */
/** @typedef {{ x: number, y: number, down: boolean, active: boolean, sx?: number, sy?: number }} Mouse sx, sy: last client position */
/** @typedef {{ move: TouchStick | null, aim: TouchStick | null, used: boolean }} TouchSticks */
export const keys = /** @type {Set<string>} */ (new Set()),
  mouse = /** @type {Mouse} */ ({ x: 660, y: 280, down: false, active: false }),
  touch = /** @type {TouchSticks} */ ({ move: null, aim: null, used: false });
