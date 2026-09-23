import { TAU } from '../../core/constants.js';
import { G_SPECS } from './data.js';
import { gMove } from './player.js';
import { gBurst } from './render.js';
import { gAttack, gDrop, gFlow, gRuntime, gSafe, gState, gVisible, isGauntlet } from './room.js';
import { coop, dist, rnd, settings, simRandom } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { randomGun } from '../../game/070-vehicles-sponsors-host.js';
import { announce, floatText, spark } from '../../game/080-camera-combat-a.js';
import { clearWave, spawnEnemy } from '../../game/085-camera-combat-b.js';
import { damageEnemy } from '../../game/090-pickups-damage.js';
import { roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { emitBullet } from '../../game/190-combat-systems.js';
import { G_RANGED, nearby } from '../../game/200-player-enemies.js';
import { coopLiving } from '../../game/240-coop-base.js';
import { hitPlayer } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
/** @param {{ type: string }} e */
export function isGEnemy(e) {
  return !!G_SPECS[e.type];
}
/** @param {Enemy} e */
export function gInitEnemy(e) {
  e.gAge = 0;
  e.gPhase = 1;
  e.gAction = '';
  e.gWindup = 0;
  e.gVX = 0;
  e.gVY = 0;
  e.gSummon = 5;
  e.gPause = 0;
  if (e.type === 'gGenerator') {
    e.speed = 0;
    e.gKind = 'gGrunt';
    e.shootT = 2;
  }
  if (e.type === 'gWarden') {
    e.shootT = 1.7;
    e.gSummon = 7;
  }
}
/**
 * @param {string} type
 * @param {number} x
 * @param {number} y
 * @param {Record<string, any>} [extra]
 * @param {Player} [pl]
 * @returns {Enemy}
 */
export function gSpawn(type, x, y, extra = {}, pl = world.p) {
  const e = spawnEnemy(type, 2, undefined, undefined, pl);
  Object.assign(e, gSafe(x, y, e.r), extra);
  e.spawn = 0.8;
  return e;
}
export function gSkipToBoss() {
  const g = gState();
  if (!g) return;
  world.enemies = [];
  world.enemyBullets = [];
  world.hazards = [];
  world.pickups = world.pickups.filter((i) => !['gKey', 'gFood', 'gChest', 'gPotion'].includes(i.type));
  g.destroyed = 4;
  g.keys = 0;
  g.gate = true;
  g.flanks = true;
  g.crown = false;
  g.stage = 'seals';
  g.bossDead = false;
  gDrop('gFood', 240, 368);
  gDrop('gFood', 720, 368);
  gDrop('gPotion', 432, 360);
  gDrop('gPotion', 528, 360);
  world.p.x = 480;
  world.p.y = 376;
  world.p.invuln = 2.5;
  gAwaken();
}
export function gAwaken() {
  const g = gState();
  if (!g || g.stage === 'king' || g.bossDead || g.destroyed < 4 || !g.gate) return;
  g.stage = 'king';
  g.flanks = true;
  g.rev++;
  gRuntime.fields.clear();
  const king = gSpawn('gWarden', 480, 180);
  king.spawn = 2;
  king.gPause = 2;
  gBurst(480, 180, '#c8a4ff', 2);
  announce(
    'THE HOLLOW KING',
    'The side gates are open. Move away from the marked attacks.',
    '',
    3,
    'PHASE 1 / THE CROWN AWAKES',
  );
  audio.play('warning');
}
/**
 * @param {Enemy} e
 * @param {number} damage
 * @param {string} kind
 * @param {number} owner
 */
export function gDamageFilter(e, damage, kind, owner) {
  if (!isGauntlet() || !isGEnemy(e)) return false;
  if (e.type === 'gDeath' && !['magic', 'nuke', 'gauntletFinish'].includes(kind)) {
    if (e.hit <= 0) {
      e.hit = 0.12;
      spark(e.x, e.y, '#bca4e9', 3, 50);
      if ((gState().tipT || 0) <= 0) {
        floatText('USE A POTION / T', e.x, e.y - 27, '#d8b6ff', 1);
        gState().tipT = 3;
      }
    }
    return true;
  }
  if (e.type === 'gWarden' && e.gPause > 0 && kind !== 'gauntletFinish') {
    spark(e.x, e.y, '#e8d2ff', 2, 40);
    return true;
  }
  return false;
}
/**
 * @param {Enemy} e
 * @param {boolean} noDrop
 * @param {string} [kind]
 * @param {number} [owner]
 * @param {Player} [pl]
 */
export function gDeath(e, noDrop, kind, owner, pl = world.p) {
  const g = gState();
  if (!g) return;
  g.kills++;
  const color =
    e.type === 'gGhost'
      ? '#a2e6d5'
      : e.type === 'gDemon'
        ? '#ffac68'
        : e.type === 'gSorcerer' || e.type === 'gDeath'
          ? '#b996ff'
          : e.type === 'gGenerator'
            ? '#82ddbb'
            : '#d0b592';
  gBurst(e.x, e.y, color, e.type === 'gGenerator' ? 1.8 : e.type === 'gWarden' ? 4 : 1);
  if (e.type === 'gGenerator') {
    if (e.gSource !== undefined) {
      g.destroyed = Math.min(4, g.destroyed + 1);
      if (e.gKey) gDrop('gKey', e.x, e.y);
    }
    gDrop('gPotion', e.x + 25, e.y);
    gDrop('gold', e.x - 22, e.y, 60);
    floatText('GENERATOR DOWN', e.x, e.y - 30, '#bcf2c3', 1);
    audio.play('boom');
    g.rev++;
    if (g.destroyed >= 4) {
      world.state.caption = 'All generators destroyed. Take two keys to the gold gate.';
      world.state.captionT = 5;
    }
    return;
  }
  if (e.type === 'gWarden') {
    g.bossDead = true;
    g.stage = 'clear';
    g.crown = true;
    g.flanks = true;
    g.gate = true;
    g.rev++;
    roomRecord().gChests = g.chests;
    roomRecord().gSummary = { bossDead: true, foodLost: g.foodLost, potionsUsed: g.potionsUsed || 0 };
    for (const a of [...world.enemies])
      if (!a.dead && a !== e) damageEnemy(a, 100000, true, 'gauntletFinish', owner, pl);
    world.enemies = world.enemies.filter((a) => !a.dead);
    world.enemyBullets = [];
    world.hazards = [];
    audio.play('clear');
    world.state.shake = settings.fx ? 9 : 0;
    clearWave(pl);
    announce(
      'THE CROWN IS BROKEN',
      'The dungeon is clear. Take a sponsor gift, then choose your exit.',
      '',
      3.2,
      'THE GAUNTLET / CONQUERED',
    );
    return;
  }
  if (noDrop || kind === 'gauntletFinish') return;
  const n = simRandom();
  if (n < dv('gnt.foodDrop')) gDrop('gFood', e.x, e.y, 45);
  else if (n < dv('gnt.foodDrop') + dv('gnt.potionDrop')) gDrop('gPotion', e.x, e.y, 50);
  else if (n < 0.32) gDrop(simRandom() < 0.25 ? 'gold' : 'cash', e.x, e.y, 25);
  if (simRandom() < 0.025) gDrop(randomGun(), e.x, e.y, 30);
}
/**
 * @param {Enemy} e
 * @param {number} dt
 * @param {Player} [pl]
 */
export function gEnemyUpdate(e, dt, pl = world.p) {
  const g = gState();
  if (!g) return;
  e.gAge = (e.gAge || 0) + dt;
  e.gPause = Math.max(0, (e.gPause || 0) - dt);
  if (e.spawn > 0) return;
  const target = pl,
    range = dist(e, target),
    aim = Math.atan2(target.y - e.y, target.x - e.x),
    freq = dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1);
  if (e.type === 'gGenerator') {
    if (dv('spawn.stop') || !dv('gnt.generators') || g.stage !== 'seals') return;
    e.shootT -= dt * dv('spawn.rate');
    if (e.shootT <= 0) {
      e.shootT = dv('gnt.genInterval');
      const cap = Math.min(coop.running ? 70 : 120, dv('gnt.cap'));
      for (let i = 0; i < dv('gnt.genBurst') && world.enemies.filter((x) => !x.dead).length < cap; i++) {
        const a = rnd(0, TAU),
          s = gSafe(e.x + Math.cos(a) * 35, e.y + Math.sin(a) * 35, 13);
        if ((coop.running ? coopLiving(pl) : [pl]).some((q) => dist(q, s) < 58)) continue;
        const override = dv('gnt.mix'),
          type = override !== 'original' ? override : simRandom() < 0.13 ? 'gSorcerer' : e.gKind || 'gGrunt';
        gSpawn(type, s.x, s.y, undefined, pl);
        gBurst(s.x, s.y, '#93cdb0', 0.18);
      }
    }
    return;
  }
  if (e.type === 'gWarden') {
    gKing(e, dt, pl);
    return;
  }
  const canSee = e.type === 'gLobber' || gVisible(e, target, 2);
  let a = e.type === 'gGhost' || e.type === 'gDeath' ? aim : gFlow(e, target),
    speed = e.speed;
  const ranged = G_RANGED.has(e.type);
  if (ranged && range < 245 && range > 110 && canSee) speed *= 0.12;
  if (e.type === 'gSorcerer') {
    e.gSummon = (e.gSummon || 0) - dt;
    if (e.gSummon <= 0) {
      e.gSummon = dv('gnt.teleportGap');
      if (range < 175) {
        for (let n = 0; n < 10; n++) {
          const angle = rnd(0, TAU),
            pos = gSafe(e.x + Math.cos(angle) * 105, e.y + Math.sin(angle) * 105, e.r);
          if (dist(pos, target) > 110 && dist(pos, e) > 45) {
            gBurst(e.x, e.y, '#b8a2ff', 0.4);
            e.x = pos.x;
            e.y = pos.y;
            e.spawn = 0.6;
            gBurst(e.x, e.y, '#b8a2ff', 0.4);
            break;
          }
        }
      }
    }
  }
  if (ranged) {
    e.shootT -= dt * freq;
    if (e.shootT <= 0.65 && !e.lock && canSee && dv('enemy.fire')) {
      e.lock = true;
      e.tell = 0.65;
      e.aim = aim;
    }
    if (e.lock) {
      e.tell = Math.max(0, e.tell - dt);
      speed *= 0.25;
    }
    if (e.shootT <= 0) {
      if (canSee && dv('enemy.fire')) gAttack(e, e.type, pl);
      e.shootT = e.type === 'gLobber' ? 3.6 : e.type === 'gDemon' ? 2.4 : 3;
      e.lock = false;
      e.tell = 0;
    }
  } else e.aim = aim;
  let sx = 0,
    sy = 0;
  for (const other of nearby(e.x, e.y)) {
    if (other === e || other.dead || other.type === 'gGenerator') continue;
    const d = dist(e, other),
      min = e.r + other.r + 2;
    if (d > 0 && d < min) {
      sx += ((e.x - other.x) / d) * (min - d) * 2;
      sy += ((e.y - other.y) / d) * (min - d) * 2;
    }
  }
  gMove(
    e,
    (Math.cos(a) * speed + sx) * dt,
    (Math.sin(a) * speed + sy) * dt,
    e.type === 'gGhost' || e.type === 'gDeath',
    pl,
  );
  if (dist(e, target) < e.r + target.r && target.deadT <= 0) {
    if (pl.vehicle && e.ramT <= 0) {
      e.ramT = 0.3;
      damageEnemy(e, 3, undefined, undefined, undefined, pl);
      if (!e.dead) hitPlayer(undefined, pl);
    } else if (!pl.vehicle) hitPlayer(e.type === 'gDeath' ? 45 : 25, pl);
    if (e.type === 'gGhost' && !e.dead) damageEnemy(e, 100, true, undefined, undefined, pl);
  }
}
/**
 * @param {Enemy} e
 * @param {number} dt
 * @param {Player} [pl]
 */
