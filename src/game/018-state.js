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
