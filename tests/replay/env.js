// Browser init script for deterministic replays. Runs before any page script (page.addInitScript).
// Seeds Math.random, freezes wall-clock time, and replaces timers and requestAnimationFrame with a manual clock:
// nothing advances until the test calls __env.frame(), which moves time by one 60 Hz frame, fires due timers,
// then runs the pending animation-frame callbacks (the game's frame loop).
export function installReplayEnv({ seed, muted = true, frameMs = null }) {
  // mulberry32: tiny, fast, good enough for gameplay and fully reproducible.
  let s = seed >>> 0;
  let draws = 0;
  Math.random = function random() {
    draws++;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Separate stream for crypto (co-op ids, record UUIDs) so it never shifts Math.random's sequence.
  let c = (seed ^ 0x9e3779b9) >>> 0;
  const cryptoByte = () => {
    c = (c + 0x6d2b79f5) | 0;
    let t = Math.imul(c ^ (c >>> 15), 1 | c);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) & 255;
  };
  crypto.getRandomValues = (array) => {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    for (let i = 0; i < bytes.length; i++) bytes[i] = cryptoByte();
    return array;
  };
  crypto.randomUUID = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (cryptoByte() & 15).toString(16));
  Object.defineProperty(Document.prototype, 'hidden', { get: () => false, configurable: true });
  Object.defineProperty(Document.prototype, 'visibilityState', { get: () => 'visible', configurable: true });

  // WHY: 1000/60 plus a hair, so each frame's elapsed time is never rounded below the game's fixed STEP;
  // that guarantees exactly one simulation step per frame.
  const FRAME_MS = frameMs ?? 1000 / 60 + 1e-6;
  const EPOCH = Date.UTC(2026, 0, 15, 12, 0, 0);
  let now = 1000;
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...args) {
      if (args.length) super(...args);
      else super(EPOCH + now);
    }
    static now() {
      return EPOCH + Math.floor(now);
    }
  }
  globalThis.Date = FakeDate;
  performance.now = () => now;

  const timers = new Map();
  let nextId = 1;
  const addTimer = (fn, ms, args, repeat) => {
    const id = nextId++;
    const delay = Math.max(0, Number(ms) || 0);
    timers.set(id, { at: now + delay, seq: id, fn, args, every: repeat ? Math.max(1, delay) : 0 });
    return id;
  };
  window.setTimeout = (fn, ms, ...args) => addTimer(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => addTimer(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (id) => timers.delete(id);
  let rafs = [];
  window.requestAnimationFrame = (fn) => {
    const id = nextId++;
    rafs.push({ id, fn });
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    rafs = rafs.filter((r) => r.id !== id);
  };
  window.requestIdleCallback = (fn) => addTimer(() => fn({ didTimeout: false, timeRemaining: () => 0 }), 0, [], false);

  function runTimers() {
    for (;;) {
      let due = null;
      for (const [id, t] of timers) if (t.at <= now && (!due || t.at < due[1].at || (t.at === due[1].at && t.seq < due[1].seq))) due = [id, t];
      if (!due) return;
      const [id, t] = due;
      if (t.every) {
        t.at += t.every;
        t.seq = nextId++;
      } else timers.delete(id);
      if (typeof t.fn === 'function') t.fn(...t.args);
    }
  }

  // WHY: the output device's sample rate decides how many random draws the audio noise buffer makes.
  const RealAudioContext = window.AudioContext || window.webkitAudioContext;
  if (RealAudioContext) {
    window.AudioContext = window.webkitAudioContext = class extends RealAudioContext {
      constructor(options = {}) {
        super({ ...options, sampleRate: 48000 });
      }
    };
  }

  // WHY: a playing <audio> advances currentTime on the real clock, and co-op snapshots carry the music position.
  HTMLMediaElement.prototype.play = function play() {
    return Promise.resolve();
  };
  HTMLMediaElement.prototype.pause = function pause() {};
  Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [null, null, null, null], configurable: true });

  if (muted) {
    try {
      localStorage.setItem('bmbp-tv-v1', JSON.stringify({ muted: true, autoFullscreen: false, fx: true }));
    } catch {}
  }

  window.__env = {
    frame() {
      now += FRAME_MS;
      runTimers();
      const list = rafs;
      rafs = [];
      for (const r of list) r.fn(now);
    },
    advance(ms) {
      const end = now + ms;
      while (now + FRAME_MS <= end) this.frame();
    },
    now: () => now,
    draws: () => draws,
    pendingTimers: () => timers.size,
  };
}
