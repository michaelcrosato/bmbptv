// HAUNTED HOTEL: the Aster's lobby after dark. Shoot spirits until they glow, tether one (T), swing it through the
// others and hold it over a floor trap to capture it. Nine captures wake the Night Porter; break his three phases,
// weaken him and trap him too. A clear in 210 s using all three traps and a 4-enemy swing, with no hits, opens LOST
// AND FOUND. Runs on the room kit. This file is the room's contract: its data and hooks.
import {lineRef} from '../../core/core-api.ts';
import {tune, type RoomSim} from '../../sim/sim-api.ts';
import {
  KIT_ARMS, KIT_FLAGS, kitDevActions, kitGuide, kitHooks, kitPractice, type CapturePlayer, type KitDef, type KitEnemy,
} from '../kit/kit-api.ts';
import {
  HAUNTED_CARD, HAUNTED_COLORS, HAUNTED_ENTRY, HAUNTED_GUIDE, HAUNTED_NAMES, HAUNTED_SPECS, HAUNTED_TEXT,
  LOSTFOUND_ENTRY,
} from './haunted.data.ts';
import {
  hauntedAction, hauntedAttack, hauntedFields, hauntedHint, hauntedLabel, hauntedMarkers, hauntedObjective,
  hauntedPrompt, hauntedReset, hauntedSpeed, hauntedStep, hauntedWalls, newHauntedPlayer, newHauntedState,
  type HauntedState,
} from './hotel/haunted-hotel.ts';
import {HAUNTED_KEYS, HAUNTED_KIT_KEYS, HAUNTED_TUNING} from './hotel/haunted-tuning.ts';

export const HAUNTED_DEF: KitDef<HauntedState, CapturePlayer, KitEnemy> = {
  id: 'haunted', color: HAUNTED_COLORS.accent,
  boss: 'xPorter', bossName: HAUNTED_NAMES.xPorter, bossSpot: {x: 480, y: 124}, bossPath: [0.9, 0.65, 1],
  waves: ['xWisp', 'xBellhop'], ghosts: ['xWisp', 'xBellhop', 'xPorter'], strafers: ['xBellhop'],
  volley: {xBellhop: 3}, reload: {},
  gun: 'spread', gunSpot: {x: 480, y: 440}, keys: HAUNTED_KIT_KEYS,
  stats: {captures: 0, trapMask: 0, swingBest: 0},
  secret: {
    met: sum => (sum.captures ?? 0) >= 10 && sum.trapMask === 7 && (sum.swingBest ?? 0) >= 4,
    progress: sum => lineRef('room.haunted.secret_progress', {n: sum.swingBest ?? 0}),
  },
  text: {controls: HAUNTED_TEXT.controls, action: HAUNTED_TEXT.action, prompt: HAUNTED_TEXT.prompt},

  newState: newHauntedState,
  newPlayer: newHauntedPlayer,
  rescue: (_s, p) => ({x: 450 + p.pid * 27, y: 455}),
  objectiveMet: (s, st) => (st.stats.captures ?? 0) >= tune(s, HAUNTED_KEYS.captures),
  objective: hauntedObjective,
  step: (s, st) => hauntedStep(s, st, HAUNTED_DEF),
  hint: (_s, _st, e) => hauntedHint(e),

  walls: hauntedWalls,

  action: (s, p, ready) => hauntedAction(s, HAUNTED_DEF, p, ready),
  speed: (s, p) => hauntedSpeed(s, HAUNTED_DEF, p),
  resetPlayer: (s, p) => hauntedReset(s, HAUNTED_DEF, p),
  actionLabel: (s, p) => hauntedLabel(s, HAUNTED_DEF, p),
  prompt: (s, _st, p) => hauntedPrompt(s, HAUNTED_DEF, p),
  fields: (_s, st) => hauntedFields(st),
  markers: hauntedMarkers,

  attack: hauntedAttack,
};

export const HAUNTED_ROOM: RoomSim<HauntedState, CapturePlayer, KitEnemy> = {
  id: 'haunted',
  entry: HAUNTED_ENTRY,
  secretRoom: LOSTFOUND_ENTRY,
  flags: KIT_FLAGS,
  arms: KIT_ARMS,
  enemyTypes: HAUNTED_SPECS,
  enemyNames: HAUNTED_NAMES,
  tuning: HAUNTED_TUNING,
  guide: kitGuide(HAUNTED_GUIDE),
  ruleCard: HAUNTED_CARD,
  practice: kitPractice('SPREAD SHOT'),
  devActions: kitDevActions(HAUNTED_DEF),
  keys: [],
  ...kitHooks(HAUNTED_DEF),
};
