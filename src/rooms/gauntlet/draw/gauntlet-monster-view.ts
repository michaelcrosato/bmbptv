// Dungeon monsters: ghosts and Death, grunts, ember demons, bone lobbers and veiled sorcerers, plus the spawn rune,
// shadow, hit flash, attack tell and health bar every monster shares.
import {ellipse, line, rect, type Ctx, type DrawInfo} from '../../../render/render-api.ts';
import type {Enemy, World} from '../../../sim/sim-api.ts';
import {GNT_SPECS} from '../gauntlet.data.ts';
import type {GntEnemy, GntRoom} from '../gauntlet-state.ts';
import {gntDrawGenerator, gntDrawKing, type MonsterLook} from './gauntlet-king-view.ts';
import {gntPath, gntRune} from './gauntlet-shapes-view.ts';

export function gntLook(e: Enemy): MonsterLook {
  const ge = e.room as GntEnemy | null;
  return {type: e.type, x: e.x, y: e.y, r: e.r, walk: e.walk, hit: e.hit, spawn: e.spawn, tell: e.tell, hp: e.hp,
    maxHp: e.maxHp, id: e.id, phase: ge?.phase ?? 1, pause: ge?.pause ?? 0, kind: ge?.kind ?? 'gGrunt',
    source: ge?.source ?? -1};
}

function spirit(g: Ctx, e: MonsterLook, step: number, flash: string | null): void {
  const {x, y} = e, death = e.type === 'gDeath';
  g.globalAlpha *= death ? 0.95 : 0.68;
  gntPath(g, [[x - 12, y + 12], [x - 10, y - 10], [x - 5, y - 18], [x + 5, y - 18], [x + 11, y - 10], [x + 13, y + 12],
    [x + 6, y + 9 + step], [x, y + 15], [x - 6, y + 10 - step]], flash ?? (death ? '#4d3d69' : '#a4d7c9'),
  death ? '#a388c3' : '#d6f2cf', 1);
  ellipse(g, x, y - 8, 6, 7, death ? '#b6adb5' : '#385a55');
  rect(g, x - 4, y - 10, 2, 3, death ? '#543566' : '#e5ffff');
  rect(g, x + 2, y - 10, 2, 3, death ? '#543566' : '#e5ffff');
  if (!death) return;
  rect(g, x - 3, y - 4, 6, 3, '#504152');
  line(g, x + 14, y - 18, x + 14, y + 18, '#97846c', 3);
  gntPath(g, [[x + 14, y - 19], [x + 4, y - 24], [x - 2, y - 21], [x + 4, y - 28], [x + 18, y - 23]], '#c8bacf');
}

function sorcerer(g: Ctx, x: number, y: number, flash: string | null): void {
  gntPath(g, [[x - 10, y - 8], [x + 9, y - 8], [x + 14, y + 15], [x, y + 11], [x - 12, y + 15]], flash ?? '#795a92',
    '#b390b2', 1);
  gntPath(g, [[x - 9, y - 6], [x - 8, y - 17], [x, y - 24], [x + 8, y - 17], [x + 9, y - 6]], '#52445f', '#977cad', 1);
  rect(g, x - 4, y - 13, 8, 5, '#1d2529');
  rect(g, x - 3, y - 12, 2, 2, '#c8edba');
  rect(g, x + 2, y - 12, 2, 2, '#c8edba');
  line(g, x + 14, y - 15, x + 13, y + 14, '#baa371', 2);
  ellipse(g, x + 14, y - 16, 4, 4, '#c2a0db');
}

