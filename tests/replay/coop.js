// Co-op loopback: host and guests are separate pages in one browser. Each page's signaling WebSocket is a fake
// that queues outgoing frames; the test routes them between pages once per frame (private-relay mode, so all
// game traffic rides the signaling socket). Every page steps one frame at a time, in a fixed order.
import { installReplayEnv } from './env.js';
import { installBots } from './bot.js';

export function installCoopNet() {
  window.BMBP_NETWORK_DEFAULTS = { signal: 'ws://loopback.invalid/relay', relay: true };
  const outbox = [];
  let socket = null;
  class LoopbackSocket {
    constructor(url) {
      this.id = new URL(url).searchParams.get('id');
      this.readyState = 1;
      this.bufferedAmount = 0;
      this.onmessage = this.onerror = this.onclose = null;
      socket = this;
      outbox.push({ k: 'connect', id: this.id });
    }
    send(data) {
      if (this.readyState !== 1) throw Error('closed');
      outbox.push({ k: 'send', from: this.id, data });
    }
    close() {
      if (this.readyState === 3) return;
      this.readyState = 3;
      outbox.push({ k: 'close', id: this.id });
    }
  }
  window.WebSocket = LoopbackSocket;
  window.__relay = {
    drain: () => outbox.splice(0),
    deliver(list) {
      for (const m of list) if (socket?.readyState === 1) socket.onmessage?.({ data: JSON.stringify(m) });
    },
  };
}

// Converts the solo bot's key/aim input into the command a guest sends ({mx, my, angle, firing}).
export function installCoopBots() {
  window.__coopGuestInput = (k, B) => {
    const input = window.__bots.hunter(k, B);
    const p = B.get('p');
    const hold = new Set(input.hold || []);
    let mx = (hold.has('KeyD') ? 1 : 0) - (hold.has('KeyA') ? 1 : 0);
    let my = (hold.has('KeyS') ? 1 : 0) - (hold.has('KeyW') ? 1 : 0);
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    const angle = input.aimAt ? Math.atan2(input.aimAt.y - p.y, input.aimAt.x - p.x) : p.aim;
    return { mx, my, angle, firing: !!input.fire };
  };
}

