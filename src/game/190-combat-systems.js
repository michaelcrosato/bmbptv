import { BOUNDS, C, TAU } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { inkPlayerTick, isPaint, isX } from '../rooms/experiment/x-rooms-1.js';
import { xRaySurface, xRescuePlayer, xVisible } from '../rooms/experiment/x-rooms-2.js';
import { gRay, gSafe, gVisible, isGauntlet } from '../rooms/gauntlet/gauntlet-1.js';
import { H_GUNS } from '../rooms/halo/data.js';
import { hGunLevel, hInfiniteAmmo, hSafe, isHalo } from '../rooms/halo/halo-1.js';
import { hPlayerTick } from '../rooms/halo/halo-3.js';
import { BOOSTS } from '../content/boosts.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { clamp, coop, dist, hostRandom, rnd, settings, simRandom } from './010-core.js';
import { ENTITY_CAPS, FIRING_PHASES, setPhase, world } from './018-state.js';
import { audio } from './020-audio.js';
import {
  aimFromPlayer,
  bonusText,
  bonusValue,
  currentPerk,
  extendWeaponGift,
  giftDetail,
  grantGiftStat,
  specialWeaponLabel,
  startingPerksEnabled,
  tickSpecialWeapons,
} from './040-weapons-perks.js';
import {
  BONUS_TIERS,
  HOST_LINES,
  HOST_POOLS,
  SPONSORS,
  VEHICLE_TYPES,
  rollBonusTier,
} from './070-vehicles-sponsors-host.js';
import { announce, decal, explode, floatText, spark } from './080-camera-combat-a.js';
import { firePlayer, grantInvulnerability, updateTimedProtection } from './090-pickups-damage.js';
import { SECRETS, roomRecord } from './165-rooms-blueprints-b.js';
import { escapeHTML } from './180-circuit-travel.js';
import { stepPlayerMovement } from './200-player-enemies.js';
import { hudHTML, hudText, updateHUD } from './230-render-hud.js';
import { coopLiving, coopLocal } from './240-coop-base.js';
import { coopEvent, coopMoveHost } from './250-coop-net-1.js';
import { recordAlive, recordBump, recordPlayer } from './280-records.js';
import { addScore, leaveVehicle } from './290-coop-sim.js';
import { dv } from './415-dev-tools-b.js';
import { AP } from './460-adaptive-geometry.js';
import { layoutSponsorGifts } from './470-arcade-presentation.js';
import { inputVector } from './550-menu-input.js';
// Extra combat and reward systems. All timers use game time, so a pause stops them.
export function pickHost(pool) {
  const options = HOST_POOLS[pool] || [pool];
  if (!world.hostDeck[pool]?.length) world.hostDeck[pool] = options.slice().sort(() => hostRandom() - 0.5);
  return world.hostDeck[pool].pop();
}
export function hostLine(key, force = false) {
  if (!HOST_LINES[key] || world.state.mode !== 'play') return false;
  if (!force && (world.state.t - world.state.lastHost < 7 || world.state.t < world.state.hostQuiet)) return false;
  const accepted = audio.say(key, force);
  if (!accepted) {
    if (!settings.muted && settings.announcerVolume > 0 && audio.ctx) return false;
    world.state.quip = HOST_LINES[key];
    world.state.quipT = 4.4;
    world.state.caption = HOST_LINES[key];
    world.state.captionT = 4.4;
  }
  world.state.lastHost = world.state.t;
  return true;
}
export function creditEnemy(e, pl = world.p) {
  if (e.credited) return;
  e.credited = true;
  world.state.kills++;
  world.state.chain++;
  world.state.chainT = 2.4;
  if (!e.claimable) recordBump('kills', 1, recordPlayer(e.creditPid ?? pl.pid ?? 0, pl));
  if (world.state.mode === 'play')
    for (const q of coop.running ? coop.players.filter((q) => q.connected) : [pl])
      if (q.record) q.record.stats.bestChain = Math.max(q.record.stats.bestChain, world.state.chain);
  if (world.circuit && world.state.mode === 'play') {
    const rec = roomRecord();
    rec.kills++;
    rec.chain = Math.max(rec.chain, world.state.chain);
    if (VEHICLE_TYPES.includes(e.type)) rec.vehicles++;
    if (e.type === 'helicopter') rec.air++;
    if (e.type.startsWith('z') && e.killedBy === 'fire') rec.fire++;
  }
  const old = world.state.mult;
  world.state.mult = Math.min(5, 1 + Math.floor(world.state.chain / 10));
  if (old !== world.state.mult && world.state.mode === 'play') {
    floatText('x' + world.state.mult + ' CASH', pl.x, pl.y - 44, C.gold, 2);
    audio.play('cash');
  }
  addScore(e.value * world.state.mult, pl);
  if (world.state.mode === 'play' && world.state.kills % 11 === 0)
    hostLine(pickHost(e.type.startsWith('z') ? 'zombies' : 'streak'));
}
export function rayCircle(x, y, dx, dy, cx, cy, r) {
  const ox = x - cx,
    oy = y - cy,
    b = ox * dx + oy * dy,
    c = ox * ox + oy * oy - r * r;
  if (c <= 0) return 0;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}
