// STAR DRIFT: zero-gravity salvage in a graveyard of spacecraft. You thrust and coast, every shot kicks you back, and
// BRAKE (T) stops you dead and pulls salvage in. Shoot the drifting wrecks apart, carry up to three pieces of salvage
// to the receiver in the centre, and ram enemies with wrecks you pushed. Twelve pieces wake the Collector, armoured
// behind three orbiting shields and pulling everyone in during its last phase. A clear in 180 s with 20 pieces
// delivered, 4 wreckage knockouts, at most 3 brakes and no hits opens THE OBSERVATORY. Runs on the room kit.
// This file is the room's contract: its data and hooks.
import {lineRef} from '../../core/core-api.ts';
import type {RoomSim} from '../../sim/sim-api.ts';
import {KIT_ARMS, KIT_FLAGS, kitDevActions, kitGuide, kitHooks, kitPractice, type KitDef, type KitEnemy}
  from '../kit/kit-api.ts';
import {
  DRIFT_CARD, DRIFT_COLORS, DRIFT_ENTRY, DRIFT_LAYOUT, DRIFT_NAMES, DRIFT_SPECS, DRIFT_TEXT,
  OBSERVATORY_ENTRY,
} from './drift.data.ts';
import {
  collectorArmor, collectorAttack, driftAwaken, driftFinish, driftHint, driftHitProp, driftMarkers, driftOnDefeat,
  driftPrompt, driftProps, driftSplash, driftStep,
} from './orbit/drift-field.ts';
import {
  driftAfterMove, driftBrake, driftMotion, driftMoveEnemy, driftRecoil, driftReset,
} from './orbit/drift-flight.ts';
import {breakShields, deliverSome, sendWreck} from './orbit/drift-dev.ts';
import {newDriftState, type DriftPlayer, type DriftState} from './orbit/drift-state.ts';
import {DRIFT_KIT_KEYS, DRIFT_TUNING} from './orbit/drift-tuning.ts';

const [BOSS_X, BOSS_Y] = DRIFT_LAYOUT.bossSpot, R = DRIFT_LAYOUT.rescue;
const cargoOf = (p: {room: unknown}) => (p.room as DriftPlayer | null)?.cargo ?? 0;

export const DRIFT_DEF: KitDef<DriftState, DriftPlayer, KitEnemy> = {
  id: 'drift', color: DRIFT_COLORS.accent,
  boss: 'xCollector', bossName: DRIFT_NAMES.xCollector, bossSpot: {x: BOSS_X, y: BOSS_Y}, bossPath: [0.55, 0.7, 1],
  waves: ['xDrone', 'xSaucer'], ghosts: [], strafers: ['xSaucer'], volley: {xSaucer: 3}, reload: {},
  gun: 'laser', gunSpot: {x: 480, y: 440}, keys: DRIFT_KIT_KEYS,
  stats: {delivered: 0, rockKills: 0, brakes: 0},
  secret: {
    met: sum => (sum.delivered ?? 0) >= 20 && (sum.rockKills ?? 0) >= 4 && (sum.brakes ?? 0) <= 3,
    progress: sum => lineRef('room.drift.secret_progress', {n: sum.delivered ?? 0}),
  },
  text: {controls: DRIFT_TEXT.controls, action: DRIFT_TEXT.action, prompt: DRIFT_TEXT.prompt},

  newState: newDriftState,
  newPlayer: (_s, _p, base) => ({...base, cargo: 0, vx: 0, vy: 0}),
  rescue: (_s, p) => ({x: R.x + p.pid * R.dx, y: R.y}),
  objectiveMet: (_s, st) => (st.stats.delivered ?? 0) >= st.goal,
  objective: (_s, st, p) => lineRef('room.drift.objective', {n: st.stats.delivered ?? 0, goal: st.goal,
    cargo: cargoOf(p), max: DRIFT_LAYOUT.caps.cargo}),
  step: (s, st) => driftStep(s, DRIFT_DEF, st),
  onAwaken: driftAwaken,
  onFinish: driftFinish,
  hint: (s, _st, e) => driftHint(s, e),

  props: driftProps,
  hitProp: driftHitProp,
  onSplash: driftSplash,

  action: (s, p, ready) => driftBrake(s, DRIFT_DEF, p, ready),
  motion: (s, p, input, speed) => driftMotion(s, DRIFT_DEF, p, input, speed),
  afterMove: (s, p) => driftAfterMove(s, DRIFT_DEF, p),
  resetPlayer: (s, p, died) => driftReset(s, DRIFT_DEF, p, died),
  prompt: (_s, _st, p) => driftPrompt(p),
  fields: (_s, st, p) => [
    [lineRef('room.drift.field.cargo'), lineRef('rooms.hud.of', {n: cargoOf(p), max: DRIFT_LAYOUT.caps.cargo})],
    [lineRef('room.drift.field.knockouts'), lineRef('rooms.hud.count', {n: st.stats.rockKills ?? 0})],
    [lineRef('room.drift.field.brakes'), lineRef('rooms.hud.count', {n: st.stats.brakes ?? 0})]],
  markers: driftMarkers,

  moveEnemy: driftMoveEnemy,
  attack: collectorAttack,
  armor: collectorArmor,
  onDefeat: driftOnDefeat,
};

export const DRIFT_ROOM: RoomSim<DriftState, DriftPlayer, KitEnemy> = {
  id: 'drift',
  entry: DRIFT_ENTRY,
  secretRoom: OBSERVATORY_ENTRY,
  flags: KIT_FLAGS,
  arms: KIT_ARMS,
  enemyTypes: DRIFT_SPECS,
  enemyNames: DRIFT_NAMES,
  tuning: DRIFT_TUNING,
  guide: kitGuide('drift'),
  ruleCard: DRIFT_CARD,
  practice: kitPractice('laser'),
  devActions: kitDevActions(DRIFT_DEF, [
    {id: 'drift.salvage', label: 'Deliver 4 salvage', run: deliverSome}, // lines-ok Dev Mode
    {id: 'drift.shields', label: "Break the Collector's shields", run: breakShields},
    {id: 'drift.wreck', label: 'Send in a new wreck', run: sendWreck}, // lines-ok Dev Mode
  ]),
  keys: [],
  ...kitHooks(DRIFT_DEF),
  fire: (s, p, angle) => driftRecoil(s, DRIFT_DEF, p, angle),
};
