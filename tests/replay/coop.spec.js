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
  if (a.taps?.[k]?.[i]) for (const code of a.taps[k][i]) B.tap(code);
};

const COOP_SCENARIOS = [
  { name: 'coop-money-2p', tags: ['gate'], players: 2, seed: 500, steps: 1500 },
  { name: 'coop-paint-2p', players: 2, seed: 510, steps: 1200, room: 'paint' },
  { name: 'coop-halo-2p', players: 2, seed: 520, steps: 1200, room: 'halo' },
  { name: 'coop-gauntlet-2p', players: 2, seed: 530, steps: 1200, room: 'gauntlet', taps: { 120: { 1: ['Digit3'] } } },
  { name: 'coop-money-4p', players: 4, seed: 540, steps: 1200 },
];

for (const sc of COOP_SCENARIOS) {
  const tags = (sc.tags ?? []).map((t) => `@${t}`).join(' ');
  test(`coop ${sc.name} ${tags}`.trim(), async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    const { close, pages } = await openCoopPages(browser, baseURL, sc.players, sc.seed);
    for (const page of pages) await page.evaluate((a) => (window.__coopArgs = a), { room: sc.room, taps: sc.taps });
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
    expect(info.every((x) => x.running), JSON.stringify(info)).toBe(true);
    expect(info.slice(1).every((x) => x.lastSnapshot > 0 && x.role === 'client'), JSON.stringify(info)).toBe(true);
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
