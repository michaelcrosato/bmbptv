// Dungeon monsters and their generators: pathing around walls, holding range, telegraphed attacks, the sorcerer's
// blink, soft separation and contact damage; generators summon groups while the seals hold.
import {atan2, clamp, cos, dist, sin, TAU, type Vec} from '../../../core/core-api.ts';
import {
  damageEnemy, emitShot, hitPlayer, inputBlocked, isAlive, livingPlayers, nearbyEnemies, rand, randRange, spark,
  timedProtection, tune, type Enemy, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {GNT_COLORS} from '../gauntlet.data.ts';
import {gEnemy, gRoom} from '../gauntlet-state.ts';
import {GNT, GNT_SHARED, GNT_TYPE_BULLET_SPEED, GNT_TYPE_FREQUENCY} from '../gauntlet-tuning.ts';
import {
  gntBurst, gntFlow, gntLiveCount, gntMark, gntMove, gntSafe, gntSpawn, gntVisible,
} from '../keep/gauntlet-keep-api.ts';

export const GNT_AI = 'gauntlet-ai';
const RANGED = ['gDemon', 'gSorcerer', 'gLobber'];
const RELOAD: Record<string, number> = {gLobber: 3.6, gDemon: 2.4, gSorcerer: 3};

// An enemy shot, with the Dev Mode bullet speed multipliers.
export function gntShot(s: Sim, e: Enemy, angle: number, speed: number, type: string): void {
  const own = GNT_TYPE_BULLET_SPEED[e.type], v = speed * tune(s, GNT_SHARED.bulletSpeed) * (own ? tune(s, own) : 1);
  emitShot(s, e.x, e.y, cos(angle) * v, sin(angle) * v, type, e.type);
}

export function gntFrequency(s: Sim, type: string): number {
  const own = GNT_TYPE_FREQUENCY[type];
  return tune(s, GNT_SHARED.frequency) * (own ? tune(s, own) : 1);
}

// A spot 35 units from the generator, clear of walls and not on top of a player. A few angles are tried, so
// standing next to a generator no longer silences it.
function spawnSpot(s: Sim, e: Enemy, players: readonly Player[]): Vec | null {
  for (let tries = 0; tries < 4; tries++) {
    const a = randRange(s, GNT_AI, 0, TAU), spot = gntSafe(s, e.x + cos(a) * 35, e.y + sin(a) * 35, 13);
    if (!players.some(p => dist(p, spot) < 58)) return spot;
  }
  return null;
}

export function gntGeneratorStep(s: Sim, e: Enemy): void {
  const room = gRoom(s);
  if (tune(s, GNT_SHARED.spawnStop) || !tune(s, GNT.keys.generators) || room.stage !== 'seals') return;
  e.shootT -= s.dt * tune(s, GNT_SHARED.spawnRate);
  if (e.shootT > 0) return;
  e.shootT = tune(s, GNT.keys.genInterval);
  const coop = s.w.players.filter(p => p.connected).length > 1;
  const cap = Math.min(coop ? 70 : 120, tune(s, GNT.keys.cap)), burst = tune(s, GNT.keys.genBurst);
  const players = livingPlayers(s), mix = tune(s, GNT.keys.mix);
  let live = gntLiveCount(s);
  for (let i = 0; i < burst && live < cap; i++) {
    const spot = spawnSpot(s, e, players);
    if (!spot) continue;
    const type = mix !== 'original' ? mix : rand(s, GNT_AI) < 0.13 ? 'gSorcerer' : gEnemy(e).kind;
    if (gntSpawn(s, type, spot.x, spot.y)) live++;
    gntBurst(s, spot.x, spot.y, GNT_COLORS.genSpawn, 0.18);
  }
}

function attack(s: Sim, e: Enemy, t: Player): void {
  const a = e.aim;
  if (e.type === 'gDemon') for (const da of [-0.14, 0, 0.14]) gntShot(s, e, a + da, 156, 'ember');
  else if (e.type === 'gSorcerer') for (const da of [-0.25, 0.25]) gntShot(s, e, a + da, 177, 'arcane');
  else if (e.type === 'gLobber') {
    // Lobbed over walls at where the player stands now (not the locked aim).
    const x = clamp(t.x + randRange(s, GNT_AI, -18, 18), 110, 850);
    const y = clamp(t.y + randRange(s, GNT_AI, -18, 18), 110, 450);
    gntMark(s, 'gauntlet-lob', gntSafe(s, x, y, 10), tune(s, GNT.keys.lobRadius), tune(s, GNT.keys.lobWarning), 30);
  }
  spark(s, e.x, e.y, GNT_COLORS.attack, 4, 60);
}

// The ranged attack cycle: lock on 0.65 s before firing (slowing down), then fire. Returns the speed factor.
function attackCycle(s: Sim, e: Enemy, t: Player, aim: number, canSee: boolean): number {
  const fire = tune(s, GNT_SHARED.enemyFire);
  e.shootT -= s.dt * gntFrequency(s, e.type);
  if (e.shootT <= 0.65 && !e.lock && canSee && fire) { e.lock = true; e.tell = 0.65; e.aim = aim; }
  let factor = 1;
  if (e.lock) { e.tell = Math.max(0, e.tell - s.dt); factor = 0.25; }
  if (e.shootT <= 0) {
    if (canSee && fire) attack(s, e, t);
    e.shootT = RELOAD[e.type] ?? 3;
    e.lock = false;
    e.tell = 0;
  }
  return factor;
}

// Every few seconds a sorcerer close to its target blinks 105 units away from it.
function blink(s: Sim, e: Enemy, t: Player, range: number): void {
  const ge = gEnemy(e);
  ge.summon -= s.dt;
  if (ge.summon > 0) return;
  ge.summon = tune(s, GNT.keys.teleportGap);
  if (range >= 175) return;
  for (let n = 0; n < 10; n++) {
    const a = randRange(s, GNT_AI, 0, TAU), pos = gntSafe(s, e.x + cos(a) * 105, e.y + sin(a) * 105, e.r);
    if (dist(pos, t) <= 110 || dist(pos, e) <= 45) continue;
    gntBurst(s, e.x, e.y, GNT_COLORS.sorcererJump, 0.4);
    e.x = pos.x;
    e.y = pos.y;
    e.spawn = 0.6;
    gntBurst(s, e.x, e.y, GNT_COLORS.sorcererJump, 0.4);
    return;
  }
}

function separation(s: Sim, e: Enemy): Vec {
  let sx = 0, sy = 0;
  for (const o of nearbyEnemies(s, e.x, e.y)) {
    if (o === e || o.dead || o.type === 'gGenerator') continue;
    const d = dist(e, o), min = e.r + o.r + 2;
    if (d > 0 && d < min) { sx += (e.x - o.x) / d * (min - d) * 2; sy += (e.y - o.y) / d * (min - d) * 2; }
  }
  return {x: sx, y: sy};
}

// Touching a player hurts them. A ghost spends itself on the touch; it pays its score only when the touch landed
// (not when protection, a roll or a shield took it).
function contact(s: Sim, e: Enemy, t: Player): void {
  if (!isAlive(t) || dist(e, t) >= e.r + t.r) return;
  const guarded = t.invuln > 0 || timedProtection(t) > 0 || t.rollT > 0 || t.shield > 0 ||
    tune(s, GNT_SHARED.god) || inputBlocked(s);
  hitPlayer(s, t, e.type === 'gDeath' ? 45 : 25);
  if (e.type !== 'gGhost' || e.dead) return;
  if (!guarded) { damageEnemy(s, e, 100, {noDrop: true, owner: t.pid}); return; }
  e.dead = true;
  e.credited = true;
  gntBurst(s, e.x, e.y, GNT_COLORS.ghost, 0.5);
}

export function gntMonsterStep(s: Sim, e: Enemy, t: Player): void {
  const dt = s.dt, range = dist(e, t), aim = atan2(t.y - e.y, t.x - e.x);
  const ranged = RANGED.includes(e.type), ghostly = e.type === 'gGhost' || e.type === 'gDeath';
  const canSee = e.type === 'gLobber' || gntVisible(s, e, t, 2);
  const heading = ghostly ? aim : gntFlow(s, e, t);
  let speed = e.speed;
  if (ranged && range < 245 && range > 110 && canSee) speed *= 0.12;
  if (e.type === 'gSorcerer') blink(s, e, t, range);
  if (ranged) speed *= attackCycle(s, e, t, aim, canSee);
  else e.aim = aim;
  const push = separation(s, e);
  gntMove(s, e, (cos(heading) * speed + push.x) * dt, (sin(heading) * speed + push.y) * dt, ghostly);
  e.heading = heading;
  contact(s, e, t);
}
