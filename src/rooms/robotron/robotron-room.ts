// ROBOTRON / LAST HUMAN: five full-screen robot waves in one arena. Touch wandering humans to rescue them (escalating
// cash, a room-wide EMP charge and a short overdrive); Hulks crush them and Brains convert them into Progs. Clearing
// every killable robot opens a safe rescue window before the next wave. A perfect, EMP-free rescue of every human
// opens THE HUMAN SANCTUARY. This file is the room's contract: its data and hooks.
import {clamp} from '../../core/core-api.ts';
import {
  randRange, setPhase, tune, type Player, type RoomSim, type Side, type Sim,
} from '../../sim/sim-api.ts';
import {
  robDamageFilter, robEMP, robEnemyDeath, robFire, robPlayerDeath, robPlayerTick, robSafeSpotFor, robShootable,
} from './robots/robotron-combat.ts';
import {robEnemyUpdate} from './robots/robotron-ai.ts';
import {ROB_DEV_ACTIONS} from './play/robotron-dev.ts';
import {robHud, robSecretMet, robSecretProgress, robWeaponLabel} from './play/robotron-hud.ts';
import {
  robBulletContact, robConeTargets, robRayTargets, robShotStep, robSplash,
} from './robots/robotron-shots.ts';
import {
  newRobotronEnemy, newRobotronPlayer, newRobotronState, robState, type RobotronEnemy, type RobotronPlayer,
  type RobotronState,
} from './play/robotron-state.ts';
import {
  ROB_ENTRY, ROB_GUIDE, ROB_NAMES, ROB_PRACTICE, ROB_RULE_CARD, ROB_SANCTUARY, ROB_SPECS,
} from './robotron.data.ts';
import {ROB_KEYS, ROB_TUNING_DECLS} from './robotron-tuning.ts';
import {robReturnState, robStartWave, robStep, ROB_WAVE_COUNT} from './play/robotron-waves.ts';

// The practice loadout id may name a start wave ('wave3'); otherwise the Dev Mode start wave applies.
function startWave(s: Sim): number {
  const m = /^wave([1-5])$/.exec(s.w.config.loadout);
  return clamp(Number(m ? m[1] : tune(s, ROB_KEYS.startWave)) || 1, 1, ROB_WAVE_COUNT);
}

function enter(s: Sim, _entry: Side, returning: boolean): void {
  const r = robState(s);
  if (!r) return;
  if (returning) { robReturnState(s, r); return; } // the circuit reopens the exits and welcomes the team back
  setPhase(s, 'combat');
  const players = s.w.players.filter(q => q.connected);
  players.forEach((q, i) => { q.x = 480 + (i - (players.length - 1) / 2) * 27; q.y = 290; });
  const first = startWave(s);
  r.clean = first === 1;
  r.bannerDue = true;
  robStartWave(s, r, first);
}

export const ROBOTRON_ROOM: RoomSim<RobotronState, RobotronPlayer, RobotronEnemy> = {
  id: 'robotron',
  entry: ROB_ENTRY,
  secretRoom: ROB_SANCTUARY,
  flags: {perksOff: true, ownsCombat: true, fullScreen: true, solo: true},
  // The pulse rifle is the room's own gun; special guns and vehicles work as everywhere.
  arms: {guns: ['minigun', 'flame', 'spread', 'rocket', 'laser', 'rapid'], vehicles: ['jeep', 'tank', 'helicopter']},
  enemyTypes: ROB_SPECS,
  enemyNames: ROB_NAMES,
  tuning: ROB_TUNING_DECLS,
  guide: ROB_GUIDE,
  ruleCard: ROB_RULE_CARD,
  practice: ROB_PRACTICE,
  devActions: ROB_DEV_ACTIONS,
  keys: [],

  initRoom: (s, returning) => newRobotronState(returning ? 0 :
    Math.min(tune(s, ROB_KEYS.empCap), tune(s, ROB_KEYS.startEMP))),
  initPlayer: () => newRobotronPlayer(),
  initEnemy: (s, e) => {
    e.shootT = randRange(s, 'robotron-ai', 0.8, 1.8);
    return newRobotronEnemy(tune(s, ROB_KEYS.factoryGap));
  },
  enter,
  step: s => { const r = robState(s); if (r) robStep(s, r); },

  playerTick: (s, p) => robPlayerTick(s, p),
  fire: robFire,
  action: (s, p) => { robEMP(s, p); },
  playerDeath: robPlayerDeath,
  safeSpot: robSafeSpotFor,
  weaponLabel: robWeaponLabel,

  enemyUpdate: robEnemyUpdate,
  damageEnemy: robDamageFilter,
  enemyDeath: (s, e, noDrop) => robEnemyDeath(s, e, noDrop),
  canTarget: (s, _p: Player, e) => e.type !== 'rHulk' && robShootable(s, e),
  shootable: robShootable,

  bulletContact: robBulletContact,
  shotStep: robShotStep,
  rayTargets: (s, _owner, x, y, angle, reach) => robRayTargets(s, x, y, angle, reach),
  coneTargets: (s, _owner, x, y, angle, half, reach) => robConeTargets(s, x, y, angle, half, reach),
  splash: (s, x, y, radius) => robSplash(s, x, y, radius),

  hud: robHud,
  secretMet: robSecretMet,
  secretProgress: robSecretProgress,
};
