// TILT / The Million-Dollar Machine: the room contract. A pinball table turned combat room: steel balls break nine
// targets and enemies through three assaults; multiball wakes the Tilt Engine, whose core only a ball can hurt.
// The flow is in tilt-flow.ts, the HUD and secret in tilt-hud.ts, Dev Mode in tilt-dev.ts, the table in table/.
import type {RoomSim} from '../../sim/sim-api.ts';
import {
  TILT_ENTRY, TILT_GUIDE, TILT_NAMES, TILT_PRACTICE, TILT_RULE_CARD, TILT_SECRET_ROOM, TILT_SPECS,
} from './tilt.data.ts';
import {TILT_DEV_ACTIONS} from './tilt-dev.ts';
import {tiltEnter, tiltStep} from './tilt-flow.ts';
import {tiltGiftSpot, tiltHud, tiltSecretMet, tiltSecretProgress} from './tilt-hud.ts';
import {pushFromBumpers} from './table/tilt-ball.ts';
import {moveTilt, smallDeath, updateSmall} from './table/tilt-enemies.ts';
import {damageEngine, updateEngine} from './table/tilt-engine-boss.ts';
import {
  tiltBulletContact, tiltCone, tiltRayTargets, tiltRayWall, tiltShotContact, tiltSplash,
} from './table/tilt-shots.ts';
import {magnet} from './table/tilt-table.ts';
import {
  newTiltEnemy, newTiltState, TILT_ENGINE, tiltOf, type TiltEnemy, type TiltPlayer, type TiltState,
} from './tilt-state.ts';
import {TILT_TUNING_DECLS} from './tilt-tuning.ts';

const isTableEnemy = (type: string): boolean => Object.hasOwn(TILT_SPECS, type);

export const TILT_ROOM: RoomSim<TiltState, TiltPlayer, TiltEnemy> = {
  id: 'tilt', entry: TILT_ENTRY, secretRoom: TILT_SECRET_ROOM,
  flags: {perksOff: true, ownsCombat: true, fullScreen: true, solo: true},
  // Every shared gun plays the table; a pinball machine has no room for vehicles.
  arms: {guns: ['shotgun', 'smg', 'rifle', 'minigun', 'flame', 'spread', 'rocket', 'laser', 'rapid'], vehicles: []},
  enemyTypes: TILT_SPECS, enemyNames: TILT_NAMES, tuning: TILT_TUNING_DECLS, guide: TILT_GUIDE,
  ruleCard: TILT_RULE_CARD, practice: TILT_PRACTICE, devActions: TILT_DEV_ACTIONS, keys: [],
  initRoom: newTiltState,
  initPlayer: () => ({magnetCD: 0}),
  initEnemy: (_s, e) => { if (isTableEnemy(e.type)) e.shootT = 2.2; return newTiltEnemy(); },
  enter: (s, _entry, returning) => tiltEnter(s, returning),
  step: tiltStep,
  giftSpot: (_s, x, y) => tiltGiftSpot(x, y),
  afterMove: (s, p) => pushFromBumpers(s, p),
  action: magnet,
  enemyUpdate: (s, e) => {
    const t = tiltOf(s);
    if (!t || !isTableEnemy(e.type)) return false;
    if (e.type === TILT_ENGINE) updateEngine(s, t, e); else updateSmall(s, t, e);
    return true;
  },
  moveEnemy: (s, e, dx, dy) => { moveTilt(s, e, dx, dy); return true; },
  damageEnemy: (s, e, dmg, kind, owner) => {
    const t = tiltOf(s);
    return t && e.type === TILT_ENGINE ? damageEngine(s, t, e, dmg, kind, owner) : dmg;
  },
  enemyDeath: (s, e, noDrop) => {
    const t = tiltOf(s);
    if (!t || !isTableEnemy(e.type)) return false;
    smallDeath(s, t, e, noDrop);
    return true;
  },
  canTarget: (_s, _p, e) => e.type !== TILT_ENGINE, // gunfire can't hurt its armour: auto-aim picks something else
  bulletContact: (s, b) => { const t = tiltOf(s); return !!t && tiltBulletContact(s, t, b); },
  shotContact: (_s, shot) => tiltShotContact(shot),
  rayWall: (s, x, y, angle, reach) => { const t = tiltOf(s); return t ? tiltRayWall(t, x, y, angle, reach) : reach; },
  rayTargets: (s, owner, x, y, angle, reach) => {
    const t = tiltOf(s);
    if (t) tiltRayTargets(s, t, owner, x, y, angle, reach);
  },
  coneTargets: (s, owner, x, y, angle, half, reach) => {
    const t = tiltOf(s);
    if (t) tiltCone(t, owner, x, y, angle, half, reach);
  },
  splash: (s, x, y, r, _dmg, owner) => { const t = tiltOf(s); if (t) tiltSplash(t, x, y, r, owner); return false; },
  hud: tiltHud,
  secretMet: tiltSecretMet,
  secretProgress: tiltSecretProgress,
  keepOnContinue: (_s, e) => e.type === TILT_ENGINE,
};
