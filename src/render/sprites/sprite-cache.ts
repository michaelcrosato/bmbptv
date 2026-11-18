// The sprite atlas: every unit frame, hit flash, prize icon and shadow is built once from the data rows, so the
// arena draws each actor with one drawImage however many are on screen.
import {context2d, makeCanvas, makeSprite, type Palette, type Sprite} from './pixel-kit.ts';
import {BODY_ROWS, ICON_ART, PRIZE_PALETTE, PRIZE_ROWS, PRIZE_TYPES, SEAT_JACKETS, STRIDE_LEGS,
  UNIT_PALETTES} from './sprite-rows.data.ts';

const HIT_WHITE = '#fbffdf';
const STRIDE_ROWS = [...BODY_ROWS.slice(0, 14), ...STRIDE_LEGS];

// A unit's two walk frames and its white hit silhouette.
export interface UnitFrames { walk: [Sprite, Sprite]; white: Sprite }

function unitFrames(pal: Palette): UnitFrames {
  const white = Object.fromEntries(Object.keys(pal).map(k => [k, HIT_WHITE]));
  return {walk: [makeSprite(BODY_ROWS, pal), makeSprite(STRIDE_ROWS, pal)], white: makeSprite(BODY_ROWS, white)};
}

// Prize icons re-centred into one 16 x 16 cell; money and hearts keep their own sizes.
export function buildIcons(): Record<string, Sprite> {
  const icons: Record<string, Sprite> = {};
  for (const [type, art] of Object.entries(ICON_ART)) icons[type] = makeSprite(art.rows, art.pal);
  for (const [type, rows] of Object.entries(PRIZE_ROWS)) icons[type] = makeSprite(rows, PRIZE_PALETTE);
  for (const type of PRIZE_TYPES) {
    const original = icons[type];
    if (!original) continue;
    const cell = makeCanvas(16, 16);
    context2d(cell).drawImage(original, Math.floor((16 - original.width) / 2), Math.floor((16 - original.height) / 2));
    icons[type] = cell;
  }
  return icons;
}

// A jacket in one colour (#rrggbb): its shadow side, the colour, a darker fold and a light trim.
export function jacketIn(color: string): Record<string, string> {
  return {A: mixHex(color, 0, 0.55), C: color, c: mixHex(color, 0, 0.25), L: mixHex(color, 255, 0.7)};
}

function mixHex(color: string, to: number, k: number): string {
  const n = Number.parseInt(color.slice(1, 7), 16), part = (shift: number) => {
    const v = (n >> shift) & 255;
    return Math.round(v + (to - v) * k).toString(16).padStart(2, '0');
  };
  return `#${part(16)}${part(8)}${part(0)}`;
}

export class SpriteCache {
  private readonly units: Record<string, UnitFrames> = {};
  private readonly seats: UnitFrames[] = [];
  private readonly icons: Record<string, Sprite>;
  private readonly shadows = new Map<string, Sprite>();

  constructor() {
    for (const [kind, pal] of Object.entries(UNIT_PALETTES)) this.units[kind] = unitFrames(pal);
    this.seatColors(null);
    this.icons = buildIcons();
  }

  // Each co-op seat's jacket: the game's own, or one in each given colour (a 52in1 round's seat colours).
  seatColors(colors: readonly string[] | null): void {
    const player = UNIT_PALETTES.player ?? {};
    this.seats.length = 0;
    const jackets = colors ? colors.map(jacketIn) : SEAT_JACKETS;
    for (const jacket of jackets) this.seats.push(unitFrames({...player, ...jacket}));
  }

  // A unit's frame: 0 or 1 while walking, or the white flash when hit. Seats recolour the contestant.
  unit(kind: string, frame: number, hit: boolean, seat = -1): Sprite | undefined {
    const set = seat >= 0 ? this.seats[seat] ?? this.seats[0] : this.units[kind];
    if (!set) return undefined;
    return hit ? set.white : set.walk[frame & 1];
  }

  has(kind: string): boolean { return kind in this.units; }

  icon(type: string): Sprite | undefined { return this.icons[type]; }

  // A soft ground shadow (rx by ry), drawn once and reused.
  shadow(rx: number, ry: number, color: string): Sprite {
    const key = `${rx}:${ry}:${color}`;
    let s = this.shadows.get(key);
    if (!s) {
      s = makeCanvas(rx * 2, ry * 2);
      const g = context2d(s);
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(rx, ry, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      this.shadows.set(key, s);
    }
    return s;
  }
}
