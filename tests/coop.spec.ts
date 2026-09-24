// Online co-op in two tabs of one browser, linked over BroadcastChannel (signaling address "local:"): host a room,
// join it by its code, ready up, start, move the guest, see it on the host, follow the host's pause, the team strip,
// reviving a downed teammate over the network, and a reload taking the same seat back.
import {expect, test, type Browser, type BrowserContext, type Page} from '@playwright/test';

interface Api {
  mode(): string;
  world(): {tick: number; players: {x: number; y: number; name: string; hp: number; connected: boolean}[]} | null;
  coop: {setHp(pid: number, hp: number): void; place(pid: number, x: number, y: number): void};
}
const api = (page: Page) => ({
  mode: () => page.evaluate(() => (window as unknown as {__bmbp: Api}).__bmbp.mode()),
  world: () => page.evaluate(() => (window as unknown as {__bmbp: Api}).__bmbp.world()),
  tick: () => page.evaluate(() => (window as unknown as {__bmbp: Api}).__bmbp.world()?.tick ?? 0),
  hp: () => page.evaluate(() => (window as unknown as {__bmbp: Api}).__bmbp.world()?.players.map(p => p.hp)),
});

async function openLobby(page: Page, name: string): Promise<void> {
  if (page.url() === 'about:blank') await page.goto('/');
  await page.locator('#coopOpen').click();
  await expect(page.locator('#coopName')).toBeVisible();
  await page.locator('#coopName').fill(name);
  await page.locator('#coopNetwork summary').click();
  await page.locator('#coopSignal').fill('local:');
}

interface Show { context: BrowserContext; host: Page; guest: Page; code: string; errors: string[] }

// Host "Hosty" and guest "Guesty" in one browser context, in a started show.
async function startShow(browser: Browser): Promise<Show> {
  const context = await browser.newContext();
  const host = await context.newPage(), guest = await context.newPage();
  const errors: string[] = [];
  for (const p of [host, guest]) p.on('pageerror', e => errors.push(e.message));
  await openLobby(host, 'Hosty');
  await host.locator('#coopHost').click();
  await expect(host.locator('#coopRoomCode')).toHaveText(/^[A-Z0-9]{8}$/);
  const code = (await host.locator('#coopRoomCode').textContent()) ?? '';
  await openLobby(guest, 'Guesty');
  await guest.locator('#coopCode').fill(code.toLowerCase());
  await guest.locator('#coopJoin').click();
  await expect(host.locator('#coopSeats')).toContainText('Guesty');
  await expect(guest.locator('#coopSeats')).toContainText('Hosty');
  // The guest lands on READY with the seats still in view: the lobby scrolls only as far as READY needs.
  await expect(guest.locator('#coopReady')).toBeInViewport();
  await expect(guest.locator('#coopSeats li').nth(1)).toBeInViewport();
  await expect(host.locator('#coopStart')).toBeDisabled();
  await guest.locator('#coopReady').click();
  await expect(host.locator('#coopStart')).toBeEnabled();
  await host.locator('#coopStart').click();
  await expect.poll(api(host).mode).toBe('play');
  await expect.poll(api(guest).mode).toBe('play');
  await expect.poll(async () => (await api(guest).world())?.players.length ?? 0).toBe(2);
  return {context, host, guest, code, errors};
}

test('two tabs play one show: join by code, ready, start, move, the team strip, pause', async ({browser}) => {
  const {context, host, guest, errors} = await startShow(browser);
  for (const p of [host, guest]) await expect(p.locator('#coopMates li')).toHaveText([/^P1 3♥ HP/, /^P2 3♥ HP/]);
  await expect(guest.locator('#coopMates li').nth(1)).toContainText('(you)');

  // Let the walk-on end, then walk the guest right and see it move on the host.
  await expect.poll(api(host).tick, {timeout: 15000}).toBeGreaterThan(400);
  const before = (await api(host).world())!.players[1]!.x;
  await guest.keyboard.down('KeyD');
  await guest.waitForTimeout(900);
  await guest.keyboard.up('KeyD');
  await expect.poll(async () => (await api(host).world())!.players[1]!.x - before).toBeGreaterThan(40);
  const [h, g] = [await api(host).world(), await api(guest).world()];
  expect(Math.abs(h!.tick - g!.tick)).toBeLessThan(60);
  expect(g!.players.map(p => p.name)).toEqual(['Hosty', 'Guesty']);

  // Only the host pauses the team: the guest waits, then plays on.
  await host.keyboard.press('Escape');
  await expect.poll(api(host).mode).not.toBe('play');
  await expect(guest.locator('#coopWaitHeading')).toHaveText('HOST PAUSED');
  expect(await api(guest).mode()).toBe('waiting');
  await host.locator('#resumeBtn').click();
  await expect.poll(api(guest).mode).toBe('play');
  expect(errors).toEqual([]);
  await context.close();
});

