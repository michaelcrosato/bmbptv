import { X_NAMES } from './data.js';
import {
  INK_WEAPONS,
  X_BOSSES,
  inkFire,
  inkHUD,
  inkHitDamage,
  inkLeave,
  inkPlayerTick,
  inkWeaponName,
  isPaint,
  xBoss,
  xData,
} from './x-rooms-1.js';
import {
  xAction,
  xAwaken,
  xBullets,
  xControls,
  xFinish,
  xMotion,
  xMove,
  xPlayerDeath,
  xRayImpact,
  xRaySurface,
  xRescuePlayer,
  xSplash,
  xVisible,
  xWeaponFire,
} from './x-rooms-2.js';
import { xActionLabel, xDrawWorld, xObjective, xStep } from './x-rooms-3.js';
import { world } from '../../game/018-state.js';
import { currentPerk, specialistLevel } from '../../game/040-weapons-perks.js';
import { devStatus } from '../../game/420-dev-tools-2.js';
// EXPERIMENT ROOMS (Powder Keg, Haunted, Paint, Drift, Train): what the shared game asks of them (hooks:
// src/rooms/AGENTS.md). Each hook dispatches on the room inside (world.state.experiment.id).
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
    if (action === 'spawn' && X_BOSSES.includes(enemy)) {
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
};