export function gKing(e, dt, pl = world.p) {
  if (e.gPause > 0) return;
  const phase = e.hp > (e.maxHp * 2) / 3 + 0.001 ? 1 : e.hp > e.maxHp / 3 + 0.001 ? 2 : 3;
  if (phase > e.gPhase) {
    e.gPhase = phase;
    e.gPause = 1.4;
    e.gAction = '';
    e.tell = 0;
    e.shootT = 1.7;
    e.gSummon = 5;
    world.enemyBullets = [];
    world.hazards = [];
    gBurst(e.x, e.y, '#d6b5ff', 2);
    announce(
      'THE HOLLOW KING / ' + phase,
      ['', '', 'THE CURSE SPREADS', 'THE LAST CROWN'][phase],
      '',
      2.3,
      phase === 2 ? 'DODGE THE RUNE MARKS' : 'DODGE THE CHARGE',
    );
    return;
  }
  if (dv('gnt.holdKing') && e.hp < e.maxHp * 0.04) e.hp = e.maxHp * 0.04;
  const aim = Math.atan2(pl.y - e.y, pl.x - e.x),
    d = dist(e, pl);
  e.aim = aim;
  if (e.gAction === 'charge') {
    e.gWindup -= dt;
    if (e.gWindup > 0) {
      e.tell = e.gWindup;
      return;
    }
    const before = { x: e.x, y: e.y };
    gMove(e, e.gVX * dt, e.gVY * dt, undefined, pl);
    e.gPause = 0;
    e.gChargeT = Math.max(0, (e.gChargeT || 0) - dt);
    if (dist(before, e) < 1 || e.gChargeT <= 0) {
      e.gAction = '';
      e.gPause = 0.75;
      e.tell = 0;
      e.shootT = 2;
      gBurst(e.x, e.y, '#f0b46f', 1.2);
    }
    if (dist(e, pl) < e.r + pl.r) hitPlayer(38, pl);
    return;
  }
  if (d > 120) {
    const move = gFlow(e, pl);
    gMove(e, Math.cos(move) * e.speed * dt, Math.sin(move) * e.speed * dt, undefined, pl);
  }
  e.shootT -= dt * dv('enemy.frequency') * dv('enemy.gWarden.frequency');
  e.tell = e.shootT < 0.7 ? Math.max(0, e.shootT) : 0;
  if (e.shootT <= 0) {
    e.shootT = dv('gnt.kingAttack') / (1 + (phase - 1) * 0.18);
    e.tell = 0;
    if (dv('enemy.fire')) {
      if (phase === 1) {
        for (let k = -3; k <= 3; k++) emitBullet(e.x, e.y, aim + k * 0.19, 195, 'royal', 'gWarden');
      } else {
        const n = phase === 3 ? 24 : 20;
        for (let i = 0; i < n; i++) {
          const a = (i * TAU) / n + (e.gAge || 0) * 0.25;
          emitBullet(e.x, e.y, a, phase === 3 ? 205 : 165, 'arcane', 'gWarden');
        }
        if (world.hazards.length < 25)
          for (let i = 0; i < 3; i++) {
            const pos = gSafe(pl.x + rnd(-90, 90), pl.y + rnd(-75, 75), 10);
            world.hazards.push({ ...pos, r: 32, t: 1.4, max: 1.4, dead: false, gnt: true });
          }
      }
    }
    if (phase === 3 && dv('gnt.kingCharge') && d > 85 && gVisible(e, pl, e.r)) {
      e.gAction = 'charge';
      e.gWindup = 0.95;
      e.gVX = Math.cos(aim) * 385;
      e.gVY = Math.sin(aim) * 385;
      e.gChargeT = 0.65;
      e.aim = aim;
      e.tell = 0.95;
    }
  }
  if (e.gAction !== 'charge') e.gSummon -= dt;
  if (e.gSummon <= 0 && dv('gnt.kingAdds')) {
    e.gSummon = dv('gnt.kingSummonGap');
    for (
      let i = 0;
      i < phase * 2 + 2 && world.enemies.filter((q) => !q.dead).length < Math.min(100, dv('gnt.cap'));
      i++
    )
      gSpawn(
        phase === 3 ? (i % 3 ? 'gGhost' : 'gSorcerer') : phase === 2 ? (i % 2 ? 'gDemon' : 'gGrunt') : 'gGrunt',
        e.x + rnd(-70, 70),
        e.y + rnd(-70, 70),
        undefined,
        pl,
      );
  }
  if (dist(e, pl) < e.r + pl.r) hitPlayer(35, pl);
}
