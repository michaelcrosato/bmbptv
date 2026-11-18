// The four heroes (costume, walk, the weapon arm turned to the aim) and the dungeon pickups (key, food, potion,
// chest). Rolls, rides and protection rings use the shared art.
import {t} from '../../../lang/lang-api.ts';
import {ellipse, line, pxText, rect, ring, type Ctx, type DrawInfo} from '../../../render/render-api.ts';
import {weaponColor, type Pickup, type Player, type World} from '../../../sim/sim-api.ts';
import {GNT_HEROES} from '../gauntlet.data.ts';
import {gntHero, type GntPlayer} from '../gauntlet-state.ts';
import {gntPath} from './gauntlet-shapes-view.ts';

function head(g: Ctx, hero: string, x: number, y: number): void {
  if (hero === 'wizard') {
    gntPath(g, [[x - 9, y - 3], [x + 9, y - 3], [x + 10, y + 10], [x - 10, y + 10]], '#726696');
    rect(g, x - 5, y - 13, 10, 9, '#dfba90');
    gntPath(g, [[x - 12, y - 11], [x + 10, y - 11], [x + 3, y - 28], [x - 3, y - 19]], '#8c7ab8', '#c7b3ed', 1);
    rect(g, x - 7, y - 2, 14, 3, '#b8a25c');
  } else if (hero === 'elf') {
    rect(g, x - 5, y - 13, 10, 10, '#dfb68a');
    gntPath(g, [[x - 9, y - 11], [x + 8, y - 11], [x + 11, y - 23], [x - 4, y - 18]], '#72915e', '#aec989', 1);
    line(g, x + 4, y - 16, x + 14, y - 25, '#d4c2a2', 2);
    rect(g, x - 7, y - 3, 14, 11, '#658053');
    rect(g, x - 7, y + 6, 14, 3, '#a98a51');
  } else {
    rect(g, x - 8, y - 6, 16, 15, hero === 'valkyrie' ? '#85a6a4' : '#ac9a75');
    rect(g, x - 5, y - 15, 11, 11, '#d9c9a7');
    rect(g, x - 7, y - 18, 14, 6, '#a8aea0');
    rect(g, x - 1, y - 17, 3, 12, '#657b74');
    if (hero === 'warrior') {
      gntPath(g, [[x - 7, y - 17], [x - 13, y - 22], [x - 11, y - 12], [x - 7, y - 10]], '#bda67b');
      gntPath(g, [[x + 7, y - 17], [x + 13, y - 22], [x + 11, y - 12], [x + 7, y - 10]], '#bda67b');
    } else gntPath(g, [[x - 5, y - 19], [x - 2, y - 28], [x + 3, y - 26], [x + 6, y - 18]], '#e8dfba');
    rect(g, x - 9, y - 5, 4, 5, '#d6d4b0');
    rect(g, x + 5, y - 5, 4, 5, '#d6d4b0');
    rect(g, x - 8, y + 5, 16, 3, '#8c673f');
    rect(g, x - 2, y + 5, 4, 3, '#e7c781');
  }
}

// The weapon arm, in a frame turned to the aim: the hero weapon, or the special gun being carried.
function arm(g: Ctx, p: Player, hero: string, color: string): void {
  rect(g, 0, -2, 16, 4, '#896241');
  if (p.weapon !== 'blaster') {
    rect(g, 9, -4, 14, 8, weaponColor(p.weapon) || color);
    rect(g, 21, -2, 8, 4, '#ded8b2');
  } else if (hero === 'warrior') {
    gntPath(g, [[12, -3], [19, -9], [24, -7], [22, 7], [17, 8], [12, 3]], '#c6c8b9', '#f3e0bb', 1);
  }
  else if (hero === 'valkyrie') gntPath(g, [[17, -4], [29, 0], [17, 4]], '#d8e9db');
  else if (hero === 'wizard') { ellipse(g, 16, 0, 5, 5, '#b09bea'); ellipse(g, 16, 0, 2, 2, '#f5eaff'); }
  else {
    g.strokeStyle = '#d1b780';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(7, 0, 11, -1.1, 1.1);
    g.stroke();
    line(g, 12, -10, 12, 10, '#d6ceb4', 1);
  }
}

