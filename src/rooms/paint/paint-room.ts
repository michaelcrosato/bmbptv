// PAINT THE TOWN: a cel-shaded ink battle for territory. Every gun fires as a Splatoon-style ink weapon that paints
// the floor teal; the pink team paints it back. Ink a press teal and hold it for four seconds to claim it; claim all
// three to summon the Colour Director, armoured unless it stands on teal. You move faster on your ink, and SQUID ROLL
// (T) dashes out of it. A clear in 180 s with 90% of the floor painted at best, all five murals revealed and no hits
// opens THE BACKLOT. Runs on the room kit. This file is the room's contract: its data and hooks.
import {lineRef} from '../../core/core-api.ts';
import type {RoomSim} from '../../sim/sim-api.ts';
import {KIT_FLAGS, kitDevActions, kitGuide, kitHooks, type KitDef, type KitEnemy} from '../kit/kit-api.ts';
import {
  BACKLOT_ENTRY, PAINT_CARD, PAINT_COLORS, PAINT_ENTRY, PAINT_LAYOUT, PAINT_NAMES, PAINT_SPECS,
  PAINT_TEXT,
} from './paint.data.ts';
import {inkCollect, inkFire, inkLabel, inkTick} from './town/ink-guns.ts';
import {directorArmor, paintGuard, paintTrail, pinkAttack, pinkDefeat, pinkTick} from './town/paint-pink.ts';
import {
  claimPresses, inkEverything, paintAction, paintAfterMove, paintEnter, paintFields, paintFinish, paintGiftSpot,
  paintHint, paintMarkers, paintMotion, paintObjective, paintPrompt, paintReset, paintSpeed, paintSplash, paintStep,
  paintSupply, paintWalls, pressesDone,
} from './town/paint-rules.ts';
import {newInkPlayer, newPaintState, type InkPlayer, type PaintState} from './town/paint-state.ts';
import {PAINT_KIT_KEYS, PAINT_TUNING} from './town/paint-tuning.ts';

const [BOSS_X, BOSS_Y] = PAINT_LAYOUT.bossSpot;

export const PAINT_DEF: KitDef<PaintState, InkPlayer, KitEnemy> = {
  id: 'paint', color: PAINT_COLORS.accent,
  boss: 'xDirector', bossName: PAINT_NAMES.xDirector, bossSpot: {x: BOSS_X, y: BOSS_Y}, bossPath: [0.45, 0.8, 1],
  waves: ['xDauber', 'xRoller'], ghosts: [], strafers: ['xRoller'], volley: {}, reload: {},
  gun: 'spread', gunSpot: {x: 480, y: 300}, keys: PAINT_KIT_KEYS,
  stats: {presses: 0, murals: 0, paintBest: 0},
  secret: {
    met: sum => (sum.paintBest ?? 0) >= 0.9 - 1e-9 && sum.murals === 5,
    progress: sum => lineRef('room.paint.secret_progress', {n: Math.round((sum.paintBest ?? 0) * 100)}),
  },
  text: {controls: PAINT_TEXT.controls, action: PAINT_TEXT.action, prompt: PAINT_TEXT.prompt},

  newState: newPaintState,
  newPlayer: (_s, _p, base) => newInkPlayer(base),
  rescue: (_s, p) => ({x: 450 + p.pid * 27, y: 455}),
  objectiveMet: (_s, st) => pressesDone(st) >= 3,
  objective: (_s, st) => paintObjective(st),
  onEnter: paintEnter,
  step: paintStep,
  onFinish: paintFinish,
  hint: (s, _st, e) => paintHint(s, e),

  walls: paintWalls,
  onSplash: paintSplash,
  trail: paintTrail,

  action: (s, p, ready) => paintAction(s, PAINT_DEF, p, ready),
  tick: (s, p, input) => inkTick(s, PAINT_DEF, p, input),
  speed: paintSpeed,
  motion: (s, p) => paintMotion(s, PAINT_DEF, p),
  afterMove: (s, p) => paintAfterMove(s, PAINT_DEF, p),
  guard: (s, p, shot, x, y) => paintGuard(s, PAINT_DEF, p, shot, x, y),
  resetPlayer: (s, p, died) => paintReset(s, PAINT_DEF, p, died),
  prompt: paintPrompt,
  fields: paintFields,
  markers: paintMarkers,

  enemyTick: pinkTick,
  attack: pinkAttack,
  armor: directorArmor,
  onDefeat: pinkDefeat,
  supply: paintSupply,
  giftSpot: paintGiftSpot,
};

const HOOKS = kitHooks(PAINT_DEF);

export const PAINT_ROOM: RoomSim<PaintState, InkPlayer, KitEnemy> = {
  id: 'paint',
  entry: PAINT_ENTRY,
  secretRoom: BACKLOT_ENTRY,
  flags: KIT_FLAGS,
  // The ink guns stand in for the special guns (the Splattershot for the handgun); no vehicles.
  arms: {guns: ['minigun', 'flame', 'spread', 'rocket', 'laser', 'rapid'], vehicles: []},
  enemyTypes: PAINT_SPECS,
  enemyNames: PAINT_NAMES,
  tuning: PAINT_TUNING,
  guide: kitGuide('paint'),
  ruleCard: PAINT_CARD,
  practice: [{id: 'standard', label: lineRef('room.kit.practice.standard'), detail: lineRef('room.paint.practice'),
    health: 5, weapon: 'blaster'}],
  devActions: kitDevActions(PAINT_DEF, [
    {id: 'paint.ink', label: 'Ink the whole floor teal', run: inkEverything}, // lines-ok Dev Mode
    {id: 'paint.presses', label: 'Claim every press', run: claimPresses}, // lines-ok Dev Mode
  ]),
  keys: [],
  ...HOOKS,
  fire: (s, p, angle) => inkFire(s, PAINT_DEF, p, angle),
  weaponLabel: (s, p) => inkLabel(s, PAINT_DEF, p),
  collect: (s, p, item) => inkCollect(s, p, item),
};
