// Online co-op uses native WebRTC data channels. No library or game asset download.
// PeerServer-compatible signaling is used only to set up the peer connections.
const COOP_BUILD = 'bmbp-online-27-movement-replay';
const COOP_COLORS = ['#6ef1d2', '#ff91ba', '#9fbdff', '#ffd766'];
const coop = {
  role: 'solo',
  running: false,
  starting: false,
  myId: 0,
  code: '',
  peerId: '',
  token: '',
  ws: null,
  signalToken: '',
  signalReady: false,
  signalRetry: 0,
  players: [],
  links: new Map(),
  pendingICE: new Map(),
  events: [],
  eventSerial: 0,
  lastEvent: 0,
  frameSeq: 0,
  lastSnapshot: 0,
  inputSeq: 0,
  actionSeq: 0,
  lastPing: 0,
  ping: 0,
  lastPacket: 0,
  remoteMode: 'play',
  localMenu: null,
  closing: false,
  options: null,
  session: 0,
  teamWipeT: 0,
  notice: '',
  noticeUntil: 0,
  reconnectTimer: null,
  signalReconnectTimer: null,
  cancelSocket: null,
  hostRetry: 0,
  hostLink: null,
  runEpoch: 0,
  seenEpoch: -1,
  health: 1,
  testInput: null,
  stats: { sent: 0, received: 0, snapshots: 0 },
  packetBytes: 0,
};

// Big Money Big Prizes TV. Circuit v5: online co-op for four players. All art, audio, and game logic are local.
const $ = (id) => document.getElementById(id),
  canvas = $('game'),
  ctx = canvas.getContext('2d', { alpha: false });
// The arena's world size; every room shares it (the camera scales it to the screen).
const ARENA_W = 960,
  ARENA_H = 560;
const TAU = Math.PI * 2,
  STEP = 1 / 60,
  BOUNDS = { l: 12, r: 948, t: 22, b: 538 };