// A hero on foot, in world coordinates with the upright frame already set. False: let the shared art draw it.
export function gntDrawHero(g: Ctx, p: Player, d: DrawInfo): boolean {
  const gp = p.room as GntPlayer | null;
  if (!gp || p.vehicle) return false;
  if (d.kit.roll(g, p, GNT_HEROES[gp.hero].color)) return true;
  d.kit.protection(g, p);
  const h = gntHero(gp.hero), x = p.x, y = p.y, step = p.moving ? Math.sin(p.walk) * 2 : 0, alpha = g.globalAlpha;
  const rot = d.view.rotation, sx = Math.cos(p.aim + rot), sy = Math.sin(p.aim + rot);
  if (p.invuln > 0 && Math.floor(d.t * 12) % 2 === 0) g.globalAlpha = alpha * 0.58;
  ellipse(g, x, y + 14, 13, 6, '#07100cc0');
  gntPath(g, [[x - 9, y - 4], [x + 9, y - 4], [x + 12, y + 13 + step], [x, y + 9], [x - 11, y + 14 - step]], h.color,
    '#182a22', 1.5);
  rect(g, x - 6, y + 6, 4, 12 + step, '#302c26');
  rect(g, x + 3, y + 6, 4, 12 - step, '#302c26');
  rect(g, x - 7, y + 15 + step, 6, 3, '#aca58c');
  rect(g, x + 2, y + 15 - step, 6, 3, '#aca58c');
  head(g, gp.hero, x, y);
  g.save();
  g.translate(x + sx * 8, y + sy * 8);
  g.rotate(Math.atan2(sy, sx));
  arm(g, p, gp.hero, h.color);
  g.restore();
  if (p.shield > 0) { g.globalAlpha = alpha * 0.4; ring(g, x, y, 21, '#a0e1dd', 1.5); }
  g.globalAlpha = alpha;
  if (d.coop) pxText(g, p.name || `P${p.pid + 1}`, x, y - 33, 0.8, d.kit.seatColor(p.pid), 'center');
  return true;
}

// Vitality rides under each hero on foot (screen space, 28 pixels wide).
export function gntDrawVitality(g: Ctx, w: World, d: DrawInfo): void {
  for (const p of w.players) {
    const gp = p.room as GntPlayer | null;
    if (!gp || !p.connected || p.hp <= 0 || p.deadT > 0 || p.vehicle) continue;
    const at = d.camera.worldToScreen(p.x, p.y), x = at.x - 14, y = at.y + 23 * d.view.scale;
    if (at.x < 20 || at.x > d.view.w - 20 || at.y < 90 || at.y > d.view.h - 18) continue;
    rect(g, x - 1, y - 1, 30, 5, '#07121dc9');
    rect(g, x, y, 28 * Math.max(0, Math.min(1, gp.hp / (gp.hpMax || 1))), 3, '#6ef1d2');
  }
}

// Each dungeon item's label (room.gauntlet.item.<type>) and its colour.
const LABEL: Readonly<Record<string, string>> = {gKey: '#e4c88a', gFood: '#bdd1a4', gPotion: '#c8b5ee',
  gChest: '#e4c88a'};

function item(g: Ctx, type: string, x: number, y: number): void {
  if (type === 'gKey') {
    ring(g, x - 3, y - 6, 6, '#f2cb75', 3);
    line(g, x + 1, y - 1, x + 9, y + 8, '#e9bd62', 3);
    line(g, x + 5, y + 5, x + 9, y + 1, '#e9bd62', 3);
    line(g, x + 8, y + 8, x + 12, y + 4, '#e9bd62', 3);
  } else if (type === 'gFood') {
    ellipse(g, x, y + 4, 15, 7, '#96876a'); ellipse(g, x, y + 3, 12, 5, '#d6c8a0');
    ellipse(g, x - 2, y, 9, 6, '#a9673d');
    ellipse(g, x - 4, y - 2, 6, 4, '#d9a258'); line(g, x + 3, y + 1, x + 12, y - 6, '#ede2ba', 3);
    ellipse(g, x + 12, y - 6, 3, 3, '#f1e9cc');
  } else if (type === 'gPotion') {
    const a = g.globalAlpha;
    g.globalAlpha = a * 0.16; ellipse(g, x, y, 20, 20, '#b793ef'); g.globalAlpha = a;
    rect(g, x - 4, y - 14, 8, 7, '#bea278');
    gntPath(g, [[x - 4, y - 8], [x + 4, y - 8], [x + 4, y - 3], [x + 10, y + 4], [x + 8, y + 12], [x - 8, y + 12],
      [x - 10, y + 4], [x - 4, y - 3]], '#a58ad6', '#ddd4e8', 1.2);
    rect(g, x - 5, y + 3, 3, 7, '#e6d5ff');
  } else {
    rect(g, x - 14, y - 5, 28, 19, '#774f2e');
    gntPath(g, [[x - 14, y - 5], [x - 10, y - 12], [x + 10, y - 12], [x + 14, y - 5]], '#b28348', '#ccaa68', 1);
    rect(g, x - 13, y - 5, 26, 3, '#d4b271'); rect(g, x - 10, y - 10, 3, 23, '#c6a05a');
    rect(g, x + 7, y - 10, 3, 23, '#c6a05a'); rect(g, x - 3, y - 3, 6, 8, '#ead086');
    rect(g, x - 1, y - 1, 2, 3, '#5a4126');
  }
}

// Dungeon items bob upright with a label; others use the shared art.
export function gntDrawPickup(g: Ctx, it: Pickup, d: DrawInfo): boolean {
  const color = LABEL[it.type];
  if (!color) return false;
  const name = t(`room.gauntlet.item.${it.type.toLowerCase()}`);
  const y = it.y + (d.effects ? Math.sin(d.t * 3 + it.bob) * 2 : 0);
  d.upright(g, it.x, it.y, () => {
    ellipse(g, it.x, it.y + 10, 13, 4, '#0c161ac0');
    item(g, it.type, it.x, y);
    pxText(g, name, it.x, y + 21, 0.8, color, 'center');
  });
  return true;
}
