import { C, TAU } from '../core/constants.js';
import { activeRoom, enemyHome } from '../rooms/registry.js';
import { doors } from '../content/doors.js';
import { ENEMY_SPECS } from '../content/enemies.js';
import { WEAPONS } from '../content/weapons.js';
import { COOP_COLORS, clamp, coop, dist, money, rnd } from './010-core.js';
import { TUNING } from './015-tuning.js';
import { setPhase, world } from './018-state.js';
import { audio } from './020-audio.js';
import { makeFloor, pickPrize } from './030-font-sprites-prizes.js';
import {
  TACTICAL_ROLL_COOLDOWN,
  TACTICAL_ROLL_SECONDS,
  bonusValue,
  currentPerk,
  playerMuzzle,
  resetWeaponInventory,
  startingPerksEnabled,
  weaponTime,
} from './040-weapons-perks.js';
import { VEHICLE_TYPES } from './070-vehicles-sponsors-host.js';
import { announce, clearInputs, floatText, spark } from './080-camera-combat-a.js';
import { collect, damageBoss, damageEnemy, spawnPickup } from './090-pickups-damage.js';
import { startEncounter } from './100-circuit.js';
import { arcadeInputBlocked } from './110-secrets-arcade-stage.js';
import { ROOMS } from './160-rooms-blueprints-1.js';
import { SECRETS, roomDef, roomRecord, roomSpawnPlan } from './165-rooms-blueprints-b.js';
import { doorReached, portalList } from './170-rooms-blueprints-2.js';
import { finishRoom, paintRoomFloor } from './180-circuit-travel.js';
import { hostLine, offerSponsorGifts, pickHost } from './190-combat-systems.js';
import { updateHUD } from './230-render-hud.js';
import { coopClaimLife, coopHealthScale, coopInputFor } from './240-coop-base.js';
import { coopAction } from './265-coop-net-b.js';
import { recordBump } from './280-records.js';
import { addScore, placeAtEntry, useNuke } from './290-coop-sim.js';
import { dv } from './415-dev-tools-b.js';
import { devEnemyTune } from './420-dev-tools-2.js';
import { AX, AY } from './460-adaptive-geometry.js';
import { inputVector } from './550-menu-input.js';
import { roomEditorTrace } from './570-room-editor-1.js';
/** @typedef {{ x: number, y: number, facing: number }} EnemyPlacement A fixed spawn spot (room layouts, the room editor); facing in degrees. */
/**
 * @param {EnemyPlacement | null} [placement]
 * @returns {Enemy}
 */
