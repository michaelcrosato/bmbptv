// Wars of Geometry: the plug-in room contract (simulation side). A neon vector arena: 75 seconds of adaptive
// arrivals from eight geometric enemy types, then clear the rest, take a gift and exit. Its signature is the black
// hole: shoot one to switch on its pull, it swallows enemies, destroy it for a chain blast.
// The room runs its own arrivals (play/geo-waves.ts); enemy behaviour, combat rules and the HUD live in play/.
import type {RoomGuide, RoomSim, RuleCard, Sim, Side} from '../../sim/sim-api.ts';
import {announce, livingPlayers, randRange, roomChallenge, roomName, setPhase, sound, spawnPickup, tune} from
  '../../sim/sim-api.ts';
import {clamp, lineRef, type LineRef} from '../../core/core-api.ts';
import {
  GEO_ENTRY, GEO_NAMES, GEO_PRACTICE, GEO_ROOM_SPECS, GEO_SPECS,
} from './geometry.data.ts';
import {
  geoRoom, isGeoType, newGeoEnemy, newGeoRoom, type GeoEnemy, type GeoLook, type GeoRoom,
} from './geometry-state.ts';
import {GEO_CHOICE_TUNE, GEO_FX_TUNE, GEO_ROOM_TUNE, GEO_TUNE, GEO_TUNING} from './geometry-tuning.ts';
import {
  geoBulletStep, geoCanTarget, geoCollect, geoDamage, geoDeath, geoHitFx, geoPlaceGem, geoRayTargets, geoRayWall,
} from './play/geo-combat.ts';
import {updateGeoEnemy} from './play/geo-enemies.ts';
import {GEO_DEV_ACTIONS, geoHud} from './play/geo-show.ts';
import {checkGeoClear, chooseGeoType, stepGeoArrivals, stepGeoSupplies} from './play/geo-waves.ts';

// Player-facing text quotes the arrival time from its tuning default, so the two never disagree.
const ARRIVALS = {s: GEO_ROOM_SPECS.seconds.def};
const CARD = (part: string, values?: LineRef['values']): LineRef => lineRef(`room.geometry.card.${part}`, values);
const GEO_RULE_CARD: RuleCard = {title: CARD('title'), tip: CARD('tip'),
  lines: [CARD('step_1'), CARD('step_2'), CARD('step_3', ARRIVALS)]};
const GUIDE = (part: string, values?: LineRef['values']): LineRef => lineRef(`room.geometry.guide.${part}`, values);
const GEO_GUIDE: RoomGuide = {
  title: lineRef('room.geometry.name'), subtitle: GUIDE('kind'), intro: GUIDE('intro'),
  sections: [1, 2, 3, 4].map(n => ({heading: GUIDE(`rule_${n}`), lines: [GUIDE(`rule_${n}_text`, ARRIVALS)]})),
  controls: ['move', 'perks', 'camera'].map(c => [GUIDE(c), GUIDE(`${c}_text`)]),
  practiceLabel: lineRef('rooms.guide.start'),
};

function readLook(s: Sim, look: GeoLook): GeoLook {
  const k = GEO_FX_TUNE.keys;
  look.cap = tune(s, k.cap); look.life = tune(s, k.life); look.grid = tune(s, k.grid); look.glow = tune(s, k.glow);
  look.sparks = tune(s, k.particles);
  return look;
}

// A first visit starts the arrivals with the room's gun on the floor. A cleared room that is visited again stays
// done: the circuit has already reopened its exits and welcomed the team back.
function enterGeometry(s: Sim, _entry: Side, returning: boolean): void {
  const r = geoRoom(s);
  if (returning) { r.closed = true; r.done = true; return; }
  setPhase(s, 'combat');
  announce(s, roomName(GEO_ENTRY), roomChallenge(GEO_ENTRY), 'wave', 3);
  sound(s, 'go');
  const p = livingPlayers(s)[0], gun = tune(s, GEO_CHOICE_TUNE.keys.gun);
  if (p && gun) spawnPickup(s, gun, clamp(p.x + 65, 140, 820), clamp(p.y - 45, 125, 430), 45);
  for (const d of s.w.doors) d.warn = 1.5;
}

// The circuit step's room part: effect settings for the view, then arrivals, supplies and the clear.
function stepGeometry(s: Sim): void {
  const r = geoRoom(s);
  if (!r) return;
  readLook(s, r.look);
  if (s.w.phase !== 'combat' || r.done) return;
  r.age += s.dt;
  stepGeoArrivals(s, r);
  stepGeoSupplies(s, r);
  checkGeoClear(s, r);
}

export const GEOMETRY_ROOM: RoomSim<GeoRoom, unknown, GeoEnemy | null> = {
  id: 'geometry',
  entry: GEO_ENTRY,
  secretRoom: null,
  flags: {perksOff: true, ownsCombat: true, fullScreen: false, solo: true},
  enemyTypes: GEO_SPECS,
  enemyNames: GEO_NAMES,
  tuning: GEO_TUNING,
  guide: GEO_GUIDE,
  ruleCard: GEO_RULE_CARD,
  practice: GEO_PRACTICE,
  devActions: GEO_DEV_ACTIONS,
  keys: [],

  initRoom: s => newGeoRoom(s.w.tick, tune(s, GEO_ROOM_TUNE.keys.seconds),
    readLook(s, {cap: 0, life: 0, grid: 0, glow: 0, sparks: 0})),
  initEnemy: (s, e) => isGeoType(e.type)
    ? newGeoEnemy(e, randRange(s, 'geometry-ai', 2.2, 3.3), tune(s, GEO_TUNE.keys.tail)) : null,
  enter: enterGeometry,
  step: stepGeometry,
  chooseEnemy: chooseGeoType,

  enemyUpdate: updateGeoEnemy,
  damageEnemy: geoDamage,
  hitFx: geoHitFx,
  enemyDeath: geoDeath,
  canTarget: geoCanTarget,
  bulletStep: geoBulletStep,
  rayWall: geoRayWall,
  rayTargets: geoRayTargets,
  spawnPickup: geoPlaceGem,
  collect: geoCollect,
  hud: s => geoHud(s),
};
