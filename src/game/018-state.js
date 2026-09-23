// GAME MODES. state.mode decides which systems run each frame and which overlay is shown.
// Only setMode() assigns it (resetRun's new state and a co-op guest's snapshot replace the whole object).
const MODES = Object.freeze([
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
]);
function setMode(mode) {
  if (!MODES.includes(mode)) console.error(`Unknown game mode: ${mode}`);
  state.mode = mode;
}

// Empties every entity list and removes the boss: a new run and every room entry start from a bare arena.
function clearArena() {
  enemies = [];
  bullets = [];
  enemyBullets = [];
  pickups = [];
  particles = [];
  floaters = [];
  hazards = [];
  explosions = [];
  decals = [];
  flames = [];
  shotLines = [];
  sponsorGifts = [];
  boss = null;
}

// ROOM PHASES. state.phase is the flow inside a room; only setPhase() assigns it (resetRun starts at 'demo'/'intro').
const PHASES = Object.freeze([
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
]);
// Phases in which the player's gun fires.
const FIRING_PHASES = Object.freeze(['combat', 'boss', 'intro', 'bossIntro']);
// Phases in which the room's doors are open.
const EXIT_PHASES = Object.freeze(['exit', 'bonusEnd', 'secretExit', 'victoryExit']);
// Timed prize-grab phases.
const PRIZE_PHASES = Object.freeze(['bonus', 'secretBonus']);
function setPhase(phase) {
  if (!PHASES.includes(phase)) console.error(`Unknown room phase: ${phase}`);
  state.phase = phase;
}

// Counts simulation steps (update calls). Per-step caches key on it; the frame clock would make them depend on frame rate.
let simSteps = 0;

// ENTITY CAPS: the most of each list the host can produce. Co-op guests reject any snapshot over COOP_LIMITS
// (265-coop-net-b.js), so every limit there must stay at least the cap here (tests/unit/coop-limits.test.js).
const ENTITY_CAPS = Object.freeze({
  bullets: 600, // player shots; the oldest are dropped
  enemyBullets: 191, // enemy fire stops while more than 190 are in the air
  flames: 160,
  decals: 140,
  floaters: 35,
  hazards: 30,
});
