import { PRIZES } from '../sim/pickups.js';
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
