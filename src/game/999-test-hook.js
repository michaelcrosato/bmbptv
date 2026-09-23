// TEST HOOK. Only exists under automation (navigator.webdriver) or with ?test=1; normal play never sees it.
// Looks bindings up by name at call time (direct eval), so it always reaches the value that is live right now.
// tests/replay/ drives the game through this: seeded randomness and a manual clock come from tests/replay/env.js.
if (navigator.webdriver || /[?&]test=1\b/.test(location.search)) {
  const testLookup = (testName) => eval(testName);
  const testAssign = (testName, testValue) => eval(`${testName} = testValue`);

  // Canonical, exact, order-independent serialization of live game data.
  // Shared references become {ref: path}; DOM/canvas/audio objects are reduced to a tag.
  const testCanon = (root, rootPath) => {
    const seen = new Map();
    const walk = (v, path) => {
      if (v === null || v === undefined) return v ?? null;
      const t = typeof v;
      if (t === 'number') return Number.isFinite(v) ? (Object.is(v, -0) ? '-0' : v) : String(v);
      if (t === 'string' || t === 'boolean') return v;
      if (t === 'bigint') return `${v}n`;
      if (t === 'function') return `fn:${v.name}`;
      if (t === 'symbol') return String(v);
      if (seen.has(v)) return { ref: seen.get(v) };
      seen.set(v, path);
      if (typeof Node !== 'undefined' && v instanceof Node) return `dom:${v.nodeName}#${v.id || ''}`;
      if (v instanceof CanvasRenderingContext2D || v instanceof ImageData || v instanceof ImageBitmap) return 'canvas';
      if (typeof OffscreenCanvas !== 'undefined' && v instanceof OffscreenCanvas) return 'canvas';
      if (typeof AudioNode !== 'undefined' && (v instanceof AudioNode || v instanceof BaseAudioContext || v instanceof AudioBuffer)) return 'audio';
      if (typeof WebSocket !== 'undefined' && v instanceof WebSocket) return 'websocket';
      if (typeof RTCPeerConnection !== 'undefined' && (v instanceof RTCPeerConnection || v instanceof RTCDataChannel)) return 'rtc';
      if (typeof AbortController !== 'undefined' && v instanceof AbortController) return 'abort';
      if (v instanceof Promise) return 'promise';
      if (ArrayBuffer.isView(v)) return { typed: v.constructor.name, values: Array.from(v, (x) => walk(x, path)) };
      if (Array.isArray(v)) return v.map((x, i) => walk(x, `${path}[${i}]`));
      if (v instanceof Map) return { map: [...v].map(([k, x], i) => [walk(k, `${path}.k${i}`), walk(x, `${path}.v${i}`)]) };
      if (v instanceof Set) return { set: [...v].map((x, i) => walk(x, `${path}.s${i}`)) };
      if (v instanceof Date) return { date: v.getTime() };
      const out = {};
      for (const k of Object.keys(v).sort()) out[k] = walk(v[k], `${path}.${k}`);
      return out;
    };
    return walk(root, rootPath);
  };

  // cyrb53: fast 53-bit string hash, printed as 14 hex digits.
  const testHash = (str) => {
    let h1 = 0xdeadbeef,
      h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
  };

  // Held inputs are written straight into what inputVector() reads, every step; edge actions go through the
  // real keydown listeners (dispatched on the canvas: some handlers call e.target.closest).
  const TEST_HELD = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyI', 'KeyJ', 'KeyK', 'KeyL']);
  const testTap = (code, key = code) => {
    for (const type of ['keydown', 'keyup'])
      canvas.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true, composed: true }));
  };
  const testSetInput = (input = {}) => {
    keys.clear();
    for (const c of input.hold || []) if (TEST_HELD.has(c)) keys.add(c);
    touch.move = null;
    touch.aim = null;
    const target = input.aimAt || (Number.isFinite(input.aim) ? { x: p.x + Math.cos(input.aim) * 1000, y: p.y + Math.sin(input.aim) * 1000 } : null);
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
    sim: ['state', 'p', 'enemies', 'bullets', 'enemyBullets', 'pickups', 'hazards', 'explosions', 'boss', 'flames', 'shotLines',
      'sponsorGifts', 'hostDeck', 'circuit', 'room', 'W', 'H', 'BOUNDS', 'uid', 'geoPractice', 'abandonedRides', 'previousLives',
      'gChoiceSerial', 'mapReturn', 'mapSelection', 'xLocal', 'gRuntime', 'tLocal', 'rLocal', 'hLocal', 'arcadeLocal', 'geo', 'coop',
      'records', 'dev', 'adaptive', 'roomEditor', 'perkDeadline', 'howReturn', 'randomStreams.sim', 'randomStreams.runSeed'],
    fx: ['particles', 'floaters', 'decals'],
    view: ['view', 'cameraMotion', 'clock', 'menuUI', 'keys', 'mouse'],
  };
  const testPartHash = (name) => {
    try {
      return testHash(JSON.stringify(testCanon(testLookup(name), name)));
    } catch (error) {
      return `error:${error.message}`;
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
    overlays: [...document.querySelectorAll('.overlay,[role="dialog"]')]
      .filter((e) => !e.hidden && !e.classList.contains('hidden') && getComputedStyle(e).display !== 'none')
      .map((e) => e.id)
      .join(' '),
    focus: document.activeElement?.id || document.activeElement?.nodeName || '',
    text: testHash(document.body.innerText),
  });

  // Enter any room as a normal (non-dev) run would arrive there: earlier route rooms cleared, perk chosen,
  // no entrance cutscene. Uses only existing game functions.
  const testStartRoom = (id, { perk = 'A', lives, score, weapon, entry, skipBriefing = true, hero = 'warrior' } = {}) => {
    if ((!ROOMS[id] && !SECRETS[id]) || !devSessionAllowed()) throw new Error(`startRoom: unknown room ${id}`);
    roomEditorEndSession();
    if (dev.active) devDisable();
    geoPractice = false;
    menuUI.practice = null;
    clearInterval(perkTimer);
    perkTimer = 0;
    resetRun(false);
    setMode('play');
    state.perk = cleanStartingPerk(perk);
    state.pullCD = state.pullT = state.pullReadyT = 0;
    state.nukes = state.perk === 'A' ? 1 : 0;
    const parent = SECRETS[id]?.parent;
    const main = circuitMain(id);
    const before = main ? CIRCUIT_ROUTE.slice(0, CIRCUIT_ROUTE.indexOf(main)) : [];
    for (const r of before) Object.assign(roomRecord(r), { visited: true, cleared: true, gift: true, secretChecked: true });
    if (parent) Object.assign(roomRecord(parent), { visited: true, cleared: true, gift: true, secretChecked: true, secretUnlocked: true });
    const trail = [...before, ...(parent && !before.includes(parent) ? [parent] : [])];
    circuit.roomsCleared = trail.length;
    circuit.current = trail.at(-1) || 'money';
    if (lives != null) state.lives = lives;
    if (score != null) {
      state.score = score;
      state.extraAt = (Math.floor(score / EXTRA_LIFE_SCORE) + 1) * EXTRA_LIFE_SCORE;
    }
    if (weapon) resetWeaponInventory(weapon);
    enterCircuitRoom(id, entry ?? (id === 'money' ? 3 : parent ? 1 : 2));
    circuit.path = [...trail, id];
    circuit.edges = circuit.path.slice(1).map((r, i) => [circuit.path[i], r]);
    state.arcadeInputLock = 0;
    setOverlay(null);
    clearInputs();
    updateHUD(true);
    if (skipBriefing) arcadeDismissRules();
    if (state.gClassChoice?.active && hero) gChoiceSelect(hero);
  };

  window.__bmbp = {
    startRoom: testStartRoom,
    get: testLookup,
    set: testAssign,
    call: (testName, ...args) => testLookup(testName)(...args),
    canon: (testName) => testCanon(testLookup(testName), testName),
    hash: testHash,
    setInput: testSetInput,
    tap: testTap,
    parts: TEST_PARTS,
    // One snapshot: a hash per part plus a readable summary. `canvas` hashes the pixels (render regressions).
    snapshot({ pixels = true } = {}) {
      const parts = {};
      for (const group of Object.values(TEST_PARTS)) for (const name of group) parts[name] = testPartHash(name);
      parts.ui = testHash(JSON.stringify(testUi()));
      if (pixels) parts.canvas = testCanvasHash();
      return {
        parts,
        summary: {
          mode: state.mode,
          phase: state.phase,
          room: circuit?.current ?? null,
          t: Math.round(state.t * 1000) / 1000,
          score: state.score,
          lives: state.lives,
          enemies: enemies.length,
          bullets: bullets.length,
          x: Math.round(p.x * 100) / 100,
          y: Math.round(p.y * 100) / 100,
          ui: testUi(),
        },
      };
    },
  };
}
