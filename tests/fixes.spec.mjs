// Hostile-input tests for two fixes: a co-op host must not be able to put markup into a guest's page, and one
// unreadable saved room must not cost the rest of the room library. The tests reach game internals through a small
// test API spliced in at /*TEST_HOOK*/ while the page loads; the shipped file is unchanged.
import {test, expect} from '@playwright/test';

const HOOK = `window.__t={get coop(){return coop},get state(){return state},get roomEditor(){return roomEditor},
 player:()=>p,snapshot:()=>coopSnapshot(true),receive:m=>coopReceiveState(m),message:(link,m)=>coopMessage(link,m),
 hud:()=>updateHUD(true),boosts:()=>refreshBoostPanel(),blueprint:id=>roomEditorClone(ROOM_BLUEPRINTS[id]),
 saveRoom:draft=>{roomEditor.draft=draft;return roomEditorSave();}};`;
const INJECTED = '<i id="injected"></i>';

async function openGame(page) {
  await page.route('**/js/game.js', async route => {
    const response = await route.fetch();
    await route.fulfill({response, body: (await response.text()).replace('/*TEST_HOOK*/', HOOK)});
  });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => Boolean(window.__t))).toBe(true);
}

test.describe('a co-op host cannot inject markup into a guest', () => {
  test.beforeEach(async ({page}) => {
    await openGame(page);
    await page.locator('#showEnter').click();
    await page.locator('#startBtn').click();
    await page.keyboard.press('KeyA');
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'play');
    // Record one real host snapshot of this run, then become a guest (through the host's start message) that
    // receives variations of it.
    await page.evaluate(() => {
      const t = window.__t, c = t.coop;
      c.role = 'host'; c.running = true; c.myId = 0;
      const host = {...t.player(), pid: 0, name: 'HOST', connected: true};
      c.players = [host];
      window.__snapshot = JSON.parse(t.snapshot());
      c.role = 'client'; c.players = [host]; c.hostLink = window.__link = {accepted: true};
      t.message(__link, {t: 'start', epoch: window.__snapshot.epoch});
      window.__deliver = change => {
        const msg = structuredClone(window.__snapshot);
        change(msg);
        c.lastSnapshot = 0; c._remoteMotion = null;
        t.receive(msg); t.hud(); t.boosts();
      };
    });
  });

  test('through the round number', async ({page}) => {
    await page.evaluate(() => __deliver(msg => { msg.world.round = 3; }));
    await expect(page.locator('#round')).toHaveText(/^04/);
    await page.evaluate(html => __deliver(msg => { msg.world.round = html; }), INJECTED);
    await expect(page.locator('#injected')).toHaveCount(0);
  });

  test('through a player number', async ({page}) => {
    await page.evaluate(() => __deliver(msg => { msg.players.push({...msg.players[0], pid: 1, name: 'GUEST'}); }));
    await expect(page.locator('#coopTeam')).toContainText('P2');
    await page.evaluate(html => __deliver(msg => { msg.players.push({...msg.players[0], pid: html, name: 'GUEST'}); }), INJECTED);
    await expect(page.locator('#injected')).toHaveCount(0);
  });

  test('through a player number in the lobby', async ({page}) => {
    const lobby = (pid, epoch) => page.evaluate(([pid, epoch]) => {
      __t.message(__link, {t: 'lobby', running: false, players: [{pid: 0, name: 'HOST', connected: true, perk: 'A'}, {pid, name: 'GUEST', connected: true, perk: 'A'}]});
      __t.message(__link, {t: 'start', epoch});
      __t.hud();
    }, [pid, epoch]);
    await lobby(1, 101);
    await expect(page.locator('#coopTeam')).toContainText('P2');
    await lobby(INJECTED, 102);
    await expect(page.locator('#injected')).toHaveCount(0);
  });

  test("through the guest's vehicle", async ({page}) => {
    const vehicle = hp => ({type: 'jeep', hp, maxHp: 7, ttl: 30, entryInvulnT: 0, entryInvulnMax: 1.5});
    await page.evaluate(v => __deliver(msg => { msg.players[0].vehicle = v; }), vehicle(1));
    await expect(page.locator('#runBoosts')).toContainText('1 armor hit left');
    await page.evaluate(v => __deliver(msg => { msg.players[0].vehicle = v; }), vehicle(INJECTED));
    await expect(page.locator('#injected')).toHaveCount(0);
  });
});

test.describe('the room library survives a saved room it cannot read', () => {
  const KEY = 'bmbp-room-editor-v1';
  const stored = page => page.evaluate(key => localStorage.getItem(key), KEY);

  test('good rooms load, and saving keeps every stored room', async ({page}) => {
    await openGame(page);
    const saved = await page.evaluate(() => { const d = __t.blueprint('money'); d.id = 'room-keep'; d.name = 'KEEP ME'; return __t.saveRoom(d); });
    expect(saved).toBe(true);
    const good = JSON.parse(await stored(page)).rooms[0];
    const clash = {...good, id: 'money', name: 'CLASHES WITH A GAME ROOM'}, junk = {nonsense: true};
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify({version: 2, rooms: [good, clash, junk]})]);
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(window.__t))).toBe(true);
    expect(await page.evaluate(() => __t.roomEditor.rooms.map(r => r.id))).toEqual(['room-keep']);
    expect(await page.evaluate(() => { const d = __t.blueprint('money'); d.id = 'room-new'; d.name = 'NEW ROOM'; return __t.saveRoom(d); })).toBe(true);
    const rooms = JSON.parse(await stored(page)).rooms;
    expect(rooms.map(r => r.id).sort()).toEqual(['money', 'room-keep', 'room-new', undefined].sort());
    expect(rooms).toContainEqual(clash);
    expect(rooms).toContainEqual(junk);
  });

  test('a library it cannot read at all is never overwritten', async ({page}) => {
    await openGame(page);
    await page.evaluate(key => localStorage.setItem(key, 'not json{'), KEY);
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(window.__t))).toBe(true);
    expect(await page.evaluate(() => { const d = __t.blueprint('money'); d.id = 'room-new'; d.name = 'NEW ROOM'; return __t.saveRoom(d); })).toBe(false);
    expect(await stored(page)).toBe('not json{');
  });
});
