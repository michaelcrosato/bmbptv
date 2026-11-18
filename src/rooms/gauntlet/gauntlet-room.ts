// The Gauntlet (The Hollow Keep): a dungeon with walls and gates. Pick one of four heroes, destroy four monster
// generators, carry two keys to the gold gate and defeat the three-phase Hollow King. Heroes have vitality on top of
// HP; potions (T) purge nearby threats; food heals but shots can destroy it. The secret is the Relic Vault.
// This file is the room's contract: it plugs the keep's parts (keep/, foes/, play/) into the room hooks.
import {lineRef} from '../../core/core-api.ts';
import type {RoomGuide, RoomSim} from '../../sim/sim-api.ts';
import {
  GNT_ENTRY, GNT_GUIDE_PARTS, GNT_NAMES, GNT_PRACTICE, GNT_RELIC_VAULT, GNT_RULE_CARD, GNT_SPECS,
} from './gauntlet.data.ts';
import {newGntEnemy, newGntRoom, type GntEnemy, type GntPlayer, type GntRoom} from './gauntlet-state.ts';
import {GNT_TUNING} from './gauntlet-tuning.ts';
import {gntDamage, gntEnemyDeath, gntEnemyUpdate, gntKeepOnContinue} from './foes/gauntlet-foes-api.ts';
import * as play from './play/gauntlet-play-api.ts';

// The guide screen, in the room's lines (room.gauntlet.guide.*).
const GUIDE = (part: string) => lineRef(`room.gauntlet.guide.${part}`);
const GNT_GUIDE: RoomGuide = {
  title: lineRef('room.gauntlet.name'), subtitle: GUIDE('kind'), intro: GUIDE('intro'),
  sections: GNT_GUIDE_PARTS.sections.map(([heading, lines]) => ({heading: GUIDE(heading), lines: lines.map(GUIDE)})),
  controls: GNT_GUIDE_PARTS.controls.map(c => [GUIDE(c), GUIDE(`${c}_text`)]),
  practiceLabel: lineRef('rooms.guide.start'),
};

export const GAUNTLET_ROOM: RoomSim<GntRoom, GntPlayer, GntEnemy> = {
  id: 'gauntlet',
  entry: GNT_ENTRY,
  secretRoom: GNT_RELIC_VAULT,
  flags: {perksOff: true, ownsCombat: true, fullScreen: false, solo: true},
  // The hero's weapon is the room's own gun; special guns and vehicles work as everywhere.
  arms: {guns: ['minigun', 'flame', 'spread', 'rocket', 'laser', 'rapid'], vehicles: ['jeep', 'tank', 'helicopter']},
  enemyTypes: GNT_SPECS,
  enemyNames: GNT_NAMES,
  tuning: GNT_TUNING,
  guide: GNT_GUIDE,
  ruleCard: GNT_RULE_CARD,
  practice: GNT_PRACTICE,
  devActions: play.GNT_DEV_ACTIONS,
  keys: [],

  initRoom: (_s, returning) => newGntRoom(returning),
  initPlayer: play.gntNewPlayer,
  initEnemy: (_s, e) => {
    if (e.type === 'gGenerator') Object.assign(e, {speed: 0, shootT: 2}); // shrines never walk (no speed jitter)
    if (e.type === 'gWarden') e.shootT = 1.7;                               // the King's first attack
    return newGntEnemy(e.type);
  },

  enter: (s, _entry, returning) => play.gntEnter(s, returning),
  step: play.gntStep,
  holdStep: play.gntHoldStep,
  choice: play.gntChoiceView,
  choose: play.gntChoose,
  // The room clock stops once the King falls (his clear sequence takes a moment before the room counts as clear).
  clockRunning: s => (s.w.room as GntRoom | null)?.stage !== 'clear',
  entryPoint: play.gntEntryPoint,
  giftSpot: (s, x, y) => play.gntFreeSpot(s, x, y, 22),

  playerTick: play.gntPlayerTick,
  playerSpeed: play.gntSpeed,
  movePlayer: play.gntMovePlayer,
  fire: play.gntFire,
  action: play.gntPotion,
  hitPlayer: play.gntAbsorb,
  playerDeath: play.gntPlayerDown,
  safeSpot: (s, p, spot) => play.gntFreeSpot(s, spot.x, spot.y, p.r),
  weaponLabel: play.gntWeaponLabel,

  enemyUpdate: gntEnemyUpdate,
  moveEnemy: play.gntMoveEnemy,
  damageEnemy: (s, e, dmg, kind) => gntDamage(s, e, dmg, kind),
  enemyDeath: gntEnemyDeath,
  canTarget: play.gntCanTarget,

  bulletStep: play.gntBulletStep,
  bulletContact: play.gntBulletContact,
  shotContact: play.gntShotContact,
  rayWall: play.gntRayWall,
  rayTargets: (s, _owner, x, y, angle, reach) => play.gntRayFood(s, x, y, angle, reach),
  coneTargets: (s, _owner, x, y, angle, half, reach) => play.gntConeFood(s, x, y, angle, half, reach),
  splash: play.gntSplash,
  collect: play.gntCollect,
  canCollect: play.gntCanCollect,

  hud: play.gntHud,
  secretMet: play.gntSecretMet,
  secretProgress: play.gntSecretProgress,
  continueRun: play.gntContinue,
  keepOnContinue: (_s, e) => gntKeepOnContinue(e),
};