test('a guest\'s own menu stays in front while the host pauses; the waiting screen follows; only the host saves ' +
  'the replay', async ({browser}) => {
  const {context, host, guest, errors} = await startShow(browser);
  await guest.keyboard.press('Escape');
  await expect(guest.locator('#pauseHeading')).toHaveText('SETTINGS');
  await expect(guest.locator('#pauseReplay')).toHaveCount(0); // the host records the run, not the guest
  expect(await api(host).mode()).toBe('play');       // a guest's menu never holds the team
  await host.keyboard.press('Escape');
  await expect.poll(api(host).mode).toBe('paused');
  await expect(host.locator('#pauseReplay')).toBeVisible();
  await guest.waitForTimeout(400);
  await expect(guest.locator('#pauseHeading')).toBeVisible();
  await expect(guest.locator('#coopWaitHeading')).toHaveCount(0);
  await guest.locator('#resumeBtn').click();
  await expect(guest.locator('#coopWaitHeading')).toHaveText('HOST PAUSED');
  await host.locator('#resumeBtn').click();
  await expect.poll(api(guest).mode).toBe('play');
  await expect(guest.locator('#coopWaitHeading')).toHaveCount(0);
  expect(errors).toEqual([]);
  await context.close();
});

test('the host stands over the downed guest and revives them over the network', async ({browser}) => {
  const {context, host, guest, errors} = await startShow(browser);
  await expect.poll(api(host).tick, {timeout: 15000}).toBeGreaterThan(400);
  // Plenty of HP for the host, who stands still over the guest's body while enemies come.
  await host.evaluate(() => {
    const coop = (window as unknown as {__bmbp: Api}).__bmbp.coop;
    coop.setHp(0, 99);
    coop.setHp(1, 0);
  });
  await expect(host.locator('#coopMates li').nth(1)).toHaveText(/^P2 DOWN/);
  await expect(guest.locator('#coopReviveTitle')).toHaveText('YOU ARE DOWN');
  await host.evaluate(() => {
    const t = (window as unknown as {__bmbp: Api}).__bmbp, p = t.world()?.players[1];
    if (p) t.coop.place(0, p.x + 6, p.y);
  });
  await expect(guest.locator('#coopReviveTimer')).toHaveText(/^P1 IS REVIVING YOU: \d+%$/);
  await expect.poll(async () => (await api(host).hp())?.[1], {timeout: 15000}).toBe(2);
  await expect(guest.locator('#hudNotice')).toHaveText('P1 REVIVED P2');
  await expect(guest.locator('#coopRevivePanel')).toBeHidden();
  await expect(host.locator('#coopMates li').nth(1)).toHaveText(/^P2 2♥ HP/);
  expect(errors).toEqual([]);
  await context.close();
});

test('a guest who reloads mid-run takes the same seat back with the room code', async ({browser}) => {
  const {context, host, guest, code} = await startShow(browser);
  await guest.reload();                                  // the seat waits for this tab; the player is away at once
  await expect.poll(async () => (await api(host).world())!.players[1]!.connected).toBe(false);
  await openLobby(guest, 'Guesty');
  await expect(guest.locator('#coopCode')).toHaveValue(code);
  await guest.locator('#coopJoin').click();
  await expect.poll(api(guest).mode).toBe('play');
  await expect.poll(async () => (await api(guest).world())?.players.length ?? 0).toBe(2);
  expect((await api(host).world())!.players[1]).toMatchObject({name: 'Guesty', connected: true});
  await context.close();
});

test('a wrong room code says so', async ({page}) => {
  await openLobby(page, 'Solo');
  await page.locator('#coopCode').fill('ABC');
  await page.locator('#coopJoin').click();
  await expect(page.locator('#coopStatus')).toHaveText('Enter the eight-character room code from the host.');
});