function brute(g: Ctx, e: MonsterLook, flash: string | null): void {
  const {x, y} = e, demon = e.type === 'gDemon', lob = e.type === 'gLobber';
  const skin = flash ?? (demon ? '#b95c46' : lob ? '#b0a387' : '#8d9b65');
  rect(g, x - 10, y - 7, 20, 16, demon ? '#853e31' : lob ? '#564942' : '#645941');
  rect(g, x - 8, y - 7, 16, 7, skin);
  rect(g, x - 7, y - 17, 14, 13, skin);
  rect(g, x - 4, y - 12, 2, 2, '#111e16');
  rect(g, x + 3, y - 12, 2, 2, '#111e16');
  rect(g, x - 2, y - 7, 5, 2, '#ead9a9');
  rect(g, x - 10, y + 5, 20, 3, '#292e25');
  if (demon) {
    gntPath(g, [[x - 6, y - 16], [x - 12, y - 23], [x - 11, y - 11]], '#c4b382');
    gntPath(g, [[x + 6, y - 16], [x + 12, y - 23], [x + 11, y - 11]], '#c4b382');
    gntPath(g, [[x - 10, y - 5], [x - 20, y - 12], [x - 19, y + 6], [x - 11, y + 4]], '#95473b');
    gntPath(g, [[x + 10, y - 5], [x + 20, y - 12], [x + 19, y + 6], [x + 11, y + 4]], '#95473b');
    return;
  }
  line(g, x + 11, y - 4, x + 15, y + 8, '#9d8056', 3);
  if (lob) { ellipse(g, x + 13, y - 6, 5, 5, '#c2b7a0'); return; }
  rect(g, x + 11, y - 15, 8, 13, '#ac9570');
  rect(g, x + 10, y - 12, 10, 3, '#d4b27e');
}

function walker(g: Ctx, e: MonsterLook, step: number, flash: string | null): void {
  const {x, y} = e;
  rect(g, x - 7, y + 5, 5, 10 + step, '#322f25');
  rect(g, x + 2, y + 5, 5, 10 - step, '#322f25');
  rect(g, x - 9, y + 13 + step, 7, 3, '#9b8b65');
  rect(g, x + 2, y + 13 - step, 7, 3, '#9b8b65');
  if (e.type === 'gSorcerer') sorcerer(g, x, y, flash);
  else brute(g, e, flash);
}

// Any dungeon enemy, in world coordinates (the caller sets the upright frame). t: the animation clock.
export function gntDrawMonster(g: Ctx, e: MonsterLook, t: number): void {
  const {x, y} = e, step = Math.sin(e.walk) * 2, flash = e.hit > 0 ? '#fff3ce' : null, alpha = g.globalAlpha;
  if (e.spawn > 0) {
    g.globalAlpha = alpha * 0.5;
    gntRune(g, x, y, 25, '#90c99b', t);
    g.globalAlpha = alpha * (0.5 + 0.35 * Math.sin(e.spawn * 25));
  }
  ellipse(g, x, y + 13, e.r * 1.2, e.r * 0.45, '#08110dd0');
  if (e.type === 'gGenerator') gntDrawGenerator(g, e, t, flash);
  else if (e.type === 'gGhost' || e.type === 'gDeath') spirit(g, e, step, flash);
  else if (e.type === 'gWarden') gntDrawKing(g, e, t, flash);
  else walker(g, e, step, flash);
  if (e.tell > 0) ellipse(g, x, y - 25, 4, 4, '#ffc28d');
  g.globalAlpha = alpha;
  if (e.type !== 'gGenerator' && e.type !== 'gWarden' && e.hp < e.maxHp) {
    rect(g, x - 13, y - 29, 26, 3, '#131b18');
    rect(g, x - 12, y - 28, 24 * Math.max(0, e.hp / e.maxHp), 1, '#d4cb91');
  }
}

// The room view's enemy hook: dungeon enemies are drawn here (animated on the room clock), others by the shared art.
export function gntDrawEnemy(g: Ctx, e: Enemy, w: World, d: DrawInfo): boolean {
  if (!Object.hasOwn(GNT_SPECS, e.type)) return false;
  gntDrawMonster(g, gntLook(e), (w.room as GntRoom | null)?.time ?? d.t);
  return true;
}
