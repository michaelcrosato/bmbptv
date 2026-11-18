// HALO / RINGFALL: top-down squad combat. Capture three relays in any order, rally three Marines, beat the bonded
// Hunter pair and the cloaked Zealot "Silent Judgment", then hold the landing pad for 12 s to extract. The only
// themed room with its own armour (recharging shield + health), two-gun loadout, reloads, heat and grenades.
// Extracting with all three Marines at 80+ HP (within 180 s and 3 hits) opens THE RECLAIMER CACHE.
// This file is the room's contract: its data and hooks. The code lives in field/ (cover, routes, effects),
// armory/ (guns, armour, shots, blasts), squads/ (spawns, damage, AI) and mission/ (stages, relays, Marines, HUD).
import {lineRef} from '../../core/core-api.ts';
import type {RoomGuide, RoomSim, Side, Vec} from '../../sim/sim-api.ts';
import {RING_ENTRY, RING_GUIDE_CONTROLS, RING_KEYS, RING_NAMES, RING_PRACTICE, RING_RULE_CARD, RING_SECRET_ROOM,
  RING_SPECS} from './ringfall.data.ts';
import {RING_RAW, ringRoom, type RingFoe, type RingPlayer, type RingRoom} from './ringfall-state.ts';
import {RING_TUNING_DECLS} from './ringfall-tuning.ts';
import {ringCloaked} from './field/ring-cloak.ts';
import {ringBlocked, ringMove, ringRayReach, ringSafe} from './field/ring-geometry.ts';
import {ringPlayerTick, ringThrow} from './armory/ring-actions.ts';
import {ringAbsorbHit, ringContinue, ringNewPlayer, ringPlayerDeath} from './armory/ring-armor.ts';
import {ringBlast} from './armory/ring-blast.ts';
import {ringFire} from './armory/ring-fire.ts';
import {ringFoeStep} from './squads/ring-ai.ts';
import {ringDamage} from './squads/ring-damage.ts';
import {ringFoeDeath} from './squads/ring-deaths.ts';
import {ringInitFoe} from './squads/ring-spawn.ts';
import {RING_DEV} from './mission/ring-dev.ts';
import {ringHud, ringSecretMet, ringSecretProgress, ringWeaponLabel} from './mission/ring-hud.ts';
import {ringEnter, ringNewRoom, ringStep} from './mission/ring-mission.ts';
import {ringPickupToRack} from './mission/ring-supply.ts';

// Full-screen entry: 35 units inside the walls (N, E, S, W). Sponsor gifts stand in a row across the top of the
// landing pad: legacy's row below it (y 365) sat under the on-screen notice, with the labels under the bonus panel.
const ENTRIES: readonly Vec[] = [{x: 480, y: 57}, {x: 913, y: 280}, {x: 480, y: 503}, {x: 47, y: 280}];
const GIFT_ROW = 265;

// The field guide, in the room's lines (room.ringfall.guide.*).
const GUIDE = (part: string) => lineRef(`room.ringfall.guide.${part}`);
const RING_GUIDE: RoomGuide = {
  title: lineRef('room.ringfall.short'), subtitle: GUIDE('kind'), practiceLabel: GUIDE('start'), intro: GUIDE('intro'),
  sections: [1, 2, 3].map(n => ({heading: GUIDE(`rule_${n}`), lines: [GUIDE(`rule_${n}_text`)]})),
  controls: RING_GUIDE_CONTROLS.map(c => [GUIDE(c), GUIDE(`${c}_text`)]),
};

export const RINGFALL_ROOM: RoomSim<RingRoom, RingPlayer, RingFoe> = {
  id: 'ringfall',
  entry: RING_ENTRY,
  secretRoom: RING_SECRET_ROOM,
  flags: {perksOff: true, ownsCombat: true, fullScreen: true, solo: true},
  // Its own arsenal replaces every shared gun, and it has no vehicles.
  arms: {guns: [], vehicles: []},
  enemyTypes: RING_SPECS,
  enemyNames: RING_NAMES,
  tuning: RING_TUNING_DECLS,
  guide: RING_GUIDE,
  ruleCard: RING_RULE_CARD,
  practice: RING_PRACTICE,
  devActions: RING_DEV,
  keys: RING_KEYS,

  initRoom: ringNewRoom,
  initPlayer: ringNewPlayer,
  initEnemy: ringInitFoe,
  enter: ringEnter,
  step: ringStep,
  entryPoint: (side: Side) => ({...(ENTRIES[side] ?? ENTRIES[2]) as Vec}),
  giftSpot: (_s, x) => ringSafe(x, GIFT_ROW, 23),

  playerTick: ringPlayerTick,
  movePlayer: (_s, p, dx, dy) => { ringMove(p, dx, dy, false); return true; },
  fire: ringFire,
  action: ringThrow,
  hitPlayer: ringAbsorbHit,
  playerDeath: ringPlayerDeath,
  safeSpot: (_s, p, spot) => ringSafe(spot.x, spot.y, p.r),
  weaponLabel: ringWeaponLabel,
  continueRun: ringContinue,

  // Every enemy here is Ringfall's own. Shared damage (a wipe, a shield break, a death blast) runs the damage model;
  // the model's result comes back as RING_RAW and passes straight through. Ringfall's guns never fire shared bullets,
  // so an untyped shared hit here is always a push (the death blast, a sponsor shield breaking): like a wipe, it
  // presses through shields as a blast and drops no loot (legacy noDrop).
  enemyUpdate: (s, e) => { ringFoeStep(s, e); return true; },
  damageEnemy: (s, e, dmg, kind, owner) => {
    if (kind === RING_RAW) return dmg;
    const push = kind === 'normal' || kind === 'nuke';
    ringDamage(s, e, dmg, kind === 'normal' ? 'blast' : kind, owner, null, push);
    return null;
  },
  enemyDeath: (s, e, noDrop) => { ringFoeDeath(s, e, noDrop); return true; },
  canTarget: (s, p, e) => !ringCloaked(s.w, e) && !ringBlocked(p, e),

  rayWall: (_s, x, y, angle, reach) => ringRayReach(x, y, angle, reach),
  splash: (s, x, y, r, dmg, owner) => { ringBlast(s, x, y, r, dmg, 'blast', owner, false, false); return true; },
  spawnPickup: (s, type, x, y) => ringPickupToRack(s, type, x, y),
  canCollect: (_s, p, item) => !ringBlocked(p, item),
  wipe: s => {
    const r = ringRoom(s);
    for (const b of r.bolts) b.dead = true;
    for (const g of r.grenades) if (g.hostile) g.dead = true;
  },

  hud: ringHud,
  secretMet: ringSecretMet,
  secretProgress: ringSecretProgress,
  // A continue clears enemies around the team, but never Silent Judgment: without it the mission could not go on.
  keepOnContinue: (_s, e) => e.type === 'rfZealot',
};
