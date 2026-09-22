// The replay corpus. Each scenario runs in a fresh page with seeded randomness and a manual clock.
// setup(B, args) runs once in the page before stepping; during(k, B, args) runs before every step.
// Both are serialized into the page, so they may only use their parameters.
// Tags: gate = runs in npm test (keep it under ~30 s total); everything runs in npm run test:full.
const ROUTE = ['money', 'motor', 'dead', 'rotor', 'cross', 'furnace', 'last', 'vault', 'house'];
const THEMED = ['geometry', 'gauntlet', 'tilt', 'robotron', 'halo', 'powder', 'haunted', 'paint', 'drift', 'train'];
const SECRET_ROOMS = [
  'fanclub', 'garage', 'coldstore', 'hangar', 'offcamera', 'coldfeed', 'sponsors', 'goldroom', 'winners',
  'relicvault', 'coinreturn', 'sanctuary', 'reclaimer', 'fusebox', 'lostfound', 'backlot', 'observatory', 'mailcar',
];
const GATE_ROOMS = new Set(['motor', 'house', 'gauntlet', 'tilt', 'robotron', 'halo', 'paint', 'drift']);

const normalStart = () => {
  for (const id of ['showEnter', 'startBtn', 'perkA']) document.getElementById(id).click();
};
const startRoom = (B, a) => B.startRoom(a.id, a.opts);
// Dev-seam start: dev mode is on, so dv() returns schema values and enemies get dev stats (dev-mode characterization).
const devStart = (B, a) => {
  const dev = B.get('dev');
  for (const [k, v] of Object.entries(a.values || {})) dev.values[k] = v;
  B.call('devStart', a.id, null, !!a.all);
  if (a.after) B.call(a.after);
};

export const SCENARIOS = [
  { name: 'money-pit-normal-start', tags: ['gate'], seed: 1, steps: 1800, setup: normalStart },
  { name: 'normal-run-through-rooms', seed: 3, steps: 7200, setup: normalStart },
  { name: 'normal-run-secret-door', seed: 4, steps: 5400, setup: normalStart, preferSecret: true },
  // Never walks to a sponsor gift, so every intermission ends on the automatic gift pick.
  { name: 'normal-run-no-gifts', seed: 5, steps: 9000, setup: normalStart, noGifts: true },
  {
    name: 'dev-tour-vault-house',
    seed: 360,
    steps: 7200,
    setup: devStart,
    args: { id: 'vault', all: true, values: { 'test.lives': 99 } },
  },
  {
    name: 'dev-death-end-screen',
    seed: 361,
    steps: 2400,
    bot: 'idle',
    setup: devStart,
    args: { id: 'cross', values: { 'test.lives': 1 } },
  },

  ...[...ROUTE, ...THEMED].map((id, i) => ({
    name: `room-${id}`,
    tags: GATE_ROOMS.has(id) ? ['gate'] : [],
    seed: 100 + i,
    steps: 1200,
    setup: startRoom,
    args: { id },
  })),
  ...SECRET_ROOMS.map((id, i) => ({ name: `secret-${id}`, seed: 200 + i, steps: 600, setup: startRoom, args: { id } })),

  ...['banks', 'multiball', 'boss'].map((stage, i) => ({
    name: `dev-tilt-${stage}`,
    seed: 300 + i,
    steps: 1200,
    setup: devStart,
    args: { id: 'tilt', values: { 'tilt.startStage': stage } },
  })),
  ...['relays', 'hunters', 'zealot', 'extract'].map((stage, i) => ({
    name: `dev-halo-${stage}`,
    seed: 310 + i,
    steps: 1200,
    setup: devStart,
    args: { id: 'halo', values: { 'halo.startStage': stage } },
  })),
  ...['dungeon', 'boss'].map((stage, i) => ({
    name: `dev-gauntlet-${stage}`,
    seed: 320 + i,
    steps: 1200,
    setup: devStart,
    args: { id: 'gauntlet', values: { 'gnt.startStage': stage, 'gnt.skipClassChoice': true } },
  })),
  {
    name: 'dev-gauntlet-class-choice',
    seed: 325,
    steps: 900,
    setup: devStart,
    args: { id: 'gauntlet' },
    taps: { 90: ['Digit2'], 150: ['Enter'] },
  },
  ...['1', '2', '3', '4', '5'].map((wave, i) => ({
    name: `dev-robotron-wave${wave}`,
    seed: 330 + i,
    steps: 900,
    setup: devStart,
    args: { id: 'robotron', values: { 'rob.startWave': wave } },
  })),
  ...['1', '2', '3'].map((phase, i) => ({
    name: `dev-house-phase${phase}`,
    seed: 340 + i,
    steps: 1200,
    setup: devStart,
    args: { id: 'house', values: { 'boss.startPhase': phase } },
  })),
  ...['powder', 'haunted', 'paint', 'drift', 'train'].map((id, i) => ({
    name: `dev-x-${id}-boss`,
    seed: 350 + i,
    steps: 1200,
    setup: devStart,
    args: { id, after: 'xAwaken' },
  })),

  {
    name: 'room-editor-test-run',
    seed: 420,
    steps: 1500,
    setup: (B) => {
      document.getElementById('roomEditorTitle').click();
      B.call('roomEditorPlay');
    },
    during: (k, B) => {
      const click = (id) => document.getElementById(id)?.click();
      if (k === 400) click('reTestRestart');
      if (k === 800) B.tap('KeyP');
      if (k === 820) click('reTestFrame');
      if (k === 840) click('reTestStep');
      if (k === 900) click('rePauseReturn');
      if (k === 960) B.tap('Escape');
      if (k === 1000) {
        click('roomEditorTitle');
        B.call('roomEditorPlay', true);
      }
    },
  },
  {
    name: 'room-editor-death-restart',
    seed: 421,
    steps: 2400,
    bot: 'idle',
    setup: (B) => {
      document.getElementById('roomEditorTitle').click();
      B.call('roomEditorPlay');
      B.get('state').lives = 1;
    },
    during: (k, B) => {
      if (B.get('state').mode === 'end' && !window.__restarted) {
        window.__restarted = true;
        document.getElementById('againBtn').click();
      }
    },
  },
  {
    name: 'menus-pause-help-map',
    tags: ['gate'],
    seed: 400,
    steps: 900,
    setup: startRoom,
    args: { id: 'motor' },
    during: (k) => {
      const click = (id) => document.getElementById(id)?.click();
      if (k === 120) click('pauseBtn');
      if (k === 150) click('pauseHowBtn');
      if (k === 180) click('closeHowBtn');
      if (k === 200) click('resumeBtn');
      if (k === 300) click('openMap');
      if (k === 360) click('mapClose');
    },
    // Sound stays off: with sound on, audio draws randomness on the real audio clock (fixed by the RNG split).
    taps: { 420: ['Escape'], 450: ['Escape'], 500: ['KeyQ'], 540: ['KeyQ'], 600: ['KeyP'], 640: ['KeyP'] },
  },
  {
    name: 'death-continue-play-again',
    tags: ['gate'],
    seed: 410,
    steps: 3000,
    bot: 'idle',
    setup: startRoom,
    args: { id: 'cross', opts: { lives: 1 } },
    during: (k, B) => {
      const mode = B.get('state').mode;
      if (mode === 'end' && !window.__continued) {
        window.__continued = true;
        document.getElementById('continueBtn').click();
      } else if (mode === 'end' && window.__continued && !window.__again) {
        window.__again = true;
        document.getElementById('againBtn').click();
      } else if (mode === 'perk') document.getElementById('perkB').click();
    },
  },
];
