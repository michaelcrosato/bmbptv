// Zombies (walker, hunter, brute) with their reaching arms, and the mine with its blink and blast warning
// (legacy drawZombie 3268-3283, drawMine 3309).
import type {Enemy} from '../../sim/sim-api.ts';
import {line, rect, ring, type Ctx} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';

const PINK = '#ff678d';
// The mine's blast reaches 62 units (legacy drew 60, which understated it); it arms when a player comes within 85.
export const MINE_BLAST = 62;
export const MINE_TRIGGER = 85;

export function drawZombie(g: Ctx, e: Enemy, sc: Scene): void {
  const x = Math.round(e.x), y = Math.round(e.y), big = e.type === 'zbrute', size = big ? 1.15 : 1;
  const shadow = big ? 19 : 16;
  g.drawImage(sc.sprites.shadow(shadow, 6, '#07151b8c'), x - shadow, y + 6);
  const bob = Math.sin(e.walk * 1.5) > 0 ? 1 : 0;
  const sprite = sc.sprites.unit(e.type, Math.floor(e.walk) % 2, e.hit > 0);
  if (sprite) g.drawImage(sprite, x - 16 * size, y - 22 * size - bob, 32 * size, 36 * size);
  const a = e.aim + sc.rot, ca = Math.cos(a), sa = Math.sin(a);
  for (const side of [-1, 1]) {
    const sx = x + side * 13 * size, sy = y - 9 * size;
    line(g, sx, sy, sx + ca * 10, sy + sa * 10, '#25372b', 6);
    line(g, sx, sy, sx + ca * 10, sy + sa * 10, big ? '#acb27a' : '#929e6c', 4);
    rect(g, sx + ca * 11 - 2, sy + sa * 11 - 2, 4, 4, '#c1c78e');
  }
  rect(g, x - 3, y - 17 * size, 2, 2, '#ffe09a'); rect(g, x + 5, y - 17 * size, 2, 2, '#ffe09a');
  rect(g, x - 1, y - 12 * size, 6, 2, '#45392f');
  if (big) {
    rect(g, x - 15, y - 9, 5, 12, '#85966b'); rect(g, x + 12, y - 9, 5, 12, '#85966b');
    rect(g, x - 6, y + 2, 12, 4, '#463f32');
  }
  if (e.hp < e.maxHp && e.maxHp > 2) {
    rect(g, x - 14, y - 32, 28, 3, '#101c21'); rect(g, x - 14, y - 32, 28 * Math.max(0, e.hp) / e.maxHp, 3, '#b4d877');
  }
}

// Idle mines blink at 2 Hz, armed ones at 7 Hz and show the true blast radius. A player close to an idle mine
// also sees the faint trigger circle, so the danger is readable before it arms.
export function drawMine(g: Ctx, e: Enemy, playerNear: boolean, sc: Scene): void {
  const x = Math.round(e.x), y = Math.round(e.y), armed = e.mineT >= 0;
  const blink = Math.floor(sc.t * (armed ? 14 : 4)) % 2;
  g.drawImage(sc.sprites.shadow(16, 6, '#08151d78'), x - 16, y + 6);
  rect(g, x - 7, y - 12, 14, 25, '#252633'); rect(g, x - 12, y - 7, 24, 14, '#252633');
  rect(g, x - 9, y - 9, 18, 18, '#9a5b82'); rect(g, x - 7, y - 7, 14, 14, '#554457');
  rect(g, x - 3, y - 3, 6, 6, blink ? PINK : '#f5cca3');
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    rect(g, x + Math.cos(a) * 13 - 2, y + Math.sin(a) * 13 - 2, 4, 4, '#c4b6b6');
  }
  if (armed) {
    ring(g, x, y, MINE_BLAST, '#f57a9c88', 2);
    sc.text.draw(g, '!', x, y - 25, 2, PINK, 'center');
  } else if (playerNear) {
    const a = g.globalAlpha;
    g.globalAlpha = a * 0.35; ring(g, x, y, MINE_TRIGGER, '#f57a9c', 1); g.globalAlpha = a;
  }
}
