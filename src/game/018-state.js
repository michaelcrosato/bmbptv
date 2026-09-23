import { EXTRA_LIFE_SCORE } from '../core/constants.js';
import { TUNING } from './015-tuning.js';
import { BASE_WEAPON_SECONDS } from './040-weapons-perks.js';
// STATE OWNERS. Everything that changes while the game runs lives in one of three objects (plus the
// subsystem objects such as coop, dev, records, geo and the rooms' *Local caches):
//   world    the simulation: what a new run or arena clear resets and what the co-op host sends to guests.
//   pres     presentation and menus: frame clock, focus, dialog return targets, caches. Never read by the simulation.
//   settings the player's saved preferences and best score (010-core.js, loadSettings/save).
export const world = /** @type {World} */ ({
  simSteps: 0, // simulation steps (update calls) so far; per-step caches key on it, not on the frame clock
  room: 'pit', // the arena floor style (makeFloor)
  uid: 0, // last entity id handed out
  state: /** @type {RunState} */ (/** @type {unknown} */ (undefined)), // the run: mode, phase, score, lives, timers... (makeState; a co-op guest's snapshot replaces it)
  p: /** @type {Player} */ (/** @type {unknown} */ (undefined)), // this browser's player (makePlayer). Code acting for a co-op player takes that player as a parameter
  enemies: [],
  bullets: [], // player shots
  enemyBullets: [],
  pickups: [],
  particles: [], // cosmetic
  floaters: [], // floating score and damage text
  hazards: [],
  explosions: [],
  decals: [], // floor marks
  boss: null,
  geoPractice: false, // a Wars of Geometry practice run (title screen), not the circuit
  flames: [],
  shotLines: [], // instant-hit tracer lines (minigun, laser)
  sponsorGifts: [],
  hostDeck: {}, // the announcer's shuffled line decks, so quips don't repeat
  circuit: /** @type {Circuit} */ (/** @type {unknown} */ (null)), // the route: current room, path taken, per-room records
  abandonedRides: [], // vehicles left behind in earlier rooms
  gChoiceSerial: 0, // Gauntlet hero choices so far (makes each choice token unique)
});
export const pres = {
  roomEditorOverlayEl: /** @type {HTMLElement | null} */ (null), // set by roomEditorSetup(); null until the room editor UI exists
  clock: 0, // seconds since the page loaded (animation time)
  accumulator: 0, // frame time not yet simulated in fixed steps
  lastFrame: 0, // timestamp of the previous frame
  hudClock: 0, // time since the HUD last refreshed
  padPrevious: /** @type {Record<string, boolean>} */ ({}), // controller buttons held last frame (menu presses)
  howReturn: /** @type {Mode} */ ('title'), // where How to Play goes back to
  focusedBeforeModal: /** @type {HTMLElement | null} */ (null), // element that gets focus back when a dialog closes
  perkTimer: 0, // interval id of the perk-choice countdown
  perkDeadline: 0, // when the perk choice picks automatically
  geoBackdropCache: /** @type {CanvasGradient | null} */ (null), // the Wars of Geometry backdrop, drawn once
  viewportFrame: 0, // pending layout frame (requestAnimationFrame id)
  immersiveTried: false, // automatic fullscreen was already attempted
  touchHintUntil: 0, // the touch controls hint shows until this clock time
  mapReturn: /** @type {Mode} */ ('pause'), // where the map goes back to
  mapSelection: 'money', // room selected on the map
  previousLives: -1, // lives shown by the HUD last time (life-lost flash)
  gClassPad: /** @type {{ axis: number, confirm: boolean, index: number, next: number, cols?: number }} */ ({
    axis: 0,
    confirm: false,
    index: 0,
    next: 0,
  }), // controller state on the Gauntlet hero pick (cols: hero grid columns, measured on first use)
  showPaperURL: '', // title-screen paper texture, drawn once
};
// GAME MODES. state.mode decides which systems run each frame and which overlay is shown.
// Only setMode() assigns it (resetRun's new state and a co-op guest's snapshot replace the whole object).
export const MODES = Object.freeze(
  /** @type {const} */ ([
    'title', // title screen; the demo simulation runs behind it
    'perk', // choosing a starting perk
    'play', // in a room
    'pause',
    'map',
    'help',
    'end', // run over (win or lose)
    'lobby', // co-op lobby
    'netwait', // co-op guest waiting for the host
    'records',
    'dev', // dev panel open
    'devStep', // dev frame stepper
    'classChoice', // Gauntlet hero pick
    'roomEditor',
    'menuSettings',
    'menuConfirm',
    'featured',
    'geoGuide',
    'gntGuide',
    'haloGuide',
    'robGuide',
    'tiltGuide',
  ]),
);
/** @typedef {typeof MODES[number]} Mode */
/** @param {Mode} mode */
export function setMode(mode) {
  if (!MODES.includes(mode)) console.error(`Unknown game mode: ${mode}`);
  world.state.mode = mode;
}

