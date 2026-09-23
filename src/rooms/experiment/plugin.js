import { dist } from '../../core/math.js';
import { X_NAMES, X_SPECS } from './data.js';
import {
  isXEnemy,
  xAwaken,
  xBoss,
  xBossHint,
  xDamageEnemy,
  xEnemyUpdate,
  xInitEnemy,
  xPlayerDeath,
  xRescuePlayer,
} from './enemies.js';
import { xSetup } from './input.js';
import { xSnapshotValid } from './net.js';
import {
  INK_WEAPONS,
  inkFire,
  inkHUD,
  inkHitDamage,
  inkLeave,
  inkPlayerTick,
  inkWeaponName,
  isPaint,
  xPaintShare,
} from './paint.js';
import { xBullets, xMotion, xMove, xWeaponFire } from './player.js';
import { xActionLabel, xDrawWorld, xLocal } from './render.js';
import {
  X_BOSSES,
  X_ENEMY_THEME,
  X_IDS,
  xAction,
  xControls,
  xData,
  xFinish,
  xInit,
  xObjective,
  xRayImpact,
  xRaySurface,
  xSplash,
  xStep,
  xVisible,
} from './room.js';
import { devStart, devStatus } from '../../dev/tools.js';
import { currentPerk } from '../../sim/perks.js';
import { ROOMS } from '../../sim/rooms.js';
import { world } from '../../sim/state.js';
import { specialistLevel } from '../../sim/weapons.js';
// EXPERIMENT ROOMS (Powder Keg, Haunted, Paint, Drift, Train): what the shared game asks of them (hooks:
// src/rooms/AGENTS.md). Each hook dispatches on the room inside (world.state.experiment.id).
/** @type {RoomPlugin} */
export const experimentRoom = {
  id: 'experiment',
  action: () => xAction(),
  actionButton: () => ({ label: xActionLabel(), aria: xControls() }),
  objective: () => xObjective(),
  boss() {
    const q = xBoss();
    return q ? { q, name: X_NAMES[q.type] } : null;
  },
  playerDeath: (pl) => xPlayerDeath(pl),
  keepOnRespawn: (e) => X_BOSSES.includes(e.type),
  respawnPlayer: (q) => xRescuePlayer(q),
  // The Paint room's ink guns replace normal firing entirely.
  fireAll(a, demo, pl) {
    if (!isPaint()) return false;
    inkFire(a, demo, undefined, pl);
    return true;
  },
  weaponFired: (type, a, pl) => xWeaponFire(type, a, pl),
  rayImpact: (origin, end, damage, pl) => xRayImpact(origin, end, damage, undefined, pl),
  visible: (from, to) => xVisible(from, to),
  playerMotion: (v, speed, dt, pl) => xMotion(v, speed, dt, pl),
  movePlayer(pl, dx, dy, dt, worldEffects) {
    xMove(pl, dx, dy, dt, worldEffects, pl);
    return true;
  },
  splash(x, y, r, dmg, owner) {
    xSplash(x, y, r, dmg, owner);
    return true;
  },
  updateBullets(dt) {
    xBullets(dt);
    return true;
  },
  // Dev panel: the Paint room's ink guns.
  devWeaponStats(s, id, power, rate) {
    if (!isPaint()) return false;
    Object.assign(s, {
      name: INK_WEAPONS[id].name,
      family: 'Paint',
      interval: INK_WEAPONS[id].kind === 'charger' ? null : INK_WEAPONS[id].rate / rate,
      baseDamage: INK_WEAPONS[id].damage,
      damage: inkHitDamage(id, s.level, world.p.inkCharge || 0) * power,
      damageMultiplier: power,
      damageBasis:
        id === 'laser'
          ? 'Current charge; 2–10 HP before boosts'
          : id === 'rocket' || id === 'minigun'
            ? 'Per swing hit'
            : 'Per ink projectile',
      charge: world.p.inkCharge || 0,
      guard: world.p.inkGuardT || 0,
      cadence: INK_WEAPONS[id].kind === 'charger' ? 'Release shot / charge 0.72 s' : 'Fire interval',
    });
    return true;
  },
  // devAction(name, ...): extra work for a dev panel action; true = the room did the whole action.
  devAction(action, enemy) {
    if (action === 'endArrivals') xData().spawnStopped = true;
    if (action === 'finishRoom') {
      xFinish();
      return true;
    }
    if (action === 'spawn' && X_BOSSES.includes(/** @type {string} */ (enemy))) {
      xData().ready = 0;
      xAwaken();
      devStatus('Finale selected. Restart the room first if it is already clear.');
      return true;
    }
    return false;
  },
  devKeepOnClear: (e) => X_BOSSES.includes(e.type),
  devNoBoarding: 'These theme rooms use their own movement and room actions.',
  leave(id) {
    if (isPaint() && id !== 'paint') inkLeave();
  },
  roomClockRuns: () => xData().ready <= 0,
  step: (dt) => xStep(dt),
  drawWorld: () => xDrawWorld(),
  hud() {
    if (isPaint()) inkHUD();
  },
  ownsWeaponHUD: () => isPaint(),
  rayWall: (x, y, dx, dy, d) => xRaySurface(x, y, dx, dy, d, 2).t,
  rescuePlayer: (pl) => xRescuePlayer(pl),
  playerTick(dt, v, pl) {
    if (isPaint()) inkPlayerTick(dt, v, pl);
  },
  // The Paint room calls its guns by their ink names.
  weaponName: (type) => (isPaint() ? inkWeaponName(type) : undefined),
  defaultGunPopup: () => (isPaint() ? 'SPLATTERSHOT' : undefined),
  weaponLabelText(pl) {
    if (!isPaint()) return undefined;
    if (currentPerk(pl) === 'E' && pl.weaponSlots?.length)
      return pl.weaponSlots.map((slot) => inkWeaponName(slot.type) + ' ' + Math.ceil(slot.t) + 's').join(' + ');
    return (
      inkWeaponName(pl.weapon) +
      (currentPerk(pl) === 'F' ? ' LV ' + specialistLevel(pl) : '') +
      (currentPerk(pl) === 'D' ? ' ∞' : pl.weapon === 'blaster' ? '' : ' ' + Math.ceil(pl.weaponT) + 's') +
      (currentPerk(pl) === 'B' && pl.storedWeapon ? ' / ' + inkWeaponName(pl.storedWeapon) + ' STORED' : '')
    );
  },
  rollColor: () => (isPaint() ? '#29dac9' : undefined),
  dismissRules() {
    if (!xData()) return;
    xData().ready = 0;
    if (xData().stage === 'intro') xData().stage = 'objective';
  },
  contextPrompt(key) {
    const x = xData();
    if (x.stage === 'boss') return xBossHint();
    if (x.id === 'haunted') {
      if (world.p.xTether >= 0) return key + ': RELEASE · GUIDE THE SPIRIT ONTO A TRAP';
      if (world.enemies.some((e) => !e.dead && e.xWeak > 0 && e.xHeld < 0 && dist(e, world.p) < 200))
        return key + ': TETHER THE GLOWING SPIRIT';
      return 'SHOOT TO WEAKEN → TETHER → DRAG TO A TRAP';
    }
    if (x.id === 'train') return key + ': JUMP CARRIAGES · AIM AT THE NEXT ROOF';
    if (x.id === 'paint') {
      const pad = x.pads.find((pad) => !pad.done && dist(world.p, pad) < 56);
      return pad
        ? 'PAINT THIS PRESS · STAY ' + Math.max(0, 4 - pad.progress).toFixed(1) + 's'
        : key + ': SQUID ROLL · INK AND HOLD ALL 3 PRESSES';
    }
    if (x.id === 'drift') return key + ': BRAKE + PULL · ' + (world.p.xCargo || 0) + '/3 SALVAGE';
    if (x.id === 'powder') return key + ': BOMB · SHOOT THE FUSE · ESCAPE THE CROSS BLAST';
  },
  ownCombat: true,
  // Experiment enemies, wherever they are.
  ownsEnemy: (type) => isXEnemy({ type }),
  placeEnemy: (e) => xInitEnemy(e),
  takeEnemyDamage(e, dmg, noDrop, kind, owner, pl) {
    xDamageEnemy(e, dmg, noDrop, kind, owner, pl);
    return true;
  },
  updateOwnEnemy(e, dt, demo, pl) {
    xEnemyUpdate(e, dt, pl);
    return true;
  },
  bossHint: (q) => xBossHint(q),
  // Each experiment enemy belongs to one experiment room.
  devSpawnBlocked(type) {
    if (X_ENEMY_THEME[type] === world.circuit.current) return false;
    devStatus(X_NAMES[type] + ' requires ' + ROOMS[X_ENEMY_THEME[type]].name + '.');
    return true;
  },
  reenter: () => xInit(true),
  start: () => xInit(),
  guestAction(action) {
    if (typeof action !== 'string' || !action.startsWith('experiment-')) return false;
    xAction(action.slice(11));
    return true;
  },
  ownsRoom: (id) => X_IDS.includes(id),
  setup: () => xSetup(),
  overlays: () => X_IDS.map((id) => id + 'Guide'),
  practice: (id) => devStart(id),
  // Each room is drawn every frame; there is no floor to prepare.
  paintFloor() {},
  floorChange(which) {
    for (const id of X_IDS) document.body.classList.toggle(id + '-room', which === id);
  },
  circuitEnter(id) {
    if (!X_IDS.includes(id)) world.state.experiment = null;
  },
  padAction(pressed) {
    if (pressed && !xLocal.pad) xAction();
    xLocal.pad = pressed;
  },
  padSync(held) {
    xLocal.pad = held;
  },
  snapshotValid: (msg) => xSnapshotValid(msg),
  spawnRoom: (type) => (X_SPECS[type] ? X_ENEMY_THEME[type] : undefined),
  secretLive(id) {
    const x = xData();
    if (x?.id !== id) return null;
    return id === 'paint' ? { paintBest: xPaintShare() } : x.stats;
  },
};
