// The studio floor, painted once per room into a 960 x 560 canvas: tiles, scratches, service lanes and the show
// emblem (legacy makeFloor), the room's own floor marks and name plate (paintRoomFloor), then the rail around the
// arena with its grid, rim and the four show signs. A frame then draws the whole floor with one drawImage.
import type {RoomEntry} from '../../content/content-api.ts';
import {hasLine, lineText, t} from '../../lang/lang-api.ts';
import {roomShort} from '../../sim/sim-api.ts';
import {context2d, fittedText, line, makeCanvas, pxText, rect, type Ctx, type Sprite} from '../sprites/pixel-kit.ts';
import {FLOOR_LOOKS, NAME_PLATE, RAIL_INNER, RAIL_STUDIO, RAIL_VAULT, SIGN_SPOTS, type FloorLook,
  type RailStyle} from './arena-art.data.ts';

const W = 960, H = 560, TAU = Math.PI * 2;

// The legacy floor's seeded generator (LCG, seed 58291), so every studio floor looks as it always did.
function floorRandom(): () => number {
  let seed = 58291;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

export function floorLook(theme: string): FloorLook {
  return FLOOR_LOOKS[theme] ?? FLOOR_LOOKS.pit as FloorLook;
}

export function railFor(theme: string): RailStyle { return theme === 'vault' ? RAIL_VAULT : RAIL_STUDIO; }

function paintTiles(g: Ctx, look: FloorLook, rand: () => number): void {
  for (let y = 63; y < 493; y += 32) {
    for (let x = 57; x < 904; x += 32) {
      const tone = rand();
      rect(g, x, y, 31, 31, tone < 0.25 ? look.light : tone > 0.8 ? look.dark : look.base);
      rect(g, x, y, 31, 1, look.tileTop);
      rect(g, x, y, 1, 31, '#202f36');
      if (rand() < 0.09) {
        line(g, x + 12, y + 6, x + 8, y + 13, '#182c32'); line(g, x + 8, y + 13, x + 12, y + 18, '#182c32');
      }
    }
  }
  for (let i = 0; i < 190; i++) {
    const x = 60 + rand() * 840, y = 64 + rand() * 426; rect(g, x, y, rand() * 5 + 1, 1, '#72807822');
  }
}

function paintEmblem(g: Ctx, look: FloorLook): void {
  g.strokeStyle = look.lanes; g.lineWidth = 2; g.strokeRect(83, 88, 794, 377);
  g.setLineDash([12, 10]); g.strokeRect(104, 107, 752, 339); g.setLineDash([]);
  g.globalAlpha = 0.12; g.strokeStyle = look.ring;
  g.lineWidth = 6; g.beginPath(); g.arc(480, 277, 107, 0, TAU); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.arc(480, 277, 98, 0, TAU); g.stroke();
  const word = hasLine(look.word) ? t(look.word) : look.word;
  fittedText(g, word, 480, 245, 300, look.wordSize, '#deedcf', 'center', false);
  fittedText(g, t(look.sub), 480, 310, 300, 2, '#deedcf', 'center', false);
  g.globalAlpha = 1;
  for (const x of [59, 853]) {
    for (const y of [69, 448]) {
      rect(g, x, y, 48, 26, '#192e34'); for (let n = 0; n < 7; n++) rect(g, x + 3 + n * 6, y + 3, 3, 20, '#0d2029');
    }
  }
}

// The room's own floor paint in its colour: landing pads, lanes, grates, hazard crates, and its name plate.
function paintRoomMarks(g: Ctx, entry: RoomEntry): void {
  const col = entry.color, theme = entry.theme;
  g.save(); g.globalAlpha = 0.12; rect(g, 60, 67, 840, 423, col); g.globalAlpha = 0.45;
  if (theme === 'motor' || theme === 'rotor') {
    for (const x of [240, 480, 720]) {
      g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.ellipse(x, 277, 64, 64, 0, 0, TAU); g.stroke();
      pxText(g, theme === 'rotor' ? 'H' : 'P', x, 260, 4, col, 'center', false);
    }
    for (let y = 110; y < 470; y += 40) { rect(g, 388, y, 3, 18, col); rect(g, 570, y, 3, 18, col); }
  } else if (theme === 'cross') {
    for (let x = 130; x < 840; x += 48) { rect(g, x, 190, 22, 2, col); rect(g, x, 368, 22, 2, col); }
    for (let y = 120; y < 450; y += 38) { rect(g, 327, y, 2, 18, col); rect(g, 630, y, 2, 18, col); }
  } else if (theme === 'furnace') {
    for (const x of [240, 480, 720]) {
      for (const y of [185, 375]) {
        rect(g, x - 38, y - 20, 76, 40, '#0c1720');
        for (let n = 0; n < 8; n++) rect(g, x - 32 + n * 9, y - 17, 4, 34, '#ad704d');
      }
    }
  } else if (theme === 'zombie' || theme === 'cold') {
    for (let i = 0; i < 12; i++) {
      const x = 140 + (i % 6) * 135, y = 165 + Math.floor(i / 6) * 215;
      rect(g, x - 20, y - 10, 40, 20, '#91a879'); rect(g, x - 4, y - 16, 8, 32, '#596c55');
    }
  } else if (theme === 'last') {
    for (const x of [160, 720]) for (let n = 0; n < 12; n++) rect(g, x + n * 6, 123 + n * 2, 5, 3, col);
  }
  const n = NAME_PLATE;
  g.globalAlpha = 1; rect(g, n.x, n.y, n.w, n.h, '#14202bea');
  fittedText(g, lineText(roomShort(entry)), n.x + n.w / 2, n.y + 6, n.w - 8, 1, col, 'center', false);
  g.restore();
}

// Everything outside the inner floor: a flat fill, a faint grid and a rim (legacy drawExtendedFloor).
export function paintRail(g: Ctx, style: RailStyle): void {
  g.save();
  g.beginPath(); g.rect(0, 0, W, H); g.rect(RAIL_INNER.x, RAIL_INNER.y, RAIL_INNER.w, RAIL_INNER.h); g.clip('evenodd');
  g.fillStyle = style.fill; g.fillRect(0, 0, W, H);
  if (style.gridAlpha > 0 && style.cell > 0) {
    g.globalAlpha = style.gridAlpha * 0.8; g.fillStyle = style.line;
    for (let x = 0; x <= W; x += style.cell) g.fillRect(x, 10, 1, 540);
    for (let y = 10; y <= 550; y += style.cell) g.fillRect(0, y, W, 1);
    g.globalAlpha = 1;
  }
  g.restore();
  g.strokeStyle = style.line; g.lineWidth = 3; g.strokeRect(3, 13, 954, 534);
}

// The show's slogans, painted on the rail where the old studio walls stood (legacy signs, now visible).
function paintSigns(g: Ctx, look: FloorLook): void {
  SIGN_SPOTS.forEach(([x, y, w, col], i) => {
    rect(g, x, y, w, 25, '#101a24'); rect(g, x, y, w, 2, '#587077'); rect(g, x + 4, y + 4, w - 8, 17, '#111c26');
    fittedText(g, t(look.signs[i] ?? ''), x + w / 2, y + 9, w - 8, 1, col, 'center', true);
  });
}

export function paintStudioFloor(entry: RoomEntry | null): Sprite {
  const theme = entry?.theme ?? 'pit', look = floorLook(theme);
  const c = makeCanvas(W, H), g = context2d(c);
  rect(g, 0, 0, W, H, '#0a131e'); rect(g, 28, 22, 904, 516, '#182832');
  rect(g, 52, 58, 856, 439, look.edge); rect(g, 56, 62, 848, 431, look.base);
  paintTiles(g, look, floorRandom());
  paintEmblem(g, look);
  if (entry) paintRoomMarks(g, entry);
  paintRail(g, railFor(theme));
  paintSigns(g, look);
  return c;
}

export function paintRailOnly(style: RailStyle): Sprite {
  const c = makeCanvas(W, H);
  paintRail(context2d(c), style);
  return c;
}

// Floors are painted on first use and kept for the last few rooms.
export class ArenaFloors {
  private readonly floors = new Map<string, Sprite>();
  private readonly rails = new Map<string, Sprite>();

  studio(entry: RoomEntry | null, id: string): Sprite {
    const key = `${id}:${entry?.theme ?? ''}`;
    let c = this.floors.get(key);
    if (!c) {
      c = paintStudioFloor(entry);
      this.floors.set(key, c);
      if (this.floors.size > 3) this.floors.delete(this.floors.keys().next().value as string);
    }
    return c;
  }

  rail(style: RailStyle): Sprite {
    const key = `${style.fill}${style.line}${style.gridAlpha}${style.cell}`;
    let c = this.rails.get(key);
    if (!c) { c = paintRailOnly(style); this.rails.set(key, c); }
    return c;
  }
}
