// Title-screen art is drawn at startup with the arena's pixel tools, so the menus need no image files.
const SHOW_FONT_URL = 'assets/fonts/luckiest-guy.ttf';
const SHOW_INK = '#07121b',
  SHOW_PINK = '#ed2998',
  SHOW_GOLD = '#ffdb37',
  SHOW_CREAM = '#fff0bd';
const HOST_SPRITE = makeSprite(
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
const SHOW_STAR = makeSprite(
  ['....o....', '...oyo...', '...oyo...', 'ooooyoooo', 'oyyyyyyyo', '.oyyyyyo.', '..oyyyo..', '.oyyoyyo.', '.oo...oo.'],
  { o: SHOW_INK, y: SHOW_GOLD },
);
function showCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}
function showRandom(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
function showPaperTile() {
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
let showPaperURL = '';
function showPaper() {
  return showPaperURL || (showPaperURL = showPaperTile().toDataURL());
}
function showBurst(g, cx, cy, rIn, rOut, spikes, color) {
  for (let y = Math.floor(cy - rOut); y <= cy + rOut; y++)
    for (let x = Math.floor(cx - rOut); x <= cx + rOut; x++) {
      const dx = x + 0.5 - cx,
        dy = y + 0.5 - cy,
        a = ((Math.atan2(dy, dx) / TAU + 1) * spikes) % 1,
        edge = rIn + (rOut - rIn) * Math.abs(a * 2 - 1);
      if (dx * dx + dy * dy <= edge * edge) rect(x, y, 1, 1, color, g);
    }
}
function showGlyphs(label, z, color) {
  const [c, g] = showCanvas(textWidth(label, z), 7 * z);
  pxText(label, 0, 0, z, color, 'left', false, g);
  return c;
}
function showRing(g, img, x, y, r, sx = 0, sy = 0) {
  for (let oy = -r; oy <= r; oy++)
    for (let ox = -r; ox <= r; ox++) if (ox * ox + oy * oy <= r * r + r) g.drawImage(img, x + ox + sx, y + oy + sy);
}
function showShade(img, from, color) {
  const g = img.getContext('2d');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = color;
  g.fillRect(0, Math.ceil(img.height * from), img.width, img.height);
  return g;
}
// Gold letters on a pink sticker with an ink edge, matching the arena's marquee sign.
function showWord(g, label, cx, y, z) {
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
function showTV(g, cx, y, z) {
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
function showBanner(g, label, cx, y) {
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
function showStar(g, x, y) {
  g.drawImage(SHOW_STAR, 0, 0, 9, 9, x, y, 18, 18);
}
function showLogoArt(stacked) {
  if (stacked) {
    const [c, g] = showCanvas(256, 188);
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
  const [c, g] = showCanvas(292, 94);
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
function showStageArt() {
  const W = 334,
    H = 188,
    L = 180,
    [c, g] = showCanvas(W, H),
    rand = showRandom(29),
    r = (x, y, w, h, col) => rect(x, y, w, h, col, g);
  g.fillStyle = g.createPattern(showPaperTile(), 'repeat');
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
  const icon = (name, x, y) => {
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
const SHOW_CSS = `
@font-face{font-family:Showtime;src:url("${SHOW_FONT_URL}") format('truetype');font-style:normal;font-weight:400;font-display:swap}
body.host-show{--show-paper:url("${showPaper()}")}
.show-stage,.show-logo,.show-splash-logo{image-rendering:pixelated;background:none;cursor:default;touch-action:auto;pointer-events:none}
body.host-show{--show-blue:#064af2;--show-pink:#ff169c;--show-gold:#ffec32;--show-black:#070713;--show-cream:#fff9df;--menu-border:#4566c2;--menu-muted:#bdcbf7;--menu-surface:#102968;--menu-ink:#fff9df;--menu-accent:#ffec32}
.host-show .overlay{background:#020b35e8;color:var(--show-cream)}
.host-show .overlay :is(button,a,input,select,summary):focus-visible{outline:3px solid var(--show-cream)!important;outline-offset:5px;box-shadow:0 0 0 8px var(--show-pink)!important}
.host-show #titleOverlay{--show-unit:min(.0598086124vw,.106269926dvh);padding:0;background:#063cc6;backdrop-filter:none;overflow:hidden}
.host-show #titleOverlay .title-card{position:relative;flex:none;width:calc(1672 * var(--show-unit))!important;height:calc(941 * var(--show-unit));max-width:none;max-height:none;padding:0!important;margin:0;border:0;border-radius:0;box-shadow:none;background:var(--show-blue);overflow:hidden;isolation:isolate}
.show-stage{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;z-index:-1;user-select:none}
.host-show #titleOverlay .title-card{background-image:var(--show-paper);background-size:256px;image-rendering:pixelated}
.host-show #titleOverlay .show-sr,.show-sr{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip-path:inset(50%);white-space:nowrap;border:0!important}
.show-menu,.show-splash{position:absolute;inset:0}
.show-logo{position:absolute;left:calc(34 * var(--show-unit));top:calc(16 * var(--show-unit));width:calc(872 * var(--show-unit));height:calc(302 * var(--show-unit));object-fit:contain}
.show-actions{position:absolute;left:calc(94 * var(--show-unit));top:calc(334 * var(--show-unit));width:calc(718 * var(--show-unit));display:flex;flex-direction:column;gap:calc(12 * var(--show-unit))}
.host-show #titleOverlay .show-button{display:flex;align-items:center;justify-content:center;flex-direction:row;gap:calc(16 * var(--show-unit));width:100%;height:calc(72 * var(--show-unit));min-height:44px;margin:0;padding:calc(10 * var(--show-unit)) calc(18 * var(--show-unit)) calc(4 * var(--show-unit));border:calc(5 * var(--show-unit)) solid var(--show-black);border-radius:calc(27 * var(--show-unit));background:#0048ce99;color:var(--show-cream);box-shadow:inset 0 0 0 calc(5 * var(--show-unit)) var(--show-gold),0 calc(3 * var(--show-unit)) 0 var(--show-black);font:400 calc(48 * var(--show-unit))/1 Showtime,'Arial Black',sans-serif!important;letter-spacing:0!important;text-transform:uppercase;text-align:center;text-decoration:none;-webkit-text-stroke:calc(7 * var(--show-unit)) var(--show-black);paint-order:stroke fill;text-shadow:0 calc(3 * var(--show-unit)) 0 var(--show-black);transform:none!important;transition:background-color .12s,color .12s;cursor:pointer}
.host-show #titleOverlay .show-button:hover{background:#ff169c;color:var(--show-gold);transform:none!important}
.host-show #titleOverlay .show-button:active{background:#ec0089;transform:none!important}
.host-show #titleOverlay .show-start{height:calc(122 * var(--show-unit));border-radius:calc(33 * var(--show-unit));background:var(--show-gold);color:var(--show-black);font-size:calc(94 * var(--show-unit))!important;-webkit-text-stroke:0;text-shadow:none;box-shadow:inset 0 0 0 calc(4 * var(--show-unit)) #fff8b6,calc(5 * var(--show-unit)) calc(8 * var(--show-unit)) 0 var(--show-pink)}
.host-show #titleOverlay .show-start:hover{background:#fff687;color:var(--show-black)}
.show-route-note{margin:0!important;padding:calc(8 * var(--show-unit)) calc(10 * var(--show-unit));text-align:center;color:var(--show-gold)!important;font:700 clamp(10px,calc(21 * var(--show-unit)),18px)/1.5 var(--menu-font)!important;letter-spacing:.7px;background:#072daa;border:2px solid #efc834;border-radius:8px}




.show-links{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.2fr);gap:calc(10 * var(--show-unit))}
.show-utility{position:absolute;left:calc(34 * var(--show-unit));top:calc(830 * var(--show-unit));width:calc(778 * var(--show-unit));display:grid;grid-template-columns:.98fr 1fr 1.06fr;gap:calc(12 * var(--show-unit))}
.host-show #titleOverlay .show-utility .show-button{height:calc(63 * var(--show-unit));font-size:calc(31 * var(--show-unit))!important;white-space:nowrap;-webkit-text-stroke:calc(5 * var(--show-unit)) var(--show-black);padding-inline:calc(12 * var(--show-unit))}
.show-foot{position:absolute;left:calc(44 * var(--show-unit));top:calc(903 * var(--show-unit));width:calc(752 * var(--show-unit));display:flex;align-items:center;justify-content:space-between;gap:12px;color:#fff9df;font:600 max(10px,calc(11 * var(--show-unit)))/1.4 var(--menu-font);text-shadow:0 1px 2px #06184a}
.show-foot .show-best{white-space:nowrap}.show-best b{font:inherit}
.host-show #titleOverlay .show-foot .text-button,.host-show .show-foot .policy-links a{display:inline-flex;align-items:center;min-height:28px;width:auto;padding:0;margin:0;border:0;background:none;color:#fff9df;font:inherit!important;text-decoration:underline;letter-spacing:0;transform:none}
.host-show .show-foot .policy-links{font:inherit;gap:12px}
.show-splash-logo{position:absolute;left:calc(30 * var(--show-unit));top:calc(22 * var(--show-unit));width:calc(878 * var(--show-unit));height:calc(730 * var(--show-unit));object-fit:contain}
.host-show #titleOverlay .show-enter{position:absolute;left:calc(99 * var(--show-unit));top:calc(790 * var(--show-unit));width:calc(560 * var(--show-unit));height:calc(106 * var(--show-unit));background:var(--show-pink);color:var(--show-gold);font-size:calc(78 * var(--show-unit))!important;border-radius:calc(52 * var(--show-unit))}
.host-show #titleOverlay .show-start{font-size:calc(104 * var(--show-unit))!important}

.host-show #titleOverlay .show-links .show-button{height:calc(66 * var(--show-unit));padding-inline:calc(8 * var(--show-unit));font-size:calc(30 * var(--show-unit))!important;line-height:1.05;white-space:normal;-webkit-text-stroke:calc(5 * var(--show-unit)) var(--show-black)}
.host-show #titleOverlay .show-utility .show-button{font-size:calc(34 * var(--show-unit))!important}

.host-show #titleOverlay .show-links .show-button,.host-show #titleOverlay .show-utility .show-button{background-image:var(--show-paper);background-size:192px;image-rendering:pixelated}
.host-show #titleOverlay .show-button:hover{background-image:none!important}
/* Supporting menus retain their fixed header/actions and readable body text. */
.host-show .overlay .menu-dialog{border:3px solid var(--show-black);border-top:5px solid var(--show-gold);border-radius:16px;background:#10265f;box-shadow:7px 8px 0 var(--show-pink),0 24px 70px #0008}
.host-show .menu-header{background:#123caa;border-bottom:3px solid var(--show-black)}
.host-show .menu-header h2{font-family:Showtime,'Arial Black',sans-serif!important;font-weight:400!important;line-height:1.15!important;letter-spacing:.3px!important;color:var(--show-gold);-webkit-text-stroke:2px var(--show-black);paint-order:stroke fill;text-shadow:2px 3px 0 var(--show-black)}
.host-show .menu-header .card-eyebrow{color:#f9b9e8}
.host-show .menu-header p,.host-show .menu-footer p{color:#d2ddff!important}
.host-show .menu-footer{background:#0b1e50;border-top:2px solid #4167be}
.host-show .menu-tabs{background:#123caa;border-color:#4566c2}
.host-show .menu-tabs button{color:#e4eaff}.host-show .menu-tabs button[aria-selected=true]{color:var(--show-gold);border-bottom-color:var(--show-gold);background:#c3006d}
.host-show .overlay .secondary{background:#133b98;color:var(--show-cream);border:2px solid #5270bf;border-radius:8px;box-shadow:0 2px 0 #070713;transform:none!important}
.host-show .overlay .secondary:hover{background:#234fae;border-color:var(--show-gold)}
.host-show .overlay .primary{background:var(--show-gold);color:var(--show-black);border:2px solid var(--show-black);border-radius:10px;box-shadow:3px 4px 0 var(--show-pink);font-family:Showtime,'Arial Black',sans-serif;font-weight:400;transform:none!important}
.host-show .overlay .primary:hover{background:#fff687}
.host-show .overlay .primary{font-size:20px!important;line-height:1.25;letter-spacing:.4px}
.host-show .overlay :is(select,input:not([type=range]):not([type=checkbox])){background:#0a1a45;border-color:#647bc5;color:#fff9df;border-radius:7px}
.host-show .overlay input{accent-color:var(--show-gold)}
.host-show #menuFeaturedOverlay .menu-dialog{width:1000px}
.host-show #menuFeaturedOverlay .menu-theme-grid{grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
.host-show #menuFeaturedOverlay .menu-theme{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:14px;min-height:175px;padding:16px 13px;border:2px solid #070713;border-top:5px solid var(--theme);border-radius:9px;background:#113388;color:#fff9df;text-align:left;transform:none!important;box-shadow:2px 3px 0 #070713}
.host-show #menuFeaturedOverlay .menu-theme:hover{background:#234aad;border-color:var(--show-gold)}
.host-show #menuFeaturedOverlay .menu-theme-name{font:400 20px/1.15 Showtime,sans-serif;color:var(--show-gold)}
.host-show #menuFeaturedOverlay .menu-theme-kind{color:#d2ddff;font-size:12px;line-height:1.5}.host-show #menuFeaturedOverlay .menu-theme-index{opacity:1;color:#f7b5df;font-size:11px}
.host-show #menuFeaturedOverlay .menu-theme-open{color:#fff9df;font-size:11px}
.host-show .show-featured-note{color:#d2ddff;margin:0 0 20px}
@media(max-width:900px),(max-height:560px){
 .host-show #titleOverlay .title-card{width:100%!important;height:100%;max-width:100%;overflow:auto;overscroll-behavior:contain}
 .show-stage{height:260px;object-position:right top}
 .show-menu,.show-splash{position:relative;inset:auto;min-height:100%;max-width:560px;margin:0 auto;padding:264px 18px 16px}
 .show-logo{left:12px;top:128px;width:calc(100% - 24px);height:136px}
 .show-actions{position:relative;inset:auto;width:100%;gap:12px}
 .host-show #titleOverlay .show-button{height:48px;min-height:48px;gap:10px;padding:10px 12px 5px;border-width:3px;border-radius:17px;box-shadow:inset 0 0 0 3px var(--show-gold),0 2px 0 var(--show-black);font-size:28px!important;-webkit-text-stroke:4px var(--show-black);text-shadow:0 2px 0 #000}
 .host-show #titleOverlay .show-start{height:64px;font-size:43px!important;-webkit-text-stroke:0;border-radius:21px;box-shadow:3px 5px 0 var(--show-pink),inset 0 0 0 2px #fff8b6}

 .show-links{display:flex;flex-direction:column;gap:9px}
 .show-utility{position:relative;inset:auto;width:100%;gap:8px;margin-top:14px}
 .host-show #titleOverlay .show-utility .show-button{height:48px;padding:7px 7px 3px;font-size:18px!important;-webkit-text-stroke:3px #070713;white-space:normal}
 .show-foot{position:relative;inset:auto;width:100%;gap:9px;font-size:10px;flex-wrap:wrap;margin-top:10px}
 .host-show #titleOverlay .show-foot .text-button,.host-show .show-foot .policy-links a{min-height:36px}
 .show-splash{padding-top:310px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:40px;gap:24px}
 .show-splash-logo{position:relative;inset:auto;width:100%;height:auto;max-height:430px;object-fit:contain}
 .host-show #titleOverlay .show-enter{position:relative;inset:auto;width:90%;height:68px;font-size:43px!important;border-radius:32px;flex:none}
 .host-show #titleOverlay .show-links .show-button{height:48px;font-size:28px!important}
 .host-show #titleOverlay .show-button{background:#0646d3}
 .host-show #titleOverlay .show-start{background:var(--show-gold)}
 .host-show #titleOverlay .show-enter{background:var(--show-pink)}
 .show-splash{display:grid;grid-template-rows:minmax(0,1fr) 68px;height:100%;padding-top:min(34dvh,300px);padding-bottom:calc(24px + var(--safe-bottom));gap:16px}
 .show-splash-logo{width:100%;height:100%;min-height:0;max-height:none}
 .host-show #titleOverlay .show-enter{justify-self:center;font-size:clamp(28px,10vw,43px)!important;white-space:nowrap}
 .host-show #titleOverlay .title-card:has(#showSplash:not([hidden])) .show-stage{height:min(34dvh,300px)}
 .host-show #menuFeaturedOverlay .menu-theme-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(min-width:600px) and (max-width:900px) and (min-height:1000px){
 .show-stage{height:44dvh;max-height:560px}
 .show-menu{max-width:700px;padding-top:calc(44dvh - 10px)}
 .show-logo{top:calc(44dvh - 215px);height:210px}
 .host-show #titleOverlay .show-start{height:90px;font-size:60px!important}

 .host-show #titleOverlay .show-links .show-button{height:60px;font-size:40px!important}
 .host-show #titleOverlay .show-utility .show-button{height:60px;font-size:27px!important}
 .show-foot{font-size:12px}
}
@media(min-width:600px) and (max-height:560px){
 .show-stage{height:100%}
 .show-menu{width:57%;max-width:none;min-height:100%;margin:0;padding:12px 14px}
 .show-logo{position:relative;inset:auto;width:100%;height:94px;margin-bottom:6px}
 .show-actions{gap:8px}.host-show #titleOverlay .show-start{height:50px;min-height:44px;font-size:34px!important}

 .show-links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
 .host-show #titleOverlay .show-links .show-button{height:48px;font-size:18px!important;padding-inline:8px;line-height:1.05}
 .show-utility{margin-top:9px;gap:7px}.host-show #titleOverlay .show-utility .show-button{font-size:17px!important;height:44px;min-height:44px}
 .show-foot{margin-top:3px;font-size:9px;gap:6px}.host-show .show-foot .policy-links{gap:8px}
 .show-splash{display:flex;width:54%;margin:0;padding:12px 18px 20px;gap:12px;justify-content:center}
 .show-splash-logo{width:100%;height:auto;max-height:calc(100dvh - 100px)}
 .host-show #titleOverlay .title-card:has(#showSplash:not([hidden])) .show-stage{height:100%}
 .host-show #titleOverlay .show-enter{height:56px;font-size:35px!important}
}
@media(max-width:359px){.host-show #titleOverlay .show-utility .show-button{font-size:16px!important}}
@media(max-width:599px) and (max-height:650px){.show-stage{height:156px}.show-menu{padding-top:148px}.show-logo{top:38px;height:110px}}
/* CONTESTANT PASS. The record and its sign-in sit on the main menu, so a contestant
   sees their progress, and what keeps it, before the first show starts. */
.show-pass{display:flex;flex-direction:column;gap:calc(6 * var(--show-unit));padding:calc(8 * var(--show-unit)) calc(11 * var(--show-unit)) calc(9 * var(--show-unit));border:calc(4 * var(--show-unit)) solid var(--show-black);border-radius:calc(14 * var(--show-unit));background:#072daa;box-shadow:inset 0 0 0 calc(3 * var(--show-unit)) var(--show-gold),calc(4 * var(--show-unit)) calc(5 * var(--show-unit)) 0 #03113f}
.show-pass-head{display:flex;align-items:baseline;gap:calc(9 * var(--show-unit));min-width:0}
.show-pass-head b{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--show-gold);font:400 clamp(13px,calc(29 * var(--show-unit)),24px)/1.1 Showtime,'Arial Black',sans-serif}
.show-pass-kicker,.show-pass-state{flex:none;color:#ffa8dd;font:700 clamp(8px,calc(15 * var(--show-unit)),12px)/1.3 var(--menu-font);letter-spacing:.7px;white-space:nowrap}
.show-pass-state{color:#ffd0e8}
.show-pass.pass-saved .show-pass-state{color:#9df0b4}
.show-pass-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:calc(6 * var(--show-unit))}
.show-pass-stats div{min-width:0;padding:calc(5 * var(--show-unit)) calc(4 * var(--show-unit)) calc(5 * var(--show-unit));border:2px solid #03113f;border-radius:calc(8 * var(--show-unit));background:#0b1f79;text-align:center}
.show-pass-stats b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff9df;font:400 clamp(12px,calc(27 * var(--show-unit)),23px)/1.15 Showtime,'Arial Black',sans-serif}
.show-pass-stats span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#a9c4ff;font:700 clamp(7px,calc(13 * var(--show-unit)),11px)/1.3 var(--menu-font);letter-spacing:.5px}
.show-pass-spot{display:flex;flex-direction:column;gap:calc(4 * var(--show-unit));padding:calc(5 * var(--show-unit)) calc(8 * var(--show-unit)) calc(6 * var(--show-unit));border:2px solid #ffec3277;border-radius:calc(9 * var(--show-unit));background:#ffec3218}
.show-pass-spot b{color:var(--show-gold);font:700 clamp(9px,calc(17 * var(--show-unit)),14px)/1.25 var(--menu-font);letter-spacing:.6px;text-transform:uppercase}
.show-pass-spot b::before{content:"★ ";color:var(--show-pink)}
.show-pass-spot span{color:var(--show-cream);font:600 clamp(9px,calc(16 * var(--show-unit)),13px)/1.4 var(--menu-font)}
.show-pass-meter{height:calc(9 * var(--show-unit));min-height:6px;border-radius:99px;background:#03113f;overflow:hidden}
.show-pass-meter i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--show-pink),var(--show-gold))}
.show-pass-meter[hidden],.show-pass-spot[hidden]{display:none}
.host-show #titleOverlay .show-signin{height:calc(62 * var(--show-unit));gap:calc(12 * var(--show-unit));padding:calc(6 * var(--show-unit)) calc(14 * var(--show-unit));border-radius:calc(14 * var(--show-unit));background:var(--show-cream);color:var(--show-black);font-size:calc(35 * var(--show-unit))!important;-webkit-text-stroke:0;text-shadow:none;box-shadow:inset 0 0 0 calc(3 * var(--show-unit)) var(--show-gold),calc(3 * var(--show-unit)) calc(4 * var(--show-unit)) 0 var(--show-pink)}
.host-show #titleOverlay .show-signin:hover{background:#fff;color:var(--show-black)}
.host-show #titleOverlay .show-signin:disabled{opacity:.62;cursor:default}
.host-show #titleOverlay .show-signin[hidden]{display:none}
.show-signin svg{width:calc(32 * var(--show-unit));min-width:17px;height:auto;stroke:none}
@media(max-width:900px),(max-height:560px){
 .show-actions{gap:8px}
 .show-pass{gap:6px;padding:8px 11px 9px;border-width:3px;border-radius:12px;box-shadow:inset 0 0 0 2px var(--show-gold),3px 4px 0 #03113f}
 .show-pass-head{gap:9px}
 .show-pass-kicker{display:none}
 .show-pass-head b{font-size:19px}
 .show-pass-spot{padding:4px 7px 5px;gap:2px}
 .show-pass-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 .show-pass-stats b{font-size:18px}
 .show-pass-meter{height:6px}
 .host-show #titleOverlay .show-signin{height:48px;min-height:48px;gap:10px;border-radius:12px;font-size:26px!important;box-shadow:inset 0 0 0 2px var(--show-gold),3px 4px 0 var(--show-pink)}
 .show-signin svg{width:22px}
}
@media(min-width:600px) and (max-height:560px){
 .show-pass{gap:6px;padding:8px 9px 9px;border-width:2px;border-radius:9px}
 .show-pass-head b{font-size:17px}
 .show-pass-stats{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
 .show-pass-stats div{padding:4px 3px 5px}
 .show-pass-stats b{font-size:16px}
 .show-pass-stats span{font-size:8px}
 .show-pass-spot{padding:5px 7px 6px;gap:4px}
 .show-pass-spot b{font-size:10px}
 .show-pass-spot span{font-size:10px}
 .host-show #titleOverlay .show-signin{height:44px;min-height:44px;font-size:21px!important}
 .show-signin svg{width:19px}
}

/* Keep the circuit diagram first and give it space on smaller screens. */
.menu-ui #mapOverlay .map-key{font:11px/1.6 var(--menu-font)}
@media(max-width:700px),(max-height:500px){
 .menu-ui #mapOverlay .menu-header{padding:10px 16px;gap:10px}
 .menu-ui #mapOverlay .map-head h2{font-size:22px!important}
 .menu-ui #mapOverlay .map-head .card-eyebrow,.menu-ui #mapOverlay .map-head p,.menu-ui #mapOverlay .menu-map-picker p{display:none}
 .menu-ui #mapOverlay .menu-map-picker{padding:10px 16px;gap:6px 12px}
 .menu-ui #mapOverlay .menu-map-picker label{font-size:10px}
 .menu-ui #mapOverlay .menu-body{padding:16px}
 .menu-ui #mapOverlay .map-detail{grid-row:auto}
}
`;
