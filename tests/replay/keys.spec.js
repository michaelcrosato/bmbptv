// Key matrix: what every key does in every room and menu state. Each case sets up a fresh context, taps one key
// (keydown + keyup on the focused element, like a real key press), runs two frames, and records the mode, the
// visible overlays, the focused element and a hash of the game state. Guards the keyboard routing.
import { test, expect } from '@playwright/test';
import { compareToGolden, readGolden, writeGolden } from './harness.js';
import { openGame } from './harness.js';

const KEYS = [
  'Escape',
  'Enter',
  'Space',
  'Tab',
  'KeyP',
  'KeyQ',
  'KeyM',
  'KeyZ',
  'KeyE',
  'KeyT',
  'KeyR',
  'KeyX',
  'KeyG',
  'KeyF',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'KeyA',
  'KeyB',
  'KeyH',
  'F8',
  'F9',
  'Backquote',
  'ArrowUp',
  'ArrowDown',
];
const CONTEXTS = [
  { name: 'play-money', setup: "B.startRoom('money')" },
  { name: 'play-tilt', setup: "B.startRoom('tilt')" },
  { name: 'play-halo', setup: "B.startRoom('halo')" },
  { name: 'play-robotron', setup: "B.startRoom('robotron')" },
  { name: 'play-gauntlet', setup: "B.startRoom('gauntlet')" },
  { name: 'play-powder', setup: "B.startRoom('powder')" },
  { name: 'countdown-tilt', setup: "B.startRoom('tilt', { skipIntro: false })" },
  { name: 'class-choice', setup: "B.get('dev').values['gnt.skipClassChoice'] = false; B.call('devStart', 'gauntlet')" },
  { name: 'pause', setup: "B.startRoom('motor'); B.call('pauseGame')" },
  { name: 'map', setup: "B.startRoom('motor'); B.call('openMap')" },
  { name: 'help', setup: "B.startRoom('motor'); B.call('pauseGame'); document.getElementById('pauseHowBtn').click()" },
  { name: 'dev-panel', setup: "B.startRoom('motor'); B.call('devOpen')" },
  { name: 'end', setup: "B.startRoom('cross', { lives: 1 }); B.call('endRun', false)" },
  ...['gauntlet', 'tilt', 'robotron', 'halo', 'geometry'].map((id) => ({
    name: `guide-${id}`,
    setup: `B.startRoom('motor'); B.call('pauseGame'); B.call('menuThemeGuide', '${id}')`,
  })),
];

test('every key does the same thing in every room and menu state', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = await openGame(page);
  const cases = await page.evaluate(
    ({ contexts, keys }) => {
      const B = window.__bmbp;
      const out = [];
      for (const c of contexts) {
        for (const code of keys) {
          (0, eval)(`(B) => { ${c.setup} }`)(B);
          B.setInput({});
          window.__env.frame();
          const el =
            document.activeElement && document.activeElement !== document.body
              ? document.activeElement
              : B.get('canvas');
          const key =
            code === 'Space'
              ? ' '
              : code.startsWith('Key')
                ? code.slice(3).toLowerCase()
                : code.startsWith('Digit')
                  ? code.slice(5)
                  : code;
          for (const type of ['keydown', 'keyup'])
            el.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true, composed: true }));
          window.__env.frame();
          window.__env.frame();
          const snap = B.snapshot({ pixels: false });
          const sim = B.parts.sim.map((n) => snap.parts[n]).join('');
          out.push({ context: c.name, key: code, mode: snap.summary.mode, ui: snap.summary.ui, sim: B.hash(sim) });
          if (B.get('dev').active) B.call('devDisable');
        }
      }
      return out;
    },
    { contexts: CONTEXTS, keys: KEYS },
  );
  const result = {
    name: 'key-matrix',
    seed: 1,
    steps: 0,
    every: 0,
    draws: 0,
    errors,
    checkpoints: [
      {
        step: 0,
        parts: Object.fromEntries(
          cases.map((c) => [`${c.context} ${c.key}`, `${c.mode}|${c.ui.overlays}|${c.ui.focus}|${c.sim}`]),
        ),
        summary: {},
      },
    ],
  };
  if (process.env.BMBP_BLESS === '1') {
    expect(errors).toEqual([]);
    writeGolden(result);
    return;
  }
  const problem = compareToGolden(result, readGolden('key-matrix'));
  expect(problem, problem ?? '').toBeNull();
});
