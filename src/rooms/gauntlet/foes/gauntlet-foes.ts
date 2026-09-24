// The dungeon's enemies as a whole: who acts each step, what damage they ignore (Death, the pausing King, phase
// floors), what they leave behind, Death's arrivals, the King's fall and the jump straight to the King.
import {keepWhere} from '../../../core/core-api.ts';
import {
  announce, caption, damageEnemy, floatText, rand, rebuildGrid, roomRecord, shake, sound, spark, tune,
  type Enemy, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {GNT_COLORS, GNT_GUNS, GNT_PICKUPS, GNT_START, GNT_TEXT} from '../gauntlet.data.ts';
import {gEnemy, gRoom, isGntType} from '../gauntlet-state.ts';
import {GNT, GNT_SHARED} from '../gauntlet-tuning.ts';
import {gntBurst, gntDrop, gntSpawn, gntTarget} from '../keep/gauntlet-keep-api.ts';
import {gntAwaken, gntKingStep} from './gauntlet-king.ts';
import {gntGeneratorStep, gntMonsterStep} from './gauntlet-monsters.ts';

const DROPS = 'gauntlet-drops';
const MAGIC = ['magic', 'nuke', 'wipe', 'gauntletFinish'];

export function gntEnemyUpdate(s: Sim, e: Enemy): boolean {
  if (!isGntType(e.type)) return false;
  const ge = gEnemy(e);
  ge.age += s.dt;
  ge.pause = Math.max(0, ge.pause - s.dt);
  if (e.spawn > 0 || tune(s, GNT_SHARED.freezeAI)) return true;
  const target = gntTarget(s, e);
  if (!target) return true;
  e.target = target.pid;
  if (e.type === 'gGenerator') gntGeneratorStep(s, e);
  else if (e.type === 'gWarden') gntKingStep(s, e, target);
  else gntMonsterStep(s, e, target);
  return true;
}

// Damage filter: Death shrugs off everything but potions and wipes; the King is immune while he gathers himself,
// and one hit can never skip a phase.
export function gntDamage(s: Sim, e: Enemy, dmg: number, kind: string): number | null {
  if (!isGntType(e.type)) return dmg;
  const room = gRoom(s);
  if (e.type === 'gDeath' && !MAGIC.includes(kind)) {
    if (e.hit > 0) return null;
    e.hit = 0.12;
    spark(s, e.x, e.y, GNT_COLORS.deathSpark, 3, 50);
    if (room.deathTipT <= 0) {
      floatText(s, 'USE A POTION / T', e.x, e.y - 27, GNT_COLORS.deathTip, 1);
      room.deathTipT = 3;
    }
    return null;
  }
  if (e.type !== 'gWarden' || kind === 'gauntletFinish') return dmg;
  const ge = gEnemy(e);
  if (ge.pause > 0) { spark(s, e.x, e.y, GNT_COLORS.kingImmune, 2, 40); return null; }
  if (tune(s, GNT.keys.holdKing)) dmg = Math.min(dmg, Math.max(0, e.hp - 0.01));
  if (ge.phase < 3) dmg = Math.min(dmg, Math.max(0, e.hp - e.maxHp * (3 - ge.phase) / 3));
  return dmg;
}

const BURST: Record<string, string> = {gGhost: GNT_COLORS.ghost, gDemon: GNT_COLORS.demon, gSorcerer: GNT_COLORS.arcane,
  gDeath: GNT_COLORS.arcane, gGenerator: GNT_COLORS.generator};

function generatorDown(s: Sim, e: Enemy): void {
  const room = gRoom(s), ge = gEnemy(e);
  if (ge.source >= 0) {
    room.destroyed = Math.min(4, room.destroyed + 1);
    if (ge.key) gntDrop(s, 'gKey', e.x, e.y);
  }
  gntDrop(s, 'gPotion', e.x + 25, e.y);
  gntDrop(s, 'gold', e.x - 22, e.y, 60);
  floatText(s, 'GENERATOR DOWN', e.x, e.y - 30, GNT_COLORS.genDown, 1);
  sound(s, 'boom');
  if (room.destroyed >= 4) caption(s, room.gate ? GNT_TEXT.sealsDoneGate : GNT_TEXT.sealsDone, 5);
}

// The King falls: every gate opens, the rest of the dungeon dies with him, and the clear sequence follows.
function kingDown(s: Sim, e: Enemy, owner: number): void {
  const room = gRoom(s), rec = roomRecord(s);
  Object.assign(room, {bossDead: true, stage: 'clear', gate: true, flanks: true, crown: true, crownT: 1.8});
  Object.assign(rec.extra, {gChests: room.chests, gBossDead: 1, gFoodLost: room.foodLost,
    gPotionsUsed: room.potionsUsed});
  for (const a of s.w.enemies) {
    if (a.dead || a === e) continue;
    a.spawn = 0;
    damageEnemy(s, a, 100000, {kind: 'gauntletFinish', noDrop: true, owner});
  }
  s.w.shots.length = 0;
  s.w.hazards.length = 0;
  sound(s, 'clear');
  shake(s, 9);
  announce(s, GNT_TEXT.crown[0], GNT_TEXT.crown[1], 'powerup', 2.2, GNT_TEXT.crown[2]);
}

function monsterDrops(s: Sim, e: Enemy): void {
  const n = rand(s, DROPS), food = tune(s, GNT.keys.foodDrop), potion = tune(s, GNT.keys.potionDrop);
  if (n < food) gntDrop(s, 'gFood', e.x, e.y, 45);
  else if (n < food + potion) gntDrop(s, 'gPotion', e.x, e.y, 50);
  else if (n < 0.32) gntDrop(s, rand(s, DROPS) < 0.25 ? 'gold' : 'cash', e.x, e.y, 25);
  if (rand(s, DROPS) < 0.025) {
    gntDrop(s, GNT_GUNS[Math.floor(rand(s, DROPS) * GNT_GUNS.length)] ?? 'spread', e.x, e.y, 30);
  }
  // The gold star (pickup.invulnerabilityDrop) is rolled by the shared kill code for every enemy, as in the legacy.
}

export function gntEnemyDeath(s: Sim, e: Enemy, noDrop: boolean, kind: string, owner: number): boolean {
  if (!isGntType(e.type)) return false;
  const power = e.type === 'gGenerator' ? 1.8 : e.type === 'gWarden' ? 4 : 1;
  gntBurst(s, e.x, e.y, BURST[e.type] ?? GNT_COLORS.other, power);
  if (e.type === 'gGenerator') generatorDown(s, e);
  else if (e.type === 'gWarden') kingDown(s, e, owner);
  else if (!noDrop && kind !== 'gauntletFinish') monsterDrops(s, e);
  return true;
}

// Death enters at the corner farthest from the first living player. With a banner, a potion appears for them too.
export function gntSummonDeath(s: Sim, p: Player | undefined, banner: boolean): Enemy | null {
  const x = p && p.x < 480 ? 840 : 120, y = p && p.y < 280 ? 440 : 120;
  const death = gntSpawn(s, 'gDeath', x, y);
  if (!banner) return death;
  gntDrop(s, 'gPotion', 480, 360, 60);
  announce(s, GNT_TEXT.death[0], GNT_TEXT.death[1], '', 2.5, GNT_TEXT.death[2]);
  return death;
}

// Jump to the King fight (Dev Mode, or the "Hollow King fight" start point). Chests are gone, so no secret.
export function gntSkipToBoss(s: Sim): void {
  const room = gRoom(s), w = s.w;
  w.enemies.length = 0;
  w.shots.length = 0;
  w.hazards.length = 0;
  keepWhere(w.pickups, i => !(GNT_PICKUPS as readonly string[]).includes(i.type));
  rebuildGrid(s);
  Object.assign(room, {destroyed: 4, keys: 0, gate: true, flanks: true, crown: false, stage: 'seals', bossDead: false});
  for (const [x, y] of GNT_START.bossFood) gntDrop(s, 'gFood', x, y);
  for (const [x, y] of GNT_START.potions) gntDrop(s, 'gPotion', x, y);
  const [px, py] = GNT_START.bossPlayer;
  w.players.forEach((p, i) => { p.x = px + (i - (w.players.length - 1) / 2) * 26; p.y = py; p.invuln = 2.5; });
  gntAwaken(s);
}

// A continue clears monsters near the player but keeps the generators and the King.
export function gntKeepOnContinue(e: Enemy): boolean { return e.type === 'gGenerator' || e.type === 'gWarden'; }