// Empties every entity list and removes the boss: a new run and every room entry start from a bare arena.
export function clearArena() {
  world.enemies = [];
  world.bullets = [];
  world.enemyBullets = [];
  world.pickups = [];
  world.particles = [];
  world.floaters = [];
  world.hazards = [];
  world.explosions = [];
  world.decals = [];
  world.flames = [];
  world.shotLines = [];
  world.sponsorGifts = [];
  world.boss = null;
}

// ROOM PHASES. state.phase is the flow inside a room; only setPhase() assigns it (resetRun starts at 'demo'/'intro').
export const PHASES = Object.freeze(
  /** @type {const} */ ([
    'demo', // title-screen attract mode
    'intro', // contestant entrance / room start; the player can move and fire
    'combat',
    'intermission', // room cleared: cash pickups and sponsor gifts
    'exit', // doors open
    'secretExit', // leaving a secret room
    'victoryExit', // leaving the House after winning
    'bonus', // Vault prize grab
    'bonusEnd',
    'secretBonus', // secret prize room
    'transition', // walking through a door
    'bossIntro',
    'boss',
    'bossDeath',
    'jackpot',
  ]),
);
/** @typedef {typeof PHASES[number]} Phase */
// Phases in which the player's gun fires.
export const FIRING_PHASES = Object.freeze(['combat', 'boss', 'intro', 'bossIntro']);
// Phases in which the room's doors are open.
export const EXIT_PHASES = Object.freeze(['exit', 'bonusEnd', 'secretExit', 'victoryExit']);
// Timed prize-grab phases.
export const PRIZE_PHASES = Object.freeze(['bonus', 'secretBonus']);
/** @param {Phase} phase */
export function setPhase(phase) {
  if (!PHASES.includes(phase)) console.error(`Unknown room phase: ${phase}`);
  world.state.phase = phase;
}

// ENTITY CAPS: the most of each list the host can produce. Co-op guests reject any snapshot over COOP_LIMITS
// (265-coop-net-b.js), so every limit there must stay at least the cap here (tests/unit/coop-limits.test.js).
export const ENTITY_CAPS = Object.freeze({
  bullets: 600, // player shots; the oldest are dropped
  enemyBullets: 191, // enemy fire stops while more than 190 are in the air
  flames: 160,
  decals: 140,
  floaters: 35,
  hazards: 30,
});

// A fresh run's state and player (resetRun). Fields that only some rooms use are added by those rooms.
// Lives, wipes, the perk and its timers belong to the player, not the run: in co-op every player has their own.
/**
 * @param {boolean} [demo]
 * @returns {RunState}
 */
export function makeState(demo) {
  return {
    mode: demo ? 'title' : 'play',
    phase: demo ? 'demo' : 'intro',
    phaseT: 0,
    t: 0,
    round: 0,
    score: 0,
    kills: 0,
    prizes: 0,
    shots: 0,
    hits: 0,
    chain: 0,
    chainT: 0,
    mult: 1,
    continues: 2,
    usedContinues: 0,
    extraAt: EXTRA_LIFE_SCORE,
    exitIdle: null,
    encounter: null,
    spawnT: 0,
    spawned: 0,
    supplyT: 0,
    bonusT: 18,
    bonusValue: 0,
    caption: 'The cameras are rolling. Make it worth watching.',
    captionT: 8,
    banner: null,
    shake: 0,
    flash: 0,
    freeze: 0,
    lastCount: 4,
    win: false,
    deathTotal: 0,
    transitionTo: null,
    bonusPerfect: false,
    boosts: { damage: 0, rate: 0, speed: 0, ammo: 0, magnet: 0 },
    giftChosen: false,
    quipT: 0,
    quip: '',
    lastHost: -20,
    hostQuiet: 0,
    introduced: {},
  };
}
/**
 * @param {boolean} [demo]
 * @returns {Player}
 */
export function makePlayer(demo) {
  return {
    vehicle: null,
    weaponMax: BASE_WEAPON_SECONDS,
    x: 480,
    y: 350,
    r: 10,
    speed: 205,
    aim: -Math.PI / 2,
    moving: false,
    walk: 0,
    weapon: 'blaster',
    weaponT: 0,
    weaponLevel: 1,
    weaponSlots: [],
    storedWeapon: null,
    storedWeaponT: 0,
    storedWeaponMax: 0,
    fireT: 0,
    invuln: demo ? 999 : 3.5,
    invulnerabilityT: 0,
    invulnerabilityMax: TUNING['pickup.invulnerabilitySeconds'],
    shield: 0,
    deadT: 0,
    outSince: null,
    outSerial: 0,
    rollCD: 0,
    rollT: 0,
    rollAim: 0,
    inkOriginal: null,
    themeOriginal: null,
    giftBonus: {},
    bonuses: {},
    bonusCount: 0,
    // Per-player run resources (each co-op player has their own).
    lives: 3,
    nukes: 0,
    nukeCD: 0,
    perk: null,
    pullCD: 0,
    pullT: 0,
    pullReadyT: 0,
  };
}
