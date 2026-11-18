// HIGH NOON: the million-dollar mail run. Fight on the roofs of three train cars while three mail carriages sway
// alongside; aim at a roof and VAULT (T) across, grab the three mail bags (and six gold bonds), and don't walk off
// the edge. The mail summons the Golden Engine, armoured until its boiler opens after each volley. A clear in 150 s
// with every bag and bond, six mail-car landings and no hits opens THE PRIVATE MAIL CAR. Runs on the room kit.
// This file is the room's contract: its data and hooks.
import {lineRef} from '../../core/core-api.ts';
import type {RoomSim} from '../../sim/sim-api.ts';
import {KIT_ARMS, KIT_FLAGS, kitDevActions, kitGuide, kitHooks, kitPractice, type KitDef} from '../kit/kit-api.ts';
import {
  MAILCAR_ENTRY, TRAIN_CARD, TRAIN_COLORS, TRAIN_ENTRY, TRAIN_NAMES, TRAIN_SPECS, TRAIN_TEXT,
} from './train.data.ts';
import {
  trainAction, trainAfterMove, trainAfterSpawn, trainArmor, trainAttack, trainAwaken, trainDodges, trainGiftSpot,
  trainHint, trainMarkers, trainMove, trainMoveEnemy, trainReset, trainSpawnPickup, trainStep, trainWalls,
  trainWaveSpot,
} from './rails/train-rules.ts';
import {
  newTrainState, saveLoot, trainState, type TrainEnemy, type TrainPlayer, type TrainState,
} from './rails/train-state.ts';
import {TRAIN_KIT_KEYS, TRAIN_TUNING} from './rails/train-tuning.ts';

export const TRAIN_DEF: KitDef<TrainState, TrainPlayer, TrainEnemy> = {
  id: 'train', color: TRAIN_COLORS.accent,
  boss: 'xEngine', bossName: TRAIN_NAMES.xEngine, bossSpot: {x: 480, y: 144}, bossPath: [0, 0, 0],
  waves: ['xBandit', 'xGatling'], ghosts: [], strafers: ['xGatling'], volley: {xGatling: 3}, reload: {},
  gun: 'spread', gunSpot: {x: 480, y: 370}, keys: TRAIN_KIT_KEYS,
  stats: {bags: 0, bonds: 0, vaults: 0},
  secret: {
    met: sum => sum.bags === 3 && sum.bonds === 6 && (sum.vaults ?? 0) >= 6,
    progress: sum => lineRef('room.train.secret_progress', {n: sum.bonds ?? 0}),
  },
  text: {controls: TRAIN_TEXT.controls, action: TRAIN_TEXT.action, prompt: TRAIN_TEXT.prompt},

  newState: newTrainState,
  newPlayer: (_s, _p, base) => ({...base, leap: null, landCar: -1}),
  newEnemy: (_s, _e, base) => ({...base, car: -1, open: 0}),
  rescue: (_s, p) => ({x: 220 + p.pid * 30, y: 364}),
  objectiveMet: (_s, st) => (st.stats.bags ?? 0) >= 3,
  objective: (_s, st) => lineRef('room.train.objective', {bags: st.stats.bags ?? 0, bonds: st.stats.bonds ?? 0}),
  step: (s, st) => trainStep(s, st, TRAIN_DEF),
  onAwaken: trainAwaken,
  onFinish: saveLoot,
  hint: (_s, _st, e) => trainHint(e),

  walls: trainWalls,

  action: (s, p, ready) => trainAction(s, TRAIN_DEF, p, ready),
  move: (s, p) => trainMove(s, trainState(s), TRAIN_DEF, p),
  afterMove: (s, p) => trainAfterMove(s, TRAIN_DEF, p),
  dodges: (s, p) => trainDodges(s, TRAIN_DEF, p),
  resetPlayer: (s, p) => trainReset(s, TRAIN_DEF, p),
  fields: (_s, st) => [[lineRef('room.train.field.vaults'), lineRef('rooms.hud.count', {n: st.stats.vaults ?? 0})]],
  markers: trainMarkers,

  moveEnemy: trainMoveEnemy,
  attack: trainAttack,
  armor: trainArmor,
  waveSpot: trainWaveSpot,
  afterSpawn: trainAfterSpawn,
  giftSpot: trainGiftSpot,
};

const HOOKS = kitHooks(TRAIN_DEF);

export const TRAIN_ROOM: RoomSim<TrainState, TrainPlayer, TrainEnemy> = {
  id: 'train',
  entry: TRAIN_ENTRY,
  secretRoom: MAILCAR_ENTRY,
  flags: KIT_FLAGS,
  arms: KIT_ARMS,
  enemyTypes: TRAIN_SPECS,
  enemyNames: TRAIN_NAMES,
  tuning: TRAIN_TUNING,
  guide: kitGuide('train'),
  ruleCard: TRAIN_CARD,
  practice: kitPractice('spread'),
  devActions: kitDevActions(TRAIN_DEF),
  keys: [],
  ...HOOKS,
  spawnPickup: (s, type, x, y, ttl) => trainSpawnPickup(s, type, x, y, ttl, HOOKS.spawnPickup),
  // Nothing is drawn in mid-vault (like the loot): the magnet dragged items off the roof after a leaping contestant.
  canCollect: (s, p, item) => !(p.room as TrainPlayer | null)?.leap && HOOKS.canCollect?.(s, p, item) !== false,
};