export function rayWallDistance(x, y, dx, dy) {
  // World bounds stay the same when the camera zooms or turns.
  let d = Math.hypot(BOUNDS.r - BOUNDS.l, BOUNDS.b - BOUNDS.t);
  if (dx > 0.0001) d = Math.min(d, (BOUNDS.r - x) / dx);
  else if (dx < -0.0001) d = Math.min(d, (BOUNDS.l - x) / dx);
  if (dy > 0.0001) d = Math.min(d, (BOUNDS.b - y) / dy);
  else if (dy < -0.0001) d = Math.min(d, (BOUNDS.t - y) / dy);
  return Math.max(0, isX() ? xRaySurface(x, y, dx, dy, d, 2).t : isGauntlet() ? gRay(x, y, dx, dy, d) : d);
}
export function boardVehicle(e, pl = world.p) {
  if (e.dead || !e.claimable || pl.vehicle || pl.deadT > 0 || world.state.mode !== 'play') return false;
  e.dead = true;
  creditEnemy(e, pl);
  pl.vehicle = {
    type: e.type,
    hp: dv('vehicle.armor'),
    maxHp: dv('vehicle.armor'),
    ttl: dv('vehicle.time'),
    entryInvulnT: dv('vehicle.entryProtection'),
    entryInvulnMax: dv('vehicle.entryProtection'),
    vx: 0,
    vy: 0,
    heading: e.heading,
    aim: pl.aim,
    x: e.x,
    y: e.y,
    walk: 0,
    flash: 0,
    hit: 0,
    shootT: 1,
  };
  pl.x = clamp(e.x, BOUNDS.l, BOUNDS.r);
  pl.y = clamp(e.y, BOUNDS.t, BOUNDS.b);
  pl.r = 18;
  pl.fireT = 0;
  recordBump('vehicles', undefined, pl);
  audio.play('board');
  hostLine('boarded', true);
  spark(pl.x, pl.y, C.cyan, 25, 130);
  floatText(VEHICLE_STATS[e.type].label + ' / ' + pl.vehicle.hp + ' ARMOR', pl.x, pl.y - 45, C.cyan, 1);
  updateHUD(true);
  return true;
}
export function leaveVehicleLocal(destroyed = false, pl = world.p) {
  if (!pl.vehicle || world.state.mode !== 'play') return false;
  const old = pl.vehicle;
  old.entryInvulnT = 0;
  pl.vehicle = null;
  pl.r = 10;
  pl.fireT = 0.16;
  pl.invuln = Math.max(pl.invuln, destroyed ? 2 : 1.5);
  if (destroyed) {
    decal(pl.x, pl.y, 1);
    explode(pl.x, pl.y, 46);
    hostLine('vehicleLost', true);
    floatText('EJECTED / KEEP MOVING', pl.x, pl.y - 40, C.cyan, 1);
  } else {
    world.abandonedRides.push({
      ...old,
      x: pl.x,
      y: pl.y,
      room: world.circuit.current,
      claimable: false,
      hp: 0,
      maxHp: 1,
    });
    spark(pl.x, pl.y, C.cyan, 12, 90);
    floatText('ON FOOT / TIMER RUNS', pl.x, pl.y - 32, C.cyan, 1);
    audio.play('click');
  }
  updateHUD(true);
  return true;
}
export const GIFT_CHOICE_SECONDS = 10;
export function offerSponsorGifts(pl = world.p) {
  world.sponsorGifts = [];
  world.state.giftChosen = false;
  for (const q of coop.running ? coop.players : [pl]) {
    const pool = Object.keys(BOOSTS);
    for (let index = 0; index < 3; index++) {
      const type = pool.splice(Math.floor(simRandom() * pool.length), 1)[0];
      world.sponsorGifts.push({
        type,
        tier: rollBonusTier(bonusValue('luck', q)),
        owner: q.pid ?? 0,
        index,
        x: 480,
        y: 280,
        bob: rnd(0, TAU),
        lock: 0.9,
        sponsor: SPONSORS[world.state.round % SPONSORS.length],
      });
    }
  }
  layoutSponsorGifts();
  world.state.giftChoiceLeft = GIFT_CHOICE_SECONDS;
}
export function chooseSponsorGift(gift, pl = world.p) {
  if (
    (coop.running && coop.role === 'client') ||
    world.state.phase !== 'intermission' ||
    world.state.giftChosen ||
    !world.sponsorGifts.includes(gift) ||
    gift.owner !== (pl.pid ?? 0) ||
    gift.lock > 0
  )
    return false;
  const delta = grantGiftStat(gift.type, gift.tier, pl);
  world.state.prizes++;
  recordBump('gifts', undefined, pl);
  if (gift.type === 'ammo' || gift.type === 'specialization') extendWeaponGift(pl, pl, false, delta, gift.type);
  // Consume only this contestant's choices before another collision or timeout.
  world.sponsorGifts = world.sponsorGifts.filter((item) => item.owner !== gift.owner);
  spark(gift.x, gift.y, BONUS_TIERS[gift.tier - 1].color, 28, 150);
  const label = 'TIER ' + gift.tier + ' / ' + giftDetail(gift.type, pl, gift.tier);
  if (!coop.running || pl.pid === coop.myId) announce(label, 'Your bonus lasts for this run.', '', 2.6);
  else coopEvent('notice', { text: pl.name + ' / ' + label });
  audio.say('powerup', true);
  audio.play('power');
  audio.crowd();
  if (!world.sponsorGifts.length) {
    world.state.giftChosen = true;
    roomRecord().gift = true;
    setPhase(SECRETS[world.circuit.current] ? 'secretExit' : 'exit');
    world.state.phaseT = 0;
    world.circuit.doorLock = 0.6;
  }
  refreshBoostPanel();
  updateHUD(true);
  return true;
}
export function bonusRows(q = world.p) {
  return Object.keys(BOOSTS)
    .map(
      (k) =>
        '<div class="boost-row"><span>' +
        BOOSTS[k].stat +
        '</span><strong>' +
        bonusText(k, bonusValue(k, q)) +
        '</strong></div>',
    )
    .join('');
}
export function refreshBonusHUD() {
  const q = coop.running ? coopLocal() : world.p;
  hudText('hudBonusSummary', 'BONUSES · ' + (q.bonusCount || 0));
  hudHTML('hudBonusTotals', bonusRows(q));
}
export function refreshBoostPanel() {
  $('runBoosts').innerHTML =
    '<h3>' +
    escapeHTML(startingPerksEnabled() ? STARTING_PERKS[world.p.perk]?.name || 'LOADOUT' : 'STARTING PERKS DISABLED') +
    '</h3>' +
    (!startingPerksEnabled() ? '<p>Themed room: use its room action. Earned sponsor stats stay active.</p>' : '') +
    '<p>' +
    escapeHTML(
      isHalo() && world.p.hGuns
        ? world.p.hGuns
            .map(
              (gun) =>
                H_GUNS[gun.id].name +
                (currentPerk(world.p) === 'F' ? ' LV ' + hGunLevel(gun, world.p) : '') +
                (hInfiniteAmmo(world.p) ? ' ∞' : ' / ' + gun.ammo + ' rounds'),
            )
            .join(' + ')
        : specialWeaponLabel(world.p),
    ) +
    '</p><h3>YOUR BONUSES · ' +
    (world.p.bonusCount || 0) +
    (currentPerk(world.p) === 'G' ? ' · NEXT GIFT ×2' : '') +
    '</h3>' +
    bonusRows(world.p) +
    '<p>Bonuses stay through lives and continues. A new run resets them.</p>' +
    (world.p.vehicle
      ? '<p>' +
        VEHICLE_STATS[world.p.vehicle.type].label +
        ' · ' +
        world.p.vehicle.hp +
        ' armor hit left · ' +
        Math.ceil(world.p.vehicle.ttl) +
        ' seconds. E or B to leave.</p>'
      : '');
}
export function updateExpansionLocal(dt) {
  world.state.quipT = Math.max(0, world.state.quipT - dt);
  for (const gift of world.sponsorGifts) {
    gift.lock = Math.max(0, gift.lock - dt);
    if (gift.lock <= 0) {
      const collector = coop.running
        ? coopLiving().find((q) => q.pid === gift.owner && dist(gift, q) < 25)
        : world.p.deadT <= 0 && dist(gift, world.p) < 25
          ? world.p
          : null;
      if (collector) {
        if (coop.running) chooseSponsorGift(gift, collector);
        else chooseSponsorGift(gift);
        break;
      }
    }
  }
  for (const q of world.flames) {
    q.t -= dt;
    const ox = q.x,
      oy = q.y;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if ((isGauntlet() && !gVisible({ x: ox, y: oy }, q)) || (isX() && !xVisible({ x: ox, y: oy }, q))) q.t = 0;
    q.vx *= 0.99;
    q.vy *= 0.99;
  }
  world.flames = world.flames.filter((q) => q.t > 0 && q.x > 56 && q.x < 904 && q.y > 63 && q.y < 493);
  for (const q of world.shotLines) q.t -= dt;
  world.shotLines = world.shotLines.filter((q) => q.t > 0);
  if (world.p.vehicle) {
    world.p.vehicle.flash = Math.max(0, world.p.vehicle.flash - dt);
    world.p.vehicle.hit = Math.max(0, world.p.vehicle.hit - dt);
    if (!dv('vehicle.freezeTimer')) world.p.vehicle.ttl = Math.max(0, world.p.vehicle.ttl - dt);
    if (world.p.vehicle.ttl <= 0) leaveVehicle(true);
  }
  for (const ride of world.abandonedRides) {
    if (!dv('vehicle.freezeTimer')) ride.ttl -= dt;
    if (ride.ttl <= 0 && ride.room === world.circuit.current) {
      explode(ride.x, ride.y, 46);
      decal(ride.x, ride.y, 1);
    }
  }
  world.abandonedRides = world.abandonedRides.filter((v) => v.ttl > 0);
}