export function spawnEnemy(type = 'grunt', door = 0, demo = false, placement = null, pl = world.p) {
  const d = doors[door],
    offset = rnd(-25, 25),
    vertical = door % 2 === 0;
  const specs = ENEMY_SPECS;
  const [baseHp, speed, r, value] = specs[type] || specs.grunt,
    hpScale = demo ? 1 : coopHealthScale(),
    hp = baseHp * hpScale;
  /** @type {Enemy} */
  const e = {
    baseHp,
    hpScale,
    id: ++world.uid,
    type,
    x: d.sx + (vertical ? offset : 0),
    y: d.sy + (vertical ? 0 : offset),
    hp,
    maxHp: hp,
    speed: speed + rnd(-6, 6),
    r,
    value,
    walk: rnd(0, 10),
    hit: 0,
    shootT: rnd(1.2, 2.1),
    tell: 0,
    aim: 0,
    heading: 0,
    dead: false,
    spawn: 0.55,
    seed: rnd(0, TAU),
    mineT: -1,
    burnT: 0,
    burnTick: 0,
    burnDmg: 0,
    claimRolled: false,
    claimable: false,
    claimT: 0,
    credited: false,
    ramT: 0,
  };
  if (placement) {
    e.x = placement.x;
    e.y = placement.y;
    e.spawn = 0;
  }
  enemyHome(e.type)?.placeEnemy?.(e);
  e.heading = placement ? (placement.facing * Math.PI) / 180 : Math.atan2(AY(280) - e.y, AX(480) - e.x);
  e.aim = e.heading;
  enemyHome(e.type)?.initEnemy?.(e, door, pl);
  if (demo) {
    e.x = rnd(105, 855);
    e.y = rnd(100, 450);
    if (Math.hypot(e.x - pl.x, e.y - pl.y) < 90) e.y = 130;
  }
  world.enemies.push(e);
  if (!placement) {
    d.timer = 0.8;
    d.warn = 0.35;
  }
  if (!demo && world.state.mode === 'play' && VEHICLE_TYPES.includes(type) && !world.state.introduced[type]) {
    world.state.introduced[type] = true;
    const voice = type === 'tank' ? 'tankline' : type;
    hostLine(voice, true);
  }
  devEnemyTune(e);
  roomEditorTrace(e, placement ? null : door);
  return e;
}
/** @param {number} n */
export function startWave(n) {
  const cfg = roomDef(),
    plan = roomSpawnPlan();
  world.sponsorGifts = [];
  world.state.giftChosen = false;
  setPhase('combat');
  world.state.phaseT = 0;
  world.state.round = n;
  world.state.spawned = 0;
  startEncounter(world.circuit.current);
  world.state.supplyT = 2.5;
  world.state.waveDrop = false;
  world.state.lastCount = 4;
  world.state.chain = 0;
  world.state.chainT = 0;
  world.state.mult = 1;
  world.enemies = world.enemies.filter((e) => !e.dead && !e.claimable);
  makeFloor(cfg.theme);
  paintRoomFloor();
  const voice = ['dead', 'coldstore', 'coldfeed'].includes(world.circuit.current) ? 'deadAir' : 'wave';
  announce(
    cfg.name,
    cfg.challenge,
    voice,
    3,
    // Every secret room that fights (startWave) has a spawn line; every room with a secret has its clue.
    SECRETS[world.circuit.current]
      ? 'SECRET ROOM / ' + /** @type {string} */ (cfg.spawn).toUpperCase()
      : cfg.secret
        ? 'SECRET: ' + /** @type {string} */ (cfg.clue).toUpperCase()
        : 'NEON GRID / 75 SECONDS / Q FOR MAP',
  );
  if (cfg.gun) {
    spawnPickup(cfg.gun, clamp(world.p.x + 65, 140, 820), clamp(world.p.y - 45, 125, 430), 45);
  }
  audio.play('go');
  doors.forEach((d, i) => {
    d.warn = plan?.mode !== 'schedule' && (cfg.pattern || []).includes(i) ? 1.5 : 0;
  });
  if (plan?.initialEnemies?.length) {
    for (const placed of plan.initialEnemies) {
      spawnEnemy(placed.type, 0, false, placed);
      world.state.spawned++;
    }
    world.state.encounter.initialCount = plan.initialEnemies.length;
  }
  if (plan?.mode === 'layout')
    doors.forEach((d) => {
      d.warn = 0;
    });
}
export function clearWave(pl = world.p) {
  const rec = roomRecord();
  if (rec.cleared) return;
  setPhase('intermission');
  world.state.phaseT = 0;
  world.enemyBullets = [];
  world.bullets = [];
  world.flames = [];
  world.shotLines = [];
  world.hazards = [];
  const cfg = roomDef(),
    // A room without a tier is a secret room; its parent (a circuit room) has one.
    bonus = (cfg.tier || /** @type {number} */ (ROOMS[/** @type {string} */ (cfg.parent)].tier)) * 2500;
  addScore(bonus, pl);
  finishRoom(pl);
  world.state.giftChosen = false;
  announce(
    'ROOM CLEAR / ' + money(bonus),
    'Choose one floating gift. Then leave through an open door.',
    '',
    3,
    'PICK ONE / WALK TO AN EXIT',
  );
  hostLine(pickHost('gifts'), true);
  audio.play('clear');
  for (let i = 0; i < 4; i++)
    spawnPickup(
      i === 0 ? 'tv' : i % 2 ? 'cash' : 'gold',
      clamp(pl.x + rnd(-100, 100), AX(140), AX(820)),
      clamp(pl.y + rnd(-70, 70), AY(125), AY(425)),
      45,
    );
  offerSponsorGifts(pl);
}
/**
 * @param {string} to The room behind the door.
 * @param {number} side The door (0-3).
 */
