import { EXTRA_LIFE_SCORE } from '../core/constants.js';
import { canvas, ctx } from '../core/dom.js';
import { hashString, stableCanon } from '../core/hash.js';
import { settings } from '../core/storage.js';
import { gChoiceSelect } from '../rooms/gauntlet/room.js';
import { beginGeometryPractice } from '../rooms/geometry/dev.js';
import { flight, flightStart, gameplayHash } from '../dev/flight-recorder.js';
import { records } from '../game/280-records.js';
import { DEV_SCHEMA } from '../game/410-dev-tools-1.js';
import { dev } from '../game/415-dev-tools-b.js';
import { devDisable, devSessionAllowed, devStart } from '../game/420-dev-tools-2.js';
import { CIRCUIT_ROUTE, circuitMain } from '../game/480-view-route.js';
import { menuUI } from '../game/520-menu.js';
import { roomEditorEndSession, roomEditorRun } from '../game/570-room-editor-1.js';
import { clearInputs, keys, mouse, touch } from '../input/keys.js';
import { startGame } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { updateHUD } from '../render/hud.js';
import { enterCircuitRoom, roomRecord } from '../sim/circuit.js';
import { cleanStartingPerk } from '../sim/perks.js';
import { ROOMS } from '../sim/rooms.js';
import { resetRun } from '../sim/run.js';
import { SECRETS } from '../sim/secrets.js';
import { setMode, world } from '../sim/state.js';
import { coopPersonal } from '../sim/team.js';
import { resetWeaponInventory } from '../sim/weapons.js';
import { setOverlay } from '../ui/overlays.js';
import { finishPerkSelection } from '../ui/perk-choice.js';
import { arcadeDismissRules } from '../ui/rules-card.js';
import { pres } from '../ui/state.js';
/** @typedef {import('../dev/flight-recorder.js').FlightRecording} FlightRecording */
/** @typedef {import('../dev/flight-recorder.js').FlightReplay} FlightReplay */
// TEST HOOK. src/main.js loads it only under automation (navigator.webdriver) or with ?test=1; normal play never
// downloads it. Looks exports up by name at call time, so it always reaches the value that is live right now.
// tests/replay/ drives the game through this: seeded randomness and a manual clock come from tests/replay/env.js.

