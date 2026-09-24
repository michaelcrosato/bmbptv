// Guns drawn in the holder's aim: the standard gun (players, gunners, vehicle turrets), the heavy minigun with its
// turning barrels and the flame thrower (legacy drawGun 3164, drawHeavyGun 3176-3193). Each body is painted once
// per colour into a small canvas, so a frame draws a gun with one rotated drawImage.
import {context2d, line, makeCanvas, rect, type Ctx, type Sprite} from '../sprites/pixel-kit.ts';

// Canvas origin: the gun's pivot sits at (OX, OY) inside its sprite.
const OX = 14, OY = 12, SW = 56, SH = 30;
const GOLD = '#ffd766';

function sheet(paint: (r: (x: number, y: number, w: number, h: number, c: string) => void, g: Ctx) => void): Sprite {
  const c = makeCanvas(SW, SH), g = context2d(c);
  g.translate(OX, OY);
  paint((x, y, w, h, col) => rect(g, x, y, w, h, col), g);
  return c;
}

function standardGun(color: string, long: boolean): Sprite {
  return sheet(r => {
    r(-5, -5, long ? 34 : 28, 10, '#08131c'); r(0, -4, long ? 24 : 20, 7, '#798e8d');
    r(2, -4, long ? 22 : 16, 2, '#ced8be'); r(1, 1, 10, 3, '#405760'); r(3, -3, 6, 4, color);
    r(long ? 23 : 19, -3, 5, 6, '#1a2a35'); r(-1, 3, 5, 6, '#182a35');
  });
}

function minigun(spin: number): Sprite {
  return sheet(r => {
    r(-9, -8, 17, 16, '#07151d'); r(-7, -6, 13, 12, '#667b75'); r(-6, -5, 10, 3, '#b1c2a1');
    r(4, -7, 28, 14, '#0a1720');
    for (let i = 0; i < 3; i++) {
      r(5, -5 + i * 4, 25, 3, i === spin ? '#e6dcab' : '#82968c'); r(6, -5 + i * 4, 23, 1, '#f0e8bf');
    }
    r(23, -8, 4, 16, '#495d5b'); r(24, -7, 2, 14, '#c4c9a6'); r(30, -6, 4, 12, '#293e43');
    r(-4, 7, 7, 7, '#34474c'); r(-13, -5, 5, 10, '#ccab65');
  });
}

function flameThrower(): Sprite {
  return sheet((r, g) => {
    r(-10, -9, 17, 18, '#081620'); r(-8, -7, 12, 14, '#9c613e'); r(-7, -6, 4, 12, '#d6a066');
    r(-8, -3, 12, 3, '#354c4f');
    r(4, -5, 23, 10, '#152a32'); r(5, -4, 20, 3, '#c0b38b'); r(21, -7, 8, 14, '#805a3a'); r(23, -5, 4, 10, '#e2ba7b');
    line(g, -5, 9, 11, 13, '#080f17', 4); line(g, 11, 13, 20, 6, '#0c1921', 4); r(27, -2, 5, 4, '#dca55b');
    r(32, -1, 3, 2, '#ffbd61');
  });
}

export class GunArt {
  private readonly guns = new Map<string, Sprite>();
  private readonly spins = [minigun(0), minigun(1), minigun(2)];
  private readonly flame = flameThrower();

  private body(color: string, long: boolean): Sprite {
    const key = `${color}${long ? 'L' : ''}`;
    let s = this.guns.get(key);
    if (!s) { s = standardGun(color, long); this.guns.set(key, s); }
    return s;
  }

  // The standard gun at (x, y) aimed at `a` (screen radians inside upright frames).
  draw(g: Ctx, x: number, y: number, a: number, color: string, muzzle: boolean, long = false): void {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.rotate(a);
    g.drawImage(this.body(color, long), -OX, -OY);
    if (muzzle) { rect(g, long ? 28 : 24, -4, 6, 8, GOLD); rect(g, long ? 34 : 30, -2, 5, 4, '#fff6ca'); }
    g.restore();
  }

  // The minigun (barrels turn with the clock) or the flame thrower, with their own muzzle flashes.
  heavy(g: Ctx, x: number, y: number, a: number, type: 'minigun' | 'flame', flash: boolean, t: number): void {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.rotate(a);
    if (type === 'minigun') {
      g.drawImage(this.spins[Math.floor(t * 35) % 3] as Sprite, -OX, -OY);
      if (flash) {
        rect(g, 35, -6, 6, 12, '#ffc76c'); rect(g, 39, -3, 11, 6, '#fff1bd'); rect(g, 46, -1, 5, 2, '#ffffff');
      }
    } else {
      g.drawImage(this.flame, -OX, -OY);
      if (flash) { rect(g, 32, -4, 9, 8, '#ff8c41'); rect(g, 34, -2, 12, 4, '#ffe7a1'); }
    }
    g.restore();
  }
}