export function transition(to, side, pl = world.p) {
  // No timed room advance or map teleport. A live portal must be crossed.
  const valid = portalList().find((q) => q.side === side && q.to === to);
  if (!valid || !doorReached(side, pl) || world.state.mode !== 'play') return false;
  world.circuit.travel = { to, entry: SECRETS[world.circuit.current] && to === roomDef().parent ? 3 : (side + 2) % 4 };
  audio.stopVoice();
  world.sponsorGifts = [];
  world.flames = [];
  world.shotLines = [];
  setPhase('transition');
  world.state.phaseT = 0;
  world.state.transitionTo = to;
  world.enemyBullets = [];
  world.bullets = [];
  world.enemies = [];
  world.hazards = [];
  clearInputs();
  audio.play('clear');
  return true;
}
export function startVault() {
  makeFloor('vault');
  paintRoomFloor();
  world.enemies = [];
  world.bullets = [];
  world.enemyBullets = [];
  world.pickups = [];
  world.particles = [];
  world.decals = [];
  world.hazards = [];
  world.boss = null;
  setPhase('bonus');
  world.state.phaseT = 0;
  world.state.bonusT = dv('room.vault.bonus');
  world.state.bonusValue = 0;
  world.state.lastCount = 4;
  world.state.tenSecondCalled = false;
  world.p.invuln = Math.max(world.p.invuln, 2);
  doors.forEach((d) => {
    d.open = 0;
    d.timer = 0;
  });
  // Keep 230 distinct positions, cash, gold, and five gifts; vary merchandise.
  /** @type {string[]} */
  const prizes = [];
  for (let group = 0; group < 5; group++) {
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 9; col++)
        prizes.push((col + row) % 7 === 0 ? 'tv' : (col + row) % 4 === 0 ? 'gold' : 'cash');
    prizes.push('gift');
  }
  // A fixed shuffle spreads the types without changing the combat random stream.
  let seed = 271828;
  for (let i = prizes.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [prizes[i], prizes[j]] = [prizes[j], prizes[i]];
  }
  // Put the five large gifts in separate parts of the room.
  const giftSpots = [25, 43, 103, 185, 205];
  for (let i = 0; i < prizes.length; i++)
    if (prizes[i] === 'gift' && !giftSpots.includes(i)) {
      const dest = giftSpots.find((k) => prizes[k] !== 'gift');
      if (dest !== undefined) [prizes[i], prizes[dest]] = [prizes[dest], prizes[i]];
    }
  for (let i = 0; i < prizes.length; i++) {
    const row = Math.floor(i / 23),
      col = i % 23;
    const type =
      prizes[i] === 'tv'
        ? pickPrize(() => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
          })
        : prizes[i];
    spawnPickup(type, 110 + (col + (row % 2) * 0.5) * (740 / 22.5), 112 + row * (338 / 9), 9999);
  }
  announce(
    'PRIZE RUSH / 230 PRIZES',
    'Eighteen seconds. The prizes cover the room. Use a door when time ends.',
    'bonus',
    2.8,
    'SECRET: ALL 230 PRIZES / FINISH WITH 3s LEFT',
  );
  audio.crowd();
}
export function startBossLocal() {
  makeFloor('boss');
  paintRoomFloor();
  world.enemies = [];
  world.bullets = [];
  world.enemyBullets = [];
  world.pickups = [];
  world.particles = [];
  world.decals = [];
  world.hazards = [];
  setPhase('bossIntro');
  world.state.phaseT = 0;
  world.state.supplyT = 9;
  placeAtEntry(world.circuit.entry);
  world.p.invuln = 5;
  world.p.shield = Math.max(world.p.shield, 5);
  world.p.deadT = 0;
  resetWeaponInventory('spread');
  world.p.nukes = currentPerk() === 'A' ? Math.min(world.p.nukes, wipeCapacity()) : 0;
  world.boss = {
    baseHp: TUNING['boss.hp'],
    hpScale: coopHealthScale(),
    x: 480,
    y: 71,
    hp: 850 * coopHealthScale(),
    maxHp: 850 * coopHealthScale(),
    r: 56,
    t: 0,
    combatT: 0,
    hit: 0,
    shotT: 1.8,
    ringT: 5,
    addsT: 9,
    chargeT: 8,
    charge: 0,
    tell: 0,
    chargeDir: { x: 0, y: 1 },
    phase: 1,
    phaseT: 0,
    transitionT: 0,
    volleyTell: 0,
    aimLocks: [],
    sweepAngle: 0,
    mortarT: 2.5,
    coreTell: 0,
    gapAngle: 0,
    recovery: 0,
    damageFxT: 0,
    dead: false,
    deathT: 0,
    deathBoom: 0,
  };
  doors[0].timer = 4;
  announce(
    'MEET THE HOUSE',
    'The grand prize has a very large security system.',
    'boss',
    3.6,
    'THREE PHASES / GRAND PRIZE $50,000',
  );
  audio.play('warning');
  spawnPickup(dv('room.house.gun'), 225, 326, 30);
  spawnPickup('laser', 735, 326, 30);
  spawnPickup('shield', 480, 446, 30);
}
export function wipeCapacity(pl = world.p) {
  return currentPerk(pl) === 'A' ? dv('ability.wipeCapacity') : 0;
}
export function detonateWipe(pl = world.p) {
  if (world.state.mode !== 'play' || pl.lives <= 0 || pl.deadT > 0 || world.state.phase === 'transition') return false;
  activeRoom()?.onWipe?.(pl);
  if (world.circuit && ['combat', 'boss', 'bossIntro'].includes(world.state.phase)) roomRecord().wipes++;
  recordBump('wipes', undefined, pl);
  pl.nukeCD = dv('ability.wipeCooldown');
  world.enemyBullets = [];
  world.hazards = [];
  world.explosions.push({ x: pl.x, y: pl.y, r: 1000, t: 0, max: 0.8, color: C.cyan, shock: true });
  for (const e of world.enemies) {
    e.spawn = 0;
    damageEnemy(
      e,
      activeRoom()?.wipeDamage?.(e) ?? (coop.running ? Math.max(30, e.hp + 1) : dv('ability.wipeDamage')),
      true,
      'nuke',
      undefined,
      pl,
    );
  }
  world.enemies = world.enemies.filter((e) => !e.dead);
  if (world.boss && !world.boss.dead && world.state.phase === 'boss') damageBoss(dv('ability.wipeBossDamage'), pl);
  pl.invuln = Math.max(pl.invuln, dv('ability.wipeProtection'));
  world.state.flash = 0.2;
  world.state.shake = 10;
  audio.play('nuke');
  audio.say('nuke', true);
  world.state.caption = 'Bingo! Screen cleared.';
  world.state.captionT = 3;
  floatText('SCREEN WIPE!', pl.x, pl.y - 35, C.cyan, 2);
  updateHUD(true);
  return true;
}
export function useNukeLocal(fromPickup = false, pl = world.p) {
  if (!fromPickup && (arcadeInputBlocked() || pl.rollT > 0)) return false;
  if (
    world.state.mode !== 'play' ||
    pl.lives <= 0 ||
    pl.deadT > 0 ||
    world.state.phase === 'transition' ||
    (!fromPickup && pl.nukeCD > 0)
  )
    return false;
  if (fromPickup === true) {
    if (wipeCapacity(pl) > 0 && pl.nukes < wipeCapacity(pl)) {
      pl.nukes++;
      audio.play('power');
      floatText('WIPE STORED', pl.x, pl.y - 35, C.cyan, 1.4);
      world.state.caption = 'Wipe stored. Press Space to use it.';
      world.state.captionT = 3;
      updateHUD(true);
      return true;
    }
    return detonateWipe(pl);
  }
  if (currentPerk(pl) !== 'A' || pl.nukes <= 0) return false;
  pl.nukes--;
  return detonateWipe(pl);
}
export function throwEquippedWeapon(pl = world.p) {
  if (currentPerk(pl) !== 'B' || !pl.storedWeapon || pl.vehicle || pl.deadT > 0 || world.state.mode !== 'play')
    return false;
  const thrown = pl.weapon,
    stored = pl.storedWeapon,
    storedT = pl.storedWeaponT,
    storedMax = pl.storedWeaponMax || weaponTime(undefined, pl),
    a = pl.aim ?? -Math.PI / 2,
    m = playerMuzzle(pl),
    speed = dv('ability.throwSpeed');
  world.bullets.push({
    owner: pl.pid ?? 0,
    x: m.x,
    y: m.y,
    px: m.x,
    py: m.y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    angle: a,
    type: 'tossed',
    weaponKind: thrown,
    t: dv('ability.throwLife'),
    r: 10,
    damage: dv('ability.throwDamage') * (1 + bonusValue('damage', pl)),
    dead: false,
    hitIds: new Set(),
  });
  pl.weapon = stored;
  pl.weaponT = storedT;
  pl.weaponMax = storedMax;
  pl.storedWeapon = null;
  pl.storedWeaponT = 0;
  pl.storedWeaponMax = 0;
  pl.fireT = 0.12;
  audio.play('power');
  floatText('THROW + SWAP', pl.x, pl.y - 33, WEAPONS[pl.weapon].color, 1.2);
  updateHUD(true);
  return true;
}
export function activateLongPull(pl = world.p) {
  if (currentPerk(pl) !== 'C' || world.state.mode !== 'play' || pl.pullCD > 0 || pl.deadT > 0) return false;
  pl.pullT = dv('ability.pullFlash');
  pl.pullCD = dv('ability.pullCooldown');
  pl.pullReadyT = 0;
  const pulled = [];
  for (const item of world.pickups) {
    if (item.collected || item.t <= 0 || dist(item, pl) > dv('ability.pullRange')) continue;
    pulled.push(item);
    spark(item.x, item.y, C.cyan, 4, 70);
    item.x = pl.x;
    item.y = pl.y;
    collect(item, pl);
  }
  world.pickups = world.pickups.filter((i) => !i.collected);
  audio.play('power');
  floatText(pulled.length ? 'PULL! ×' + pulled.length : 'PULL!', pl.x, pl.y - 32, C.cyan, 1.05);
  world.state.caption = pulled.length
    ? pulled.length + ' item' + (pulled.length === 1 ? '' : 's') + ' pulled in.'
    : 'Nothing in pull range.';
  world.state.captionT = 1.8;
  updateHUD(true);
  return true;
}
export function canUsePerkAction(pl = world.p) {
  if (!startingPerksEnabled() || world.state.mode !== 'play' || pl.lives <= 0 || pl.deadT > 0) return false;
  if (arcadeInputBlocked()) return false;
  if (currentPerk(pl) === 'H')
    return (
      !pl.vehicle &&
      !pl.xLeap &&
      !(pl.rollCD > 0 || pl.rollT > 0) &&
      [
        'combat',
        'boss',
        'bossIntro',
        'bonus',
        'bonusEnd',
        'secretBonus',
        'exit',
        'intermission',
        'secretExit',
        'victoryExit',
      ].includes(world.state.phase)
    );
  if (currentPerk(pl) === 'A') return world.state.phase !== 'transition' && pl.nukes > 0 && pl.nukeCD <= 0;
  if (currentPerk(pl) === 'B') return activeRoom()?.storedGunReady?.(pl) ?? (!pl.vehicle && !!pl.storedWeapon);
  return currentPerk(pl) === 'C' && pl.pullCD <= 0 && world.state.phase !== 'transition';
}
export function usePerkAction(pl = world.p) {
  if (coop.running && pl.lives <= 0) return coopClaimLife(undefined, pl);
  if (!canUsePerkAction(pl)) return false;
  if (coop.running && coop.role === 'client') return coopAction('perk');
  if (currentPerk(pl) === 'H') return activateTacticalRoll(pl);
  if (currentPerk(pl) === 'B' && activeRoom()?.throwSwap)
    return /** @type {Required<RoomPlugin>} */ (activeRoom()).throwSwap(pl);
  if (currentPerk(pl) === 'A') return useNuke(false, pl);
  if (currentPerk(pl) === 'B') return throwEquippedWeapon(pl);
  if (currentPerk(pl) === 'C') return activateLongPull(pl);
  return false;
}
export function activateTacticalRoll(pl = world.p) {
  if (!canUsePerkAction(pl) || currentPerk(pl) !== 'H') return false;
  const v = coop.running && pl.pid !== coop.myId ? coopInputFor(pl) : inputVector(false, pl);
  pl.rollAim = Math.hypot(v.mx, v.my) > 0.1 ? Math.atan2(v.my, v.mx) : pl.aim;
  pl.rollT = TACTICAL_ROLL_SECONDS;
  pl.rollCD = TACTICAL_ROLL_COOLDOWN;
  pl.xVX = pl.xVY = 0;
  audio.play('click');
  updateHUD(true);
  return true;
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {Player} q
 */
export function drawTacticalRoll(g, q) {
  if (!(q.rollT > 0) || q.deadT > 0) return false;
  const color = activeRoom()?.rollColor?.() ?? (coop.running ? COOP_COLORS[/** @type {number} */ (q.pid)] : '#ffcf32');
  g.save();
  g.translate(q.x, q.y);
  g.rotate(q.rollAim || 0);
  for (let i = 3; i > 0; i--) {
    g.globalAlpha = 0.12 * (4 - i);
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(-i * 10, 0, 13, 10, 0, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  g.rotate((1 - q.rollT / TACTICAL_ROLL_SECONDS) * TAU * 1.5);
  g.strokeStyle = '#11172b';
  g.lineWidth = 3;
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(0, 0, 14, 11, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffe2a8';
  g.beginPath();
  g.arc(5, -5, 6, 0, TAU);
  g.fill();
  g.stroke();
  g.strokeStyle = '#fff8cf';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 19, 0.2, 4.8);
  g.stroke();
  g.restore();
  return true;
}
