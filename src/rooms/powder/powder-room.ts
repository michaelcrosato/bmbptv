// POWDER KEG: an industrial arena of brickwork, TNT barrels and three powder magazines. Plant bombs (T), shoot fuses,
// and chain cross-shaped blasts to break bricks and open the magazines; that summons the Foreman, whom only bomb
// blasts hurt properly. A clear in 180 s with an 8-bomb chain and no hits opens THE FUSE BOX. Runs on the room kit.
// This file is the room's contract: its data and hooks.
import {lineRef} from '../../core/core-api.ts';
import type {RoomSim} from '../../sim/sim-api.ts';
import {
  KIT_ARMS, KIT_FLAGS, kitDevActions, kitGuide, kitHooks, kitPractice, type KitDef, type KitEnemy, type KitPlayer,
} from '../kit/kit-api.ts';
import {
  FUSEBOX_ENTRY, POWDER_CARD, POWDER_COLORS, POWDER_ENTRY, POWDER_NAMES, POWDER_SPECS, POWDER_TEXT,
} from './powder.data.ts';
import {
  powderAction, powderArmor, powderAttack, powderAwaken, powderFields, powderFinish, powderGiftSpot, powderHitProp,
  powderMarkers, powderProps, powderSplash, powderSteer, powderStep, powderWalls, powderWaveSpot,
} from './keg/powder-keg.ts';
import {newPowderState, type PowderState} from './keg/powder-state.ts';
import {POWDER_KIT_KEYS, POWDER_TUNING} from './keg/powder-tuning.ts';

export const POWDER_DEF: KitDef<PowderState, KitPlayer, KitEnemy> = {
  id: 'powder', color: POWDER_COLORS.accent,
  boss: 'xForeman', bossName: POWDER_NAMES.xForeman, bossSpot: {x: 480, y: 232}, bossPath: [0.6, 0.8, 0.3],
  waves: ['xFuse', 'xMole'], ghosts: [], strafers: ['xMole'], volley: {}, reload: {xFuse: 3.3},
  gun: 'rapid', gunSpot: {x: 480, y: 440}, keys: POWDER_KIT_KEYS,
  stats: {chain: 0, caches: 0},
  secret: {
    met: sum => (sum.chain ?? 0) >= 8 && sum.caches === 3,
    progress: sum => lineRef('room.powder.secret_progress', {n: sum.chain ?? 0}),
  },
  text: {controls: POWDER_TEXT.controls, action: POWDER_TEXT.action, prompt: POWDER_TEXT.prompt},

  newState: newPowderState,
  newPlayer: (_s, _p, base) => base,
  rescue: (_s, p) => ({x: 120 + p.pid * 48, y: 424}),
  objectiveMet: (_s, st) => (st.stats.caches ?? 0) >= 3,
  objective: (_s, st) => lineRef('room.powder.objective',
    {n: st.stats.caches ?? 0, max: 3, chain: st.stats.chain ?? 0}),
  step: powderStep,
  onAwaken: powderAwaken,
  onFinish: powderFinish,
  hint: () => lineRef('room.powder.hint'),

  walls: powderWalls,
  props: powderProps,
  hitProp: powderHitProp,
  onSplash: powderSplash,

  action: powderAction,
  fields: powderFields,
  markers: powderMarkers,

  steer: powderSteer,
  attack: powderAttack,
  armor: powderArmor,
  waveSpot: powderWaveSpot,
  giftSpot: powderGiftSpot,
};

export const POWDER_ROOM: RoomSim<PowderState, KitPlayer, KitEnemy> = {
  id: 'powder',
  entry: POWDER_ENTRY,
  secretRoom: FUSEBOX_ENTRY,
  flags: KIT_FLAGS,
  arms: KIT_ARMS,
  enemyTypes: POWDER_SPECS,
  enemyNames: POWDER_NAMES,
  tuning: POWDER_TUNING,
  guide: kitGuide('powder'),
  ruleCard: POWDER_CARD,
  practice: kitPractice('rapid'),
  devActions: kitDevActions(POWDER_DEF),
  keys: [],
  ...kitHooks(POWDER_DEF),
};
