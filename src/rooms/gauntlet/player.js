import { BOUNDS } from '../../core/constants.js';
import { clamp, dist, money } from '../../core/math.js';
import { settings } from '../../core/storage.js';
import { G_HEROES } from './data.js';
import { gBurst } from './render.js';
import { gBreakFood, gIntersects, gRay, gSafe, gState, gWalls, isGauntlet } from './room.js';
import { audio } from '../../audio/audio.js';
import { recordBump } from '../../game/280-records.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { addScore } from '../../net/dispatch.js';
import { coopAction } from '../../net/session.js';
import { updateHUD } from '../../render/hud.js';
import { arcadeInputBlocked } from '../../sim/arcade.js';
import { roomRecord } from '../../sim/circuit.js';
import { clampPlayerToRoom } from '../../sim/doors.js';
import { floatText, spark } from '../../sim/effects.js';
import { damageEnemy } from '../../sim/enemies.js';
import { bonusValue } from '../../sim/perks.js';
import { prizePayout } from '../../sim/pickups.js';
import { timedProtection } from '../../sim/player.js';
import { checkSecret } from '../../sim/secrets.js';
import { world } from '../../sim/state.js';
import { rocketBlast, splash } from '../../sim/weapons.js';
/** @param {Player} [q] */
export function gHero(q = world.p) {
  return G_HEROES[q.gHero] || G_HEROES.warrior;
}
/**
 * @param {Enemy | Player} q
 * @param {number} dx
 * @param {number} dy
 * @param {boolean} [ghost]
 * @param {Player} [pl]
 */
export function gMove(q, dx, dy, ghost = false, pl = world.p) {
  if (ghost) {
    q.x = clamp(q.x + dx, BOUNDS.l, BOUNDS.r);
    q.y = clamp(q.y + dy, BOUNDS.t, BOUNDS.b);
    return;
  }
  const r = q.r || 10,
    steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 7));
  dx /= steps;
  dy /= steps;
  for (let i = 0; i < steps; i++) {
    if (!gWalls().some((w) => gIntersects(q.x + dx, q.y, r, w))) q.x += dx;
    if (!gWalls().some((w) => gIntersects(q.x, q.y + dy, r, w))) q.y += dy;
  }
  if (q === pl) clampPlayerToRoom(pl);
  else {
    q.x = clamp(q.x, BOUNDS.l, BOUNDS.r);
    q.y = clamp(q.y, BOUNDS.t, BOUNDS.b);
  }
  // Spawn, resize and test jumps can place a unit inside a wall. Recover once, without crossing it during normal movement.
  if (gWalls().some((w) => gIntersects(q.x, q.y, r, w))) Object.assign(q, gSafe(q.x, q.y, r));
}
/**
 * @param {Player} q
 * @param {string} id
 */
export function gSetHero(q, id, refill = false) {
  if (!G_HEROES[id]) id = 'warrior';
  const ratio = q.gHPMax ? clamp(q.gHP / q.gHPMax, 0, 1) : 1;
  q.gHero = id;
  q.gHPMax = G_HEROES[id].hp * dv('gnt.vitalityScale');
  q.gHP = refill ? q.gHPMax : q.gHPMax * ratio;
  q.gChosen = true;
}
/**
 * @param {Thing} item
 * @param {Player} [pl]
 */
