// The keep's two big shapes: a monster generator (a pillared shrine with a glowing rune window) and the Hollow King.
import {t as say} from '../../../lang/lang-api.ts';
import {ellipse, line, pxText, rect, type Ctx} from '../../../render/render-api.ts';
import {gntPath, gntRune} from './gauntlet-shapes-view.ts';

// What the monster drawings need from an enemy and its dungeon part.
export interface MonsterLook {
  type: string; x: number; y: number; r: number; walk: number; hit: number; spawn: number; tell: number; hp: number;
  maxHp: number; id: number; phase: number; pause: number; kind: string; source: number;
}

export const GNT_GLOW: Readonly<Record<string, string>> = {gGhost: '#a2e6db', gDemon: '#eeaa71', gLobber: '#cea3ef'};

export function gntDrawGenerator(g: Ctx, e: MonsterLook, t: number, flash: string | null): void {
  const {x, y} = e, glow = GNT_GLOW[e.kind] ?? '#b2d784', alpha = g.globalAlpha;
  g.globalAlpha = alpha * 0.3;
  ellipse(g, x, y, 28, 33, glow);
  g.globalAlpha = e.spawn > 0 ? 0.7 : alpha;
  rect(g, x - 22, y + 7, 44, 10, '#252e28');
  rect(g, x - 19, y - 27, 38, 38, flash ?? '#646c55');
  rect(g, x - 15, y - 24, 30, 3, '#a2a185');
  rect(g, x - 13, y - 19, 26, 30, '#142923');
  gntPath(g, [[x - 13, y - 7], [x - 8, y - 18], [x + 8, y - 18], [x + 13, y - 7], [x + 13, y + 11], [x - 13, y + 11]],
    '#142423');
  g.save();
  g.beginPath();
  g.rect(x - 12, y - 19, 24, 29);
  g.clip();
  g.globalAlpha = 0.32 + 0.18 * Math.sin(t * 3 + e.id);
  gntRune(g, x, y - 3, 15, glow, -t * 0.8);
  g.restore();
  for (const sx of [-19, 15]) {
    rect(g, x + sx, y - 25, 4, 38, '#858a68');
    for (let dy = -18; dy < 13; dy += 9) rect(g, x + sx, y + dy, 4, 1, '#444f3f');
  }
  gntPath(g, [[x - 23, y - 24], [x, y - 36], [x + 23, y - 24]], '#6e765b', '#92977a', 1);
  ellipse(g, x, y - 25, 4, 4, glow);
  line(g, x - 6, y - 25, x + 6, y - 25, '#eaf2bb', 1);
  rect(g, x - 23, y + 23, 46, 4, '#0d1a17');
  rect(g, x - 22, y + 24, 44 * Math.max(0, e.hp / e.maxHp), 2, glow);
  const name = e.source >= 0 ? say('room.gauntlet.view.seal', {n: e.source + 1}) : say('room.gauntlet.view.spawner');
  pxText(g, name, x, y + 32, 0.7, glow, 'center');
}

const PHASE_COLOR = ['#976044', '#976044', '#926fb7', '#c15e67'];

function kingBody(g: Ctx, x: number, y: number, step: number, flash: string | null): void {
  gntPath(g, [[x - 22, y - 12], [x + 22, y - 12], [x + 30, y + 25], [x + 11, y + 20], [x, y + 29], [x - 12, y + 20],
    [x - 30, y + 25]], '#512d41', '#9c5b65', 1.5);
  rect(g, x - 17, y + 8, 12, 19 + step, '#363c40');
  rect(g, x + 5, y + 8, 12, 19 - step, '#363c40');
  rect(g, x - 22, y + 24 + step, 18, 6, '#a4a898');
  rect(g, x + 5, y + 24 - step, 18, 6, '#a4a898');
  gntPath(g, [[x - 23, y - 14], [x + 23, y - 14], [x + 18, y + 14], [x - 17, y + 14]], flash ?? '#737e76',
    '#bdbda1', 2);
  for (const sx of [-29, 17]) {
    rect(g, x + sx, y - 17, 13, 13, '#b1b29a');
    gntPath(g, [[x + sx, y - 17], [x + sx + 3, y - 29], [x + sx + 8, y - 18]], '#ded6ac');
  }
}

function kingHead(g: Ctx, x: number, y: number, flash: string | null): void {
  rect(g, x - 11, y - 32, 22, 21, flash ?? '#c2b79d');
  rect(g, x - 7, y - 26, 5, 5, '#392337');
  rect(g, x + 3, y - 26, 5, 5, '#392337');
  rect(g, x - 6, y - 24, 3, 2, '#ffa37f');
  rect(g, x + 4, y - 24, 3, 2, '#ffa37f');
  rect(g, x - 5, y - 16, 10, 3, '#565140');
  gntPath(g, [[x - 14, y - 32], [x - 16, y - 44], [x - 6, y - 38], [x, y - 48], [x + 6, y - 38], [x + 16, y - 44],
    [x + 14, y - 32]], '#bda05d', '#f3d595', 1.5);
  line(g, x + 36, y - 21, x + 33, y + 28, '#afa177', 4);
  gntPath(g, [[x + 28, y - 23], [x + 35, y - 34], [x + 41, y - 23], [x + 35, y - 17]], '#b497d3', '#e5ceff', 1.5);
}

export function gntDrawKing(g: Ctx, e: MonsterLook, t: number, flash: string | null): void {
  const {x, y} = e, step = Math.sin(e.walk) * 2;
  kingBody(g, x, y, step, flash);
  gntRune(g, x, y, 11, PHASE_COLOR[e.phase] ?? '#976044', t * 0.3);
  rect(g, x - 18, y + 10, 36, 5, '#a18350');
  rect(g, x - 4, y + 9, 8, 8, '#ebc786');
  kingHead(g, x, y, flash);
  if (e.pause > 0) gntRune(g, x, y, 41, '#d5b8e8', t);
}
