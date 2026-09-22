import { test, expect } from '@playwright/test';
import { makeRelay, openCoopPages, stepAll } from './coop.js';
import { compareToGolden, readGolden, writeGolden } from './harness.js';

const BLESS = process.env.BMBP_BLESS === '1';

// Lobby script, run in every page before each frame: everyone opens the lobby, the host hosts, guests join in
// page order with the host's code, get ready, and the host starts. `room` then moves the whole team (host side).
const lobby = (k, B, i) => {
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

const COOP_SCENARIOS = [
  { name: 'coop-money-2p', tags: ['gate'], players: 2, seed: 500, steps: 1500 },
  { name: 'coop-paint-2p', players: 2, seed: 510, steps: 1200, room: 'paint' },
  { name: 'coop-halo-2p', players: 2, seed: 520, steps: 1200, room: 'halo' },
  { name: 'coop-gauntlet-2p', players: 2, seed: 530, steps: 1200, room: 'gauntlet', taps: { 120: { 1: ['Digit3'] } } },
  { name: 'coop-money-4p', players: 4, seed: 540, steps: 1200 },
  { name: 'coop-house-2p', players: 2, seed: 550, steps: 1500, room: 'house' },
  // Long enough to clear the Money Pit, take gifts and travel through a door together.
  { name: 'coop-doors-2p', players: 2, seed: 610, steps: 5400 },
  { name: 'coop-motor-2p', players: 2, seed: 560, steps: 2400, room: 'motor' },
  {
    name: 'coop-guest-actions-2p',
    players: 2,
    seed: 570,
    steps: 1500,
    taps: { 420: { 1: ['Space'] }, 600: { 0: ['Space'] }, 700: { 1: ['KeyE'] }, 900: { 1: ['KeyT'] }, 1000: { 1: ['Space'] } },
  },
  { name: 'coop-extra-life-2p', players: 2, seed: 580, steps: 1500, score: 247000 },
  {
    name: 'coop-menus-2p',
    players: 2,
    seed: 590,
    steps: 900,
    taps: { 400: { 1: ['KeyP'] }, 480: { 1: ['KeyP'] }, 520: { 1: ['KeyQ'] }, 560: { 1: ['KeyQ'] } },
    clicks: {
      420: { 1: ['pauseHowBtn'] },
      440: { 1: ['closeHowBtn'] },
      600: { 0: ['pauseBtn'] },
      620: { 0: ['pauseHowBtn'] },
      640: { 0: ['closeHowBtn'] },
      660: { 0: ['resumeBtn'] },
      700: { 0: ['openMap'] },
      740: { 0: ['mapClose'] },
    },
  },
  {
    name: 'coop-team-wipe-continue-2p',
    players: 2,
    seed: 600,
    steps: 3600,
    room: 'last',
    idle: true,
    wipe: true,
    endsInLobby: true,
  },
];

for (const sc of COOP_SCENARIOS) {
  const tags = (sc.tags ?? []).map((t) => `@${t}`).join(' ');
  test(`coop ${sc.name} ${tags}`.trim(), async ({ browser, baseURL }) => {
    test.setTimeout(600_000);
    const { close, pages } = await openCoopPages(browser, baseURL, sc.players, sc.seed);
    for (const page of pages)
      await page.evaluate((a) => (window.__coopArgs = a), { room: sc.room, taps: sc.taps, clicks: sc.clicks, score: sc.score, idle: sc.idle, wipe: sc.wipe });
    const relay = makeRelay(pages);
    const checkpoints = [];
    for (let k = 1; k <= sc.steps; k++) {
      if (k === 6) {
        const code = await pages[0].evaluate(() => window.__bmbp.get('coop').code);
        for (const page of pages.slice(1)) await page.evaluate((c) => (window.__hostCode = c), code);
      }
      const snapshot = k % 60 === 0;
      const snaps = await stepAll(pages, relay, k, { during: lobby, snapshot });
      if (snapshot) {
        const parts = {};
        snaps.forEach((s, i) => {
          for (const [name, h] of Object.entries(s.parts)) parts[`${i}.${name}`] = h;
        });
        checkpoints.push({ step: k, parts, summary: snaps.map((s) => s.summary) });
      }
    }
    const info = await Promise.all(pages.map((p) => p.evaluate(() => {
      const c = window.__bmbp.get('coop');
      return { role: c.role, running: c.running, myId: c.myId, lastSnapshot: c.lastSnapshot, players: c.players.length, packetBytes: c.packetBytes };
    })));
    const errors = pages.flatMap((p) => p.__errors);
    await close();
    // The loopback must really be playing co-op: everyone running, guests accepting snapshots, packets within budget.
    if (!sc.endsInLobby) expect(info.every((x) => x.running), JSON.stringify(info)).toBe(true);
    expect(info.slice(1).every((x) => x.lastSnapshot > 0), JSON.stringify(info)).toBe(true);
    expect(info[0].packetBytes).toBeLessThanOrEqual(62000);
    const result = { name: sc.name, seed: sc.seed, steps: sc.steps, every: 60, checkpoints, draws: 0, errors };
    if (BLESS) {
      expect(errors).toEqual([]);
      writeGolden(result);
      return;
    }
    const problem = compareToGolden(result, readGolden(sc.name));
    expect(problem, problem ?? '').toBeNull();
  });
}