export function gCollect(item, pl = world.p) {
  if (!isGauntlet() || !['gKey', 'gPotion', 'gFood', 'gChest'].includes(item.type)) return false;
  if (
    item.collected ||
    world.state.mode !== 'play' ||
    pl.deadT > 0 ||
    pl.lives <= 0 ||
    world.state.phase === 'transition'
  )
    return true;
  const g = gState();
  if (!g) return true;
  if (item.type === 'gPotion' && (pl.gPotions || 0) >= dv('gnt.potionCap')) return true;
  if (item.type === 'gFood' && pl.gHP >= pl.gHPMax) return true;
  item.collected = true;
  world.state.prizes++;
  roomRecord().prizes++;
  recordBump('pickups', undefined, pl);
  let text = '',
    color = '#e8c778';
  if (item.type === 'gKey') {
    g.keys++;
    text = 'KEY ' + g.keys + '/2';
    audio.play('cash');
  }
  if (item.type === 'gPotion') {
    pl.gPotions = Math.min(dv('gnt.potionCap'), (pl.gPotions || 0) + 1);
    text = 'POTION / T';
    color = '#b69cff';
    audio.play('power');
  }
  if (item.type === 'gFood') {
    const heal = Math.min(dv('gnt.foodHeal'), pl.gHPMax - pl.gHP);
    pl.gHP += heal;
    text = 'FOOD +' + Math.ceil(heal);
    color = '#bbdf93';
    audio.play('power');
  }
  if (item.type === 'gChest') {
    g.chests++;
    roomRecord().gChests = g.chests;
    addScore(prizePayout(dv('gnt.chestValue'), pl), pl);
    text = 'TREASURE +' + money(prizePayout(dv('gnt.chestValue'), pl));
    audio.play('cash');
    gBurst(item.x, item.y, '#f5cd6e', 1.4);
    if (g.chests === 4) checkSecret(pl);
  }
  floatText(text, item.x, item.y - 24, color, 1);
  spark(item.x, item.y, color, 9, 70);
  updateHUD(true);
  return true;
}
export function gPotion() {
  if (arcadeInputBlocked() || world.p.rollT > 0) return false;
  if (
    !isGauntlet() ||
    world.state.mode !== 'play' ||
    world.state.phase !== 'combat' ||
    world.p.deadT > 0 ||
    world.p.lives <= 0
  )
    return false;
  if (coopAction('gauntletPotion')) return true;
  if ((world.p.gPotions || 0) <= 0) {
    floatText('FIND A POTION', world.p.x, world.p.y - 34, '#b7a1df', 1);
    return false;
  }
  if (world.p.gPotionCD > 0) return false;
  if (!dv('player.infiniteAbility')) world.p.gPotions--;
  world.p.gPotionCD = 0.6;
  gState().potionsUsed = (gState().potionsUsed || 0) + 1;
  const radius = dv('gnt.potionRadius'),
    damage = dv('gnt.potionDamage'),
    owner = world.p.pid ?? 0;
  for (const e of [...world.enemies])
    if (!e.dead && dist(e, world.p) <= radius + e.r)
      damageEnemy(e, e.type === 'gDeath' ? 100000 : damage, false, 'magic', owner);
  world.enemyBullets = world.enemyBullets.filter((b) => dist(b, world.p) > radius);
  world.hazards = world.hazards.filter((h) => dist(h, world.p) > radius);
  gBurst(world.p.x, world.p.y, '#c6a3ff', 2);
  world.explosions.push({ x: world.p.x, y: world.p.y, r: radius, t: 0, max: 0.6, color: '#c6a3ff', shock: true });
  world.p.invuln = Math.max(world.p.invuln, 0.45);
  floatText('ARCANE PURGE', world.p.x, world.p.y - 32, '#d5c3ff', 1.4);
  audio.play('nuke');
  updateHUD(true);
  return true;
}
/** @param {Player} [pl] */
export function gAbsorbHit(amount = 25, pl = world.p) {
  if (
    !gState() ||
    !['combat', 'intro'].includes(world.state.phase) ||
    world.state.mode !== 'play' ||
    pl.deadT > 0 ||
    pl.lives <= 0 ||
    pl.invuln > 0 ||
    timedProtection(pl) > 0 ||
    pl.shield > 0 ||
    pl.vehicle ||
    dv('player.god')
  )
    return false;
  if (!Number.isFinite(pl.gHP)) gSetHero(pl, dv('gnt.hero'), true);
  pl.gHP = Math.max(0, pl.gHP - amount * dv('gnt.damageTaken'));
  if (pl.gHP <= 0) {
    pl.gHP = pl.gHPMax;
    return false;
  }
  pl.invuln = dv('gnt.hitGrace');
  world.state.shake = settings.fx ? 3 : 0;
  gBurst(pl.x, pl.y, '#f2b883', 0.35);
  audio.play('hit');
  floatText('-' + Math.round(amount * dv('gnt.damageTaken')), pl.x, pl.y - 24, '#ffaaa0', 1);
  return true;
}
/**
 * @param {number} a
 * @param {boolean} [demo]
 * @param {Player} [pl]
 */
export function gFire(a, demo = false, pl = world.p) {
  const h = gHero(pl),
    power = (1 + bonusValue('damage', pl)) * dv('player.damage') * dv('gnt.' + pl.gHero + '.damage', h.damage);
  pl.fireT = dv('gnt.' + pl.gHero + '.interval', h.rate) / (1 + bonusValue('rate', pl)) / dv('player.fireRate');
  pl.aim = a;
  for (const off of pl.gHero === 'elf' ? [-0.045, 0.045] : [0]) {
    const angle = a + off,
      v = dv('gnt.' + pl.gHero + '.shotSpeed', h.shotSpeed),
      start = Math.min(17, gRay(pl.x, pl.y, Math.cos(angle), Math.sin(angle), 17, 3));
    world.bullets.push({
      owner: pl.pid ?? 0,
      x: pl.x + Math.cos(angle) * start,
      y: pl.y + Math.sin(angle) * start,
      px: pl.x,
      py: pl.y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      angle,
      type: pl.gHero === 'valkyrie' ? 'laser' : 'blaster',
      gHero: pl.gHero,
      t: 2,
      r: pl.gHero === 'warrior' ? 6 : 4,
      damage: power,
      hitIds: new Set(),
      dead: false,
    });
  }
  if (!demo) {
    world.state.shots++;
    recordBump('shots', undefined, pl);
  }
  audio.play(pl.gHero === 'wizard' ? 'laser' : 'shot');
}
/** @param {Thing} b */
export function gBulletWall(b) {
  if (!isGauntlet()) return false;
  const ox = b.px ?? b.x,
    oy = b.py ?? b.y,
    d = Math.hypot(b.x - ox, b.y - oy);
  if (!d) return false;
  const t = gRay(ox, oy, (b.x - ox) / d, (b.y - oy) / d, d, b.r || 2);
  if (t < d - 0.001) {
    b.x = ox + ((b.x - ox) / d) * Math.max(0, t - 0.3);
    b.y = oy + ((b.y - oy) / d) * Math.max(0, t - 0.3);
    b.dead = true;
    if (b.type === 'rocket') splash(b.x, b.y, rocketBlast(b), b.damage * 0.8, b.owner ?? 0);
    else spark(b.x, b.y, b.gHero ? G_HEROES[b.gHero].color : '#e9c584', 3, 60);
    return true;
  }
  return false;
}
/** @param {Thing} b */
export function gFoodHit(b) {
  if (!gState() || !dv('gnt.breakableFood')) return false;
  for (const i of world.pickups)
    if (i.type === 'gFood' && !i.collected) {
      const ox = b.px ?? b.x,
        oy = b.py ?? b.y,
        dx = b.x - ox,
        dy = b.y - oy,
        t = clamp(((i.x - ox) * dx + (i.y - oy) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      if (Math.hypot(i.x - ox - t * dx, i.y - oy - t * dy) < (b.r || 3) + 10) {
        gBreakFood(i);
        b.dead = true;
        return true;
      }
    }
  return false;
}
