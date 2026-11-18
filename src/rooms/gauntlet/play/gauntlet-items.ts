// Dungeon items: keys, potions, food and chests; food that shots can destroy; the potion (ARCANE PURGE); and the
// line-of-sight rules for picking things up and for touch auto-aim.
import {angleDiff, atan2, cos, dist, keepWhere, type LineRef, lineRef, segmentDistance, sin,
  type Vec} from '../../../core/core-api.ts';
import {
  addScore, bonusFactor, damageEnemy, explodeFx, floatText, isAlive, roomRecord, sound, spark, splash, tune,
  type Bullet, type Enemy, type Pickup, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {GNT_COLORS, GNT_PICKUPS} from '../gauntlet.data.ts';
import {gPlayer, gRoom} from '../gauntlet-state.ts';
import {GNT, GNT_SHARED} from '../gauntlet-tuning.ts';
import {gntBurst, gntRing, gntVisible} from '../keep/gauntlet-keep-api.ts';

function foods(s: Sim): Pickup[] {
  return tune(s, GNT.keys.breakableFood) ? s.w.pickups.filter(i => i.type === 'gFood' && !i.collected) : [];
}

export function gntBreakFood(s: Sim, item: Pickup): void {
  if (item.collected) return;
  item.collected = true;
  gRoom(s).foodLost++;
  gntBurst(s, item.x, item.y, GNT_COLORS.foodLost, 0.5);
  floatText(s, lineRef('room.gauntlet.food_destroyed'), item.x, item.y - 20, GNT_COLORS.foodLostText, 0.9);
  sound(s, 'hit');
}

// A shot moving from (ax, ay) to (bx, by) breaks the first food it touches. True when it did.
export function gntFoodOnPath(s: Sim, ax: number, ay: number, bx: number, by: number, r: number): boolean {
  for (const item of foods(s)) {
    if (segmentDistance(item, {x: ax, y: ay}, {x: bx, y: by}) >= (r || 3) + 10) continue;
    gntBreakFood(s, item);
    return true;
  }
  return false;
}

// A rocket that meets a wall or food still explodes.
export function gntRocketWall(s: Sim, b: Bullet): void {
  if (b.weapon !== 'rocket') return;
  const blast = tune(s, GNT_SHARED.rocketBlast) * (1 + 0.3 * (b.level - 1)) * (b.blastScale || 1);
  splash(s, b.x, b.y, blast, b.damage * 0.8, b.owner);
}

// Hitscan (minigun) and cone (flame) weapons break food in their path too.
export function gntRayFood(s: Sim, x: number, y: number, angle: number, reach: number): void {
  const end = {x: x + cos(angle) * reach, y: y + sin(angle) * reach};
  for (const item of foods(s)) if (segmentDistance(item, {x, y}, end) < 10) gntBreakFood(s, item);
}
export function gntConeFood(s: Sim, x: number, y: number, angle: number, half: number, reach: number): void {
  const at = {x, y};
  for (const item of foods(s)) {
    const off = angleDiff(angle, atan2(item.y - y, item.x - x));
    if (dist(at, item) < reach + 10 && Math.abs(off) < half + 0.05 && gntVisible(s, at, item)) gntBreakFood(s, item);
  }
}

// Explosions do not reach through walls.
export function gntSplash(s: Sim, x: number, y: number, r: number, dmg: number, owner: number): boolean {
  const at = {x, y};
  explodeFx(s, x, y, r);
  for (const e of s.w.enemies) {
    if (!e.dead && dist(e, at) < r + e.r && gntVisible(s, at, e)) damageEnemy(s, e, dmg, {kind: 'normal', owner});
  }
  return true;
}

// Items are picked up (and pulled in) only in sight, and food or potions only when the hero can use them, so a
// full hero leaves them where they lie instead of dragging them along.
export function gntCanCollect(s: Sim, p: Player, item: Pickup): boolean {
  const gp = gPlayer(p);
  if (item.type === 'gFood' && gp.hp >= gp.hpMax) return false;
  if (item.type === 'gPotion' && gp.potions >= tune(s, GNT.keys.potionCap)) return false;
  return gntVisible(s, p, item);
}
// Touch auto-aim never locks onto Death (normal shots cannot hurt it) or onto enemies behind walls.
export function gntCanTarget(s: Sim, p: Player, e: Enemy): boolean {
  return e.type !== 'gDeath' && gntVisible(s, p, e, 1);
}

function describe(s: Sim, p: Player, item: Pickup): {text: LineRef; color: string} | null {
  const room = gRoom(s), gp = gPlayer(p), cap = tune(s, GNT.keys.potionCap);
  if (item.type === 'gPotion' && gp.potions >= cap) return null;
  if (item.type === 'gFood' && gp.hp >= gp.hpMax) return null;
  if (item.type === 'gKey') {
    room.keys++;
    sound(s, 'cash');
    return {text: lineRef('room.gauntlet.key', {keys: room.keys}), color: GNT_COLORS.key};
  }
  if (item.type === 'gPotion') {
    gp.potions = Math.min(cap, gp.potions + 1);
    sound(s, 'power');
    return {text: lineRef('room.gauntlet.potion'), color: GNT_COLORS.potion};
  }
  if (item.type === 'gFood') {
    const heal = Math.min(tune(s, GNT.keys.foodHeal), gp.hpMax - gp.hp);
    gp.hp += heal;
    sound(s, 'power');
    return {text: lineRef('room.gauntlet.food', {heal: Math.ceil(heal)}), color: GNT_COLORS.food};
  }
  room.chests++;
  roomRecord(s).extra.gChests = room.chests;
  const value = Math.round(tune(s, GNT.keys.chestValue) * bonusFactor(s, p, 'prize'));
  addScore(s, value, p.pid);
  p.stats.prizeValue += value;
  gntBurst(s, item.x, item.y, GNT_COLORS.chest, 1.4);
  sound(s, 'cash');
  return {text: lineRef('room.gauntlet.treasure', {value: Math.floor(value)}), color: GNT_COLORS.key};
}

// Dungeon pickups. A full potion belt or full vitality leaves the item on the floor.
export function gntCollect(s: Sim, p: Player, item: Pickup): boolean {
  if (!(GNT_PICKUPS as readonly string[]).includes(item.type)) return false;
  if (item.collected || !isAlive(p) || s.w.phase === 'transition') return true;
  const shown = describe(s, p, item);
  if (!shown) return true;
  item.collected = true;
  s.w.team.prizes++;
  roomRecord(s).prizes++;
  p.stats.pickups++;
  floatText(s, shown.text, item.x, item.y - 24, shown.color, 1);
  spark(s, item.x, item.y, shown.color, 9, 70);
  return true;
}

// T / gamepad Y / the POTION button: ARCANE PURGE. Hurts every monster in range (Death dies), clears shots and
// marks, and gives a moment of protection. It reaches through walls.
export function gntPotion(s: Sim, p: Player): void {
  const room = gRoom(s), gp = gPlayer(p);
  if (p.rollT > 0 || s.w.phase !== 'combat' || !isAlive(p) || room.stage === 'clear' || room.choice?.active) return;
  if (gp.potions <= 0) {
    if (gp.tipT <= 0) { floatText(s, lineRef('room.gauntlet.find_potion'), p.x, p.y - 34, GNT_COLORS.findPotion,
      1); gp.tipT = 1; }
    return;
  }
  if (gp.potionCD > 0) return;
  if (!tune(s, GNT_SHARED.infiniteAbility)) gp.potions--;
  gp.potionCD = 0.6;
  room.potionsUsed++;
  const r = tune(s, GNT.keys.potionRadius), dmg = tune(s, GNT.keys.potionDamage), at: Vec = {x: p.x, y: p.y};
  for (const e of s.w.enemies) {
    if (e.dead || dist(e, at) > r + e.r) continue;
    if (e.type !== 'gWarden') e.spawn = Math.min(e.spawn, 0.3); // monsters still rising from their rune are caught
    damageEnemy(s, e, e.type === 'gDeath' ? 100000 : dmg, {kind: 'magic', owner: p.pid});
  }
  keepWhere(s.w.shots, b => dist(b, at) > r);
  keepWhere(s.w.hazards, h => dist(h, at) > r);
  gntBurst(s, p.x, p.y, GNT_COLORS.purge, 2);
  gntRing(s, p.x, p.y, r, GNT_COLORS.purge);
  p.invuln = Math.max(p.invuln, 0.45);
  floatText(s, lineRef('room.gauntlet.arcane_purge'), p.x, p.y - 32, GNT_COLORS.purgeText, 1.4);
  sound(s, 'nuke');
}