export function emitBullet(x, y, a, speed = 150, type = 'normal', source = 'house') {
  if (
    !dv('enemy.fire') ||
    (source === 'house' && !dv('boss.attacks')) ||
    world.enemyBullets.length >= ENTITY_CAPS.enemyBullets
  )
    return;
  speed *=
    dv('enemy.bulletSpeed') * (source === 'house' ? dv('boss.bulletSpeed') : dv('enemy.' + source + '.bulletSpeed', 1));
  world.enemyBullets.push({
    x,
    y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    t: 7,
    r: type === 'big' ? 6 : 4,
    type,
    dead: false,
  });
}
export function updatePlayerLocal(dt, demo = false, pl = world.p) {
  if (!demo && pl.lives <= 0) return;
  updateTimedProtection(dt, pl);
  pl.fireT = Math.max(0, pl.fireT - dt);
  pl.invuln = Math.max(0, pl.invuln - dt);
  pl.shield = Math.max(0, pl.shield - dt);
  tickSpecialWeapons(dt, pl);
  if (pl.deadT > 0) {
    pl.deadT -= dt;
    if (pl.deadT <= 0 && pl.lives > 0) {
      let safe = { x: 480, y: 350 },
        rating = -1;
      for (const spot of (isGauntlet()
        ? [
            { x: 480, y: 420 },
            { x: 100, y: 350 },
            { x: 860, y: 350 },
            { x: 240, y: 350 },
            { x: 720, y: 350 },
          ]
        : [
            { x: 480, y: 380 },
            { x: 220, y: 290 },
            { x: 740, y: 290 },
            { x: 480, y: 170 },
            { x: 480, y: 435 },
          ]
      ).map(AP)) {
        let near = 400;
        for (const e of world.enemies) near = Math.min(near, dist(spot, e));
        if (world.boss && !world.boss.dead) near = Math.min(near, dist(spot, world.boss) - world.boss.r);
        if (near > rating) {
          rating = near;
          safe = spot;
        }
      }
      if (isGauntlet()) safe = gSafe(safe.x, safe.y, pl.r);
      if (isHalo()) safe = hSafe(safe.x, safe.y, pl.r);
      pl.x = safe.x;
      pl.y = safe.y;
      if (isX()) xRescuePlayer(pl);
      grantInvulnerability(pl);
      spark(pl.x, pl.y, C.gold, 22, 130);
    }
    return;
  }
  if (demo) {
    pl.x = 480 + Math.sin(world.state.t * 0.65) * 250;
    pl.y = 287 + Math.sin(world.state.t * 0.97) * 118;
    pl.walk += dt * 10;
    pl.moving = true;
    let target = null,
      near = Infinity;
    for (const e of world.enemies) {
      const d = dist(e, pl);
      if (d < near) {
        near = d;
        target = e;
      }
    }
    if (target) firePlayer(aimFromPlayer(target.x, target.y, pl), true, pl);
    pl.invuln = 999;
    return;
  }
  recordAlive(dt, pl);
  const v = inputVector(undefined, pl);
  pl.aim = v.angle;
  if (pl.rollT > 0) v.firing = false;
  if (isPaint()) inkPlayerTick(dt, v, pl);
  if (isHalo()) hPlayerTick(dt, v, pl);
  recordBump(
    'distance',
    coop.running && coop.role === 'host' && pl.pid !== 0
      ? coopMoveHost(dt, v, pl)
      : stepPlayerMovement(dt, v, undefined, pl),
    pl,
  );
  if (v.firing && FIRING_PHASES.includes(world.state.phase)) firePlayer(v.angle, undefined, pl);
}