const EXTRA_LIFE_SCORE = 250000;
// Shared, screen-independent expanded floor: 960 × 540, centered on the old world.
const ARENA_FRAME = { x: 0, y: 10, w: 960, h: 540 };
// Pixel art: never smooth the game canvas.
function canvasSetup() {
  ctx.imageSmoothingEnabled = false;
}
const C = { cyan: '#6ef1d2', gold: '#ffd766', pink: '#ff678d', white: '#edf5dc', dark: '#07121d', red: '#f86a63' };
// RANDOMNESS comes from four independent seeded streams so that sound and drawing can never change the game:
// simRandom (gameplay), fxRandom (screen shake), hostRandom (host quip order), audioRandom (sound synthesis).
// Every new run reseeds the gameplay stream (seedRun), so a run replays exactly from its seed and inputs.
const randomStreams = {
  runSeed: 0,
  sim: (Math.random() * 4294967296) >>> 0,
  fx: (Math.random() * 4294967296) >>> 0,
  host: (Math.random() * 4294967296) >>> 0,
  audio: (Math.random() * 4294967296) >>> 0,
};
// mulberry32: tiny, fast, and fully reproducible.
function nextRandom(stream) {
  let t = (randomStreams[stream] = (randomStreams[stream] + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function seedRun(seed = (Math.random() * 4294967296) >>> 0) {
  randomStreams.runSeed = seed;
  randomStreams.sim = seed | 0;
}
const simRandom = () => nextRandom('sim'),
  fxRandom = () => nextRandom('fx'),
  hostRandom = () => nextRandom('host'),
  audioRandom = () => nextRandom('audio'),
  fxRnd = (a, b) => a + fxRandom() * (b - a),
  audioRnd = (a, b) => a + audioRandom() * (b - a);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
  rnd = (a, b) => a + simRandom() * (b - a),
  irnd = (a, b) => Math.floor(rnd(a, b + 1)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  norm = (x, y) => {
    const d = Math.hypot(x, y);
    return d ? { x: x / d, y: y / d } : { x: 0, y: 0 };
  };
const money = (n) => '$' + Math.floor(n).toLocaleString('en-US'),
  timeString = (t) =>
    Math.floor(t / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    Math.floor(t % 60)
      .toString()
      .padStart(2, '0');
// BROWSER STORAGE. Every key the game keeps in localStorage/sessionStorage, in one place.
// Renaming a key (or changing the shape saved under it) forgets what players have saved.
const STORAGE = Object.freeze({
  settings: 'bmbp-tv-v1', // sound, display and control settings + best score (no version field)
  records: 'bmbp-records-v1', // player records { version: 1, rows, teams }
  dev: 'bmbp-dev-tools-v1', // dev panel { version: 2, values (only the changed ones), presets }
  camera: 'bmbp-camera-v1', // camera choice per screen orientation
  roomEditor: 'bmbp-room-editor-v1', // room editor library { version: 2, rooms }
  coopName: 'bmbp5-name', // co-op display name (plain string)
  coopSession: 'bmbp5-session-', // sessionStorage, + room code: token for rejoining a co-op room
  openRecord: 'bmbp-open-record', // sessionStorage flag: reopen the records screen after cloud sign-in
});
// The first listener on the page: the flight recorder sees every input event, and F10 saves a replay.
function flightListenersSetup() {
  for (const type of ['keydown', 'keyup', 'click', 'input', 'change'])
    window.addEventListener(
      type,
      (e) => {
        if (type === 'keydown' && e.code === 'F10' && !e.repeat) {
          e.preventDefault();
          flightSend();
          return;
        }
        flightRecordEvent(e);
      },
      true,
    );
}
// SETTINGS: the player's saved preferences and best score (STORAGE.settings); save() writes them back.
// storageOK says whether the browser let the game read or write them.
function loadSettings() {
  let storageOK = true,
    saved = {};
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE.settings) || '{}');
    saved = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    storageOK = false;
  }
  return {
    storageOK,
    best: Number.isFinite(saved.best) ? Math.max(0, Math.floor(saved.best)) : 0,
    muted: saved.muted === true,
    crt: saved.crt !== false,
    fx: typeof saved.fx === 'boolean' ? saved.fx : !matchMedia('(prefers-reduced-motion: reduce)').matches,
    volume: Number.isFinite(saved.volume) ? clamp(saved.volume, 0, 1) : 0.65,
    musicVolume: Number.isFinite(saved.musicVolume) ? clamp(saved.musicVolume, 0, 1) : 0.55,
    announcerVolume: Number.isFinite(saved.announcerVolume) ? clamp(saved.announcerVolume, 0, 1) : 0.85,
    touchAuto: saved.touchAuto !== false,
    showHud: saved.showHud !== false,
    autoFullscreen: saved.autoFullscreen !== false,
    geoGlow: saved.geoGlow !== false,
  };
}
const settings = loadSettings();
function save() {
  try {
    localStorage.setItem(
      STORAGE.settings,
      JSON.stringify({
        best: settings.best,
        muted: settings.muted,
        crt: settings.crt,
        fx: settings.fx,
        volume: settings.volume,
        musicVolume: settings.musicVolume,
        announcerVolume: settings.announcerVolume,
        touchAuto: settings.touchAuto,
        showHud: settings.showHud,
        autoFullscreen: settings.autoFullscreen,
        geoGlow: settings.geoGlow,
      }),
    );
    settings.storageOK = true;
    return true;
  } catch {
    settings.storageOK = false;
    return false;
  }
}
// Show the saved settings in the settings form.
function settingsFormSetup() {
  $('effects').checked = settings.fx;
  $('volume').value = Math.round(settings.volume * 100);
  $('musicVolume').value = Math.round(settings.musicVolume * 100);
  $('announcerVolume').value = Math.round(settings.announcerVolume * 100);
}