// WHY: one browser context per player, so no page is a background tab (those get throttled) and records'
// storage events can't cross between players.
export async function openCoopPages(browser, baseURL, count, seed) {
  const contexts = [];
  const pages = [];
  for (let i = 0; i < count; i++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, baseURL });
    contexts.push(context);
    const page = await context.newPage();
    page.__errors = [];
    page.on('pageerror', (e) => page.__errors.push(`page ${i} pageerror: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && page.__errors.push(`page ${i} console.error: ${m.text()}`));
    await page.addInitScript(installReplayEnv, { seed: seed + i * 7919 });
    await page.addInitScript(installBots);
    await page.addInitScript(installCoopBots);
    await page.addInitScript(installCoopNet);
    if (process.env.BMBP_TRACE_P) await page.addInitScript(() => (window.__traceP = true));
    await page.goto('/');
    await page.waitForFunction(() => window.__bmbp && window.__env && window.__relay);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    pages.push(page);
  }
  return { close: () => Promise.all(contexts.map((c) => c.close())), pages };
}

// The relay: routes frames between pages. Delivery happens at the start of the receiver's next frame.
export function makeRelay(pages) {
  const ids = new Map();
  const inbox = pages.map(() => []);
  const wire = [];
  return {
    wire,
    route(fromIndex, items) {
      for (const it of items) {
        if (it.k === 'connect') {
          if (ids.has(it.id)) inbox[fromIndex].push({ type: 'ID-TAKEN' });
          else {
            ids.set(it.id, fromIndex);
            inbox[fromIndex].push({ type: 'OPEN' });
          }
        } else if (it.k === 'close') ids.delete(it.id);
        else {
          const m = JSON.parse(it.data);
          if (m.type === 'HEARTBEAT') continue;
          if (m.type !== 'RELAY') throw Error(`unexpected signaling frame ${m.type}`);
          const dst = ids.get(m.dst);
          if (dst === undefined) {
            inbox[fromIndex].push({ type: 'EXPIRE' });
            continue;
          }
          wire.push(m.payload.t);
          inbox[dst].push({ type: 'RELAY', src: it.from, payload: m.payload });
        }
      }
    },
    take: (i) => inbox[i].splice(0),
  };
}

// One lockstep frame for every page, in page order: deliver pending frames, run `during`, set input, step, drain.
export async function stepAll(pages, relay, k, { during, snapshot = false, pixels = false } = {}) {
  const snaps = [];
  for (let i = 0; i < pages.length; i++) {
    const result = await pages[i].evaluate(
      async ({ inbox, k, i, during, snapshot, pixels }) => {
        const B = window.__bmbp;
        window.__relay.deliver(inbox);
        // Let the game's async connection steps (awaits on the socket promise) run before the frame.
        for (let n = 0; n < 8; n++) await Promise.resolve();
        if (during) (0, eval)(`(${during})`)(k, B, i);
        const coop = B.get('coop');
        const idle = window.__coopArgs?.idle;
        if (coop.running && coop.role === 'client')
          coop.testInput = idle ? { mx: 0, my: 0, angle: 0, firing: false } : window.__coopGuestInput(k, B);
        else if (coop.running) B.setInput(idle ? {} : window.__bots.hunter(k, B));
        window.__env.frame();
        for (let n = 0; n < 8; n++) await Promise.resolve();
        return { out: window.__relay.drain(), snap: snapshot ? B.snapshot({ pixels }) : null };
      },
      { inbox: relay.take(i), k, i, during: during ? during.toString() : null, snapshot, pixels },
    );
    relay.route(i, result.out);
    if (snapshot) snaps.push(result.snap);
  }
  return snaps;
}

// Lobby script, run in every page before each frame: everyone opens the lobby, the host hosts, guests join in
// page order with the host's code, get ready, and the host starts. `room` then moves the whole team (host side).
export const lobby = (k, B, i) => {
  const click = (id) => document.getElementById(id)?.click();
  const a = window.__coopArgs;
  if (k === 1) click('coopOpen');
  if (k === 3 && i === 0) click('coopHost');
  if (i > 0 && k === 8 + i * 4) {
    document.getElementById('coopCode').value = window.__hostCode;
    click('coopJoin');
  }
  if (i > 0 && k === 40) click('coopReady');
  if (i === 0 && k === 60) click('coopStart');
  if (i === 0 && a.room && k === 70) B.call('enterCircuitRoom', a.room, 2);
  if (i === 0 && a.score && k === 75) B.get('state').score = a.score;
  if (a.taps?.[k]?.[i]) for (const code of a.taps[k][i]) B.tap(code);
  if (a.clicks?.[k]?.[i]) for (const id of a.clicks[k][i]) click(id);
  // Team wipe: the host continues the first time the run ends, then returns the team to the lobby.
  if (a.wipe && i === 0 && B.get('state').mode === 'end') {
    window.__ends = (window.__ends || 0) + 1;
    if (window.__ends === 30) click('continueBtn');
    if (window.__ends === 90) click('againBtn');
  }
};


// Starts a co-op session through the lobby and returns helpers to step it. args go to window.__coopArgs.
export async function startCoop(browser, baseURL, { players = 2, seed = 500, args = {} } = {}) {
  const { close, pages } = await openCoopPages(browser, baseURL, players, seed);
  for (const page of pages) await page.evaluate((a) => (window.__coopArgs = a), args);
  const relay = makeRelay(pages);
  let k = 0;
  const stepTo = async (target) => {
    while (k < target) {
      k++;
      if (k === 6) {
        const code = await pages[0].evaluate(() => window.__bmbp.get('coop').code);
        for (const page of pages.slice(1)) await page.evaluate((c) => (window.__hostCode = c), code);
      }
      await stepAll(pages, relay, k, { during: lobby });
    }
  };
  return { pages, relay, stepTo, close, errors: () => pages.flatMap((p) => p.__errors) };
}