// Every game module's exports (resolved by Vite at build time).
/** @type {Record<string, any>[]} */
const TEST_MODULES = Object.values(import.meta.glob(['../**/*.js', '!../main.js', '!./**'], { eager: true }));
if (navigator.webdriver || /[?&]test=1\b/.test(location.search)) {
  // Tests and snapshot parts keep their original names: the arena size constants were renamed, and the loose
  // state variables became fields of world/pres/settings (sim/state.js, ui/state.js, core/storage.js), so B.get('enemies') reads world.enemies.
  /** @type {Record<string, string>} */
  const TEST_ALIAS = { W: 'ARENA_W', H: 'ARENA_H' };
  /** @param {string} testName */
  const testPath = (testName) => {
    const [head] = testName.split(/[.[]/);
    if (TEST_ALIAS[head]) return TEST_ALIAS[head] + testName.slice(head.length);
    for (const [owner, obj] of /** @type {[string, object][]} */ ([
      ['world', world],
      ['pres', pres],
      ['settings', settings],
    ]))
      if (Object.hasOwn(obj, head)) return `${owner}.${testName}`;
    return testName;
  };
  // 'world.circuit.path[0]' -> ['world', 'circuit', 'path', '0']
  /** @param {string} testName */
  const testSteps = (testName) => /** @type {string[]} */ (testPath(testName).match(/[^.[\]]+/g));
  /** @param {string} name */
  const testRoot = (name) => {
    const m = TEST_MODULES.find((mod) => name in mod);
    if (!m) throw new ReferenceError(`${name} is not defined`);
    return m[name];
  };
  /** @type {(testName: string) => any} */
  const testLookup = (testName) => {
    const [head, ...rest] = testSteps(testName);
    return rest.reduce((v, k) => v[k], testRoot(head));
  };
  /** @type {(testName: string, testValue: any) => void} */
  const testAssign = (testName, testValue) => {
    const steps = testSteps(testName);
    if (steps.length < 2) throw new TypeError(`${testName} cannot be assigned (module bindings are read-only)`);
    const last = /** @type {string} */ (steps.pop());
    testLookup(steps.join('.'))[last] = testValue;
  };

  const testCanon = stableCanon;
  const testHash = hashString;

  // Held inputs are written straight into what inputVector() reads, every step; edge actions go through the
  // real keydown listeners (dispatched on the canvas: some handlers call e.target.closest).
  const TEST_HELD = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'KeyI',
    'KeyJ',
    'KeyK',
    'KeyL',
  ]);
  /** @type {(code: string, key?: string) => void} */
  const testTap = (code, key = code) => {
    for (const type of ['keydown', 'keyup'])
      canvas.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true, composed: true }));
  };
  /** @typedef {{ hold?: string[]; aimAt?: Point; aim?: number; fire?: boolean; tap?: string[] }} TestInput */
  /** @type {(input?: TestInput) => void} */
  const testSetInput = (input = {}) => {
    keys.clear();
    for (const c of input.hold || []) if (TEST_HELD.has(c)) keys.add(c);
    touch.move = null;
    touch.aim = null;
    const target =
      input.aimAt ||
      (Number.isFinite(input.aim)
        ? {
            x: world.p.x + Math.cos(/** @type {number} */ (input.aim)) * 1000,
            y: world.p.y + Math.sin(/** @type {number} */ (input.aim)) * 1000,
          }
        : null);
    if (target) {
      mouse.active = true;
      mouse.sx = NaN;
      mouse.sy = NaN;
      mouse.x = target.x;
      mouse.y = target.y;
      mouse.down = !!input.fire;
    } else {
      mouse.active = false;
      mouse.down = false;
    }
    for (const c of input.tap || []) testTap(c);
  };

  // Every name that can hold simulation, presentation or UI state. A snapshot hashes each one separately,
  // so a mismatch names the first part that diverged.
  const TEST_PARTS = {
    sim: [
      'state',
      'p',
      'enemies',
      'bullets',
      'enemyBullets',
      'pickups',
      'hazards',
      'explosions',
      'boss',
      'flames',
      'shotLines',
      'sponsorGifts',
      'hostDeck',
      'circuit',
      'room',
      'W',
      'H',
      'BOUNDS',
      'uid',
      'geoPractice',
      'abandonedRides',
      'previousLives',
      'gChoiceSerial',
      'mapReturn',
      'mapSelection',
      'xLocal',
      'gRuntime',
      'tLocal',
      'rLocal',
      'hLocal',
      'arcadeLocal',
      'geo',
      'coop',
      'records',
      'dev',
      'adaptive',
      'roomEditor',
      'perkDeadline',
      'howReturn',
      'randomStreams.sim',
      'randomStreams.runSeed',
    ],
    fx: ['particles', 'floaters', 'decals'],
    view: ['view', 'cameraMotion', 'clock', 'menuUI', 'keys', 'mouse'],
  };
  // Per-player fields (coopPersonal: lives, wipes, perk, pull timers) are observed exactly once, with their
  // authoritative values: the current player's under 'state', every co-op player's under 'coop' (personalView),
  // and never on player objects. The view is the same whether they live on the run state or on the players, and
  // it ignores stale copies a player object may carry.
  /** @param {Player} q */
  const testPersonal = (q) => {
    const onState = Object.hasOwn(world.state, 'lives');
    return Object.fromEntries(coopPersonal.map((k) => [k, onState && q === world.p ? world.state[k] : q[k]]));
  };
  // Browser timer ids (setTimeout handles) are not game state: they count every timer the page ever made, so they
  // differ between the dev server and the build.
  const TEST_TIMER_KEYS = ['toastTimer', 'reconnectTimer', 'signalReconnectTimer'];
  /** @param {any} v */
  const testOmit = (v) => {
    if (v === world.p || coop.players.includes(v)) return coopPersonal;
    if (v === records) return TEST_TIMER_KEYS;
    if (Object.hasOwn(v, 'timeout') && [...coop.links.values()].includes(v)) return ['timeout'];
    return null;
  };
  /** @param {string} name */
  const testPartValue = (name) => {
    const value = testLookup(name);
    if (name === 'state')
      return {
        ...Object.fromEntries(Object.entries(value).filter(([k]) => !coopPersonal.includes(k))),
        ...testPersonal(world.p),
      };
    if (name === 'coop')
      return {
        ...Object.fromEntries(Object.entries(value).filter(([k]) => !TEST_TIMER_KEYS.includes(k))),
        personalView: value.players.map(testPersonal),
      };
    return value;
  };
  /** @param {string} name */
  const testPartHash = (name) => {
    try {
      return testHash(JSON.stringify(testCanon(testPartValue(name), name, testOmit)));
    } catch (error) {
      return `error:${/** @type {Error} */ (error).message}`;
    }
  };
  const testCanvasHash = () => {
    const data = new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
    let h = 2166136261;
    for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data[i], 16777619);
    return (h >>> 0).toString(16).padStart(8, '0') + `@${canvas.width}x${canvas.height}`;
  };
  const testUi = () => ({
    mode: document.body.dataset.mode || '',
    classes: document.body.className,
    overlays: [.../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.overlay,[role="dialog"]'))]
      .filter((e) => !e.hidden && !e.classList.contains('hidden') && getComputedStyle(e).display !== 'none')
      .map((e) => e.id)
      .join(' '),
    focus: document.activeElement?.id || document.activeElement?.nodeName || '',
    text: testHash(document.body.innerText),
  });

  // Enter any room as a normal (non-dev) run would arrive there: earlier route rooms cleared, perk chosen,
  // no entrance cutscene. Uses only existing game functions.
  /** @type {(id: string, options?: { perk?: string, lives?: number, score?: number, weapon?: string, entry?: number, skipBriefing?: boolean, hero?: string }) => any} */
  const testStartRoom = (
    id,
    { perk = 'A', lives, score, weapon, entry, skipBriefing = true, hero = 'warrior' } = {},
  ) => {
    if ((!ROOMS[id] && !SECRETS[id]) || !devSessionAllowed()) throw new Error(`startRoom: unknown room ${id}`);
    roomEditorEndSession();
    if (dev.active) devDisable();
    world.geoPractice = false;
    menuUI.practice = null;
    clearInterval(pres.perkTimer);
    pres.perkTimer = 0;
    flightStart('test', { id, opts: { perk, lives, score, weapon, entry, skipBriefing, hero } });
    resetRun(false);
    setMode('play');
    world.p.perk = cleanStartingPerk(perk);
    world.p.pullCD = world.p.pullT = world.p.pullReadyT = 0;
    world.p.nukes = world.p.perk === 'A' ? 1 : 0;
    const parent = SECRETS[id]?.parent;
    const main = circuitMain(id);
    const before = main ? CIRCUIT_ROUTE.slice(0, CIRCUIT_ROUTE.indexOf(main)) : [];
    for (const r of before)
      Object.assign(roomRecord(r), { visited: true, cleared: true, gift: true, secretChecked: true });
    if (parent)
      Object.assign(roomRecord(parent), {
        visited: true,
        cleared: true,
        gift: true,
        secretChecked: true,
        secretUnlocked: true,
      });
    const trail = [...before, ...(parent && !before.includes(parent) ? [parent] : [])];
    world.circuit.roomsCleared = trail.length;
    world.circuit.current = trail.at(-1) || 'money';
    if (lives != null) world.p.lives = lives;
    if (score != null) {
      world.state.score = score;
      world.state.extraAt = (Math.floor(score / EXTRA_LIFE_SCORE) + 1) * EXTRA_LIFE_SCORE;
    }
    if (weapon) resetWeaponInventory(weapon);
    enterCircuitRoom(id, entry ?? (id === 'money' ? 3 : parent ? 1 : 2));
    world.circuit.path = [...trail, id];
    world.circuit.edges = world.circuit.path.slice(1).map((r, i) => [world.circuit.path[i], r]);
    world.state.arcadeInputLock = 0;
    setOverlay(null);
    clearInputs();
    updateHUD(true);
    if (skipBriefing) arcadeDismissRules();
    if (world.state.gClassChoice?.active && hero) gChoiceSelect(hero);
  };

  // Replays a flight recording (src/dev/flight-recorder.js) in this page: same settings, seed and start,
  // the recorded input for every step, events before the step they preceded, the recorded controller buttons.
  // Call after one warm-up frame (the first frame after load runs no step). Returns the replay's gameplay checks.
  /**
   * A stand-in controller: only the fields the game reads from a real one.
   * @typedef {{ connected: boolean; index: number; axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[] }} ReplayPad
   */
  /** @param {FlightRecording} rec */
  const testReplay = (rec) => {
    settings.fx = rec.settings.fx;
    settings.touchAuto = rec.settings.touchAuto;
    touch.used = rec.settings.touchUsed;
    dev.values = { ...Object.fromEntries(Object.values(DEV_SCHEMA).map((f) => [f.key, f.value])), ...rec.settings.dev };
    /** @type {ReplayPad | null} */
    let pad = null;
    navigator.getGamepads = () => [/** @type {Gamepad | null} */ (pad)];
    /** @type {FlightReplay} */
    const r = { rec, inputIndex: 0, inputUsed: 0, step: 0, checks: [] };
    flight.replaying = r;
    flight.forcedSeed = rec.seed;
    const st = rec.start;
    if (st.kind === 'normal') startGame();
    else if (st.kind === 'dev') devStart(st.id, null, st.all);
    else if (st.kind === 'geometry') beginGeometryPractice();
    else if (st.kind === 'editor') roomEditorRun(st.plan, st.watch, st.paused);
    else if (st.kind === 'test') testStartRoom(st.id, st.opts);
    else throw new Error('replay: unknown start ' + st.kind);
    const steps = rec.steps ?? rec.checks.at(-1)?.s ?? 0;
    let ei = 0;
    let pi = 0;
    for (let k = 0; k < steps; k++) {
      while (pi < rec.pads.length && rec.pads[pi].s <= k) {
        const q = rec.pads[pi++];
        pad =
          q.b || q.a.some(Boolean)
            ? {
                connected: true,
                index: 0,
                axes: q.a,
                buttons: Array.from({ length: 17 }, (_, i) => ({
                  pressed: !!(q.b & (1 << i)),
                  value: q.b & (1 << i) ? 1 : 0,
                })),
              }
            : null;
      }
      while (ei < rec.events.length && rec.events[ei].s <= k) {
        const e = rec.events[ei++];
        const el = (e.id && document.getElementById(e.id)) || canvas;
        if (e.type === 'autoPerk') finishPerkSelection('A');
        else if (e.type === 'click') el.click();
        else if (e.type === 'keydown' || e.type === 'keyup')
          el.dispatchEvent(
            new KeyboardEvent(e.type, { code: e.code, key: e.key, bubbles: true, cancelable: true, composed: true }),
          );
        else if (e.type === 'input' || e.type === 'change') {
          if ('value' in e) el.value = e.value;
          if ('checked' in e) el.checked = e.checked;
          el.dispatchEvent(new Event(e.type, { bubbles: true }));
        }
      }
      window.__env.frame();
    }
    flight.replaying = null;
    return { checks: r.checks, final: gameplayHash() };
  };

  window.__bmbp = {
    replay: testReplay,
    startRoom: testStartRoom,
    get: testLookup,
    set: testAssign,
    call: (/** @type {string} */ testName, /** @type {any[]} */ ...args) => testLookup(testName)(...args),
    canon: (/** @type {string} */ testName) => testCanon(testPartValue(testName), testName, testOmit),
    hash: testHash,
    setInput: testSetInput,
    tap: testTap,
    parts: TEST_PARTS,
    // One snapshot: a hash per part plus a readable summary. `canvas` hashes the pixels (render regressions).
    snapshot({ pixels = true } = {}) {
      /** @type {Record<string, string>} */
      const parts = {};
      for (const group of Object.values(TEST_PARTS)) for (const name of group) parts[name] = testPartHash(name);
      parts.ui = testHash(JSON.stringify(testUi()));
      if (pixels) parts.canvas = testCanvasHash();
      return {
        parts,
        summary: {
          mode: world.state.mode,
          phase: world.state.phase,
          room: world.circuit?.current ?? null,
          t: Math.round(world.state.t * 1000) / 1000,
          score: world.state.score,
          lives: world.p.lives,
          enemies: world.enemies.length,
          bullets: world.bullets.length,
          x: Math.round(world.p.x * 100) / 100,
          y: Math.round(world.p.y * 100) / 100,
          ui: testUi(),
        },
      };
    },
  };
}
