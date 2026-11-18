// Same-screen co-op (plan 6): two controllers join PLAY TOGETHER with Cross, the show starts with two players, each
// controller moves its own player, the second controller's Options pauses the show and runs the pause menu, a third
// controller with no seat does nothing until a seated one is unplugged, and the team is on the results and records.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  mode(): string; steps(n: number): void; world(): {players: {x: number; y: number; name: string}[]};
  ui: {score(n: number): void; endRun(won: boolean): void};
  contestants: {roster(): {slots: ({money: number} | null)[]}};
}
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;

interface FakePad { buttons: {pressed: boolean; value: number}[]; axes: number[]; connected: boolean }
type Win = {testPads: FakePad[]};

// Standard-mapping controllers: a DualSense at index 0, an Xbox pad at index 1 and another pad at index 2.
async function withPads(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = (index: number, id: string) => ({connected: true, index, id, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0], buttons: Array.from({length: 18}, () => ({pressed: false, touched: false, value: 0}))});
    const pads = [pad(0, 'DualSense Wireless Controller (Vendor: 054c Product: 0ce6)'),
      pad(1, 'Xbox Wireless Controller (Vendor: 045e Product: 0b13)'), pad(2, 'USB Gamepad')];
    (window as unknown as Win).testPads = pads;
    navigator.getGamepads = () => pads as unknown as Gamepad[];
  });
}
const BTN = {cross: 0, down: 13, right: 15, options: 9};
const hold = (page: Page, pad: number, button: number, on: boolean) => page.evaluate(([p, b, v]) => {
  (window as unknown as Win).testPads[p as number]!.buttons[b as number]!.pressed = !!v;
}, [pad, button, on]);
async function tap(page: Page, pad: number, button: number): Promise<void> {
  await hold(page, pad, button, true);
  await page.waitForTimeout(80);
  await hold(page, pad, button, false);
  await page.waitForTimeout(80);
}
const stick = (page: Page, pad: number, x: number, y: number) => page.evaluate(([p, ax, ay]) => {
  (window as unknown as Win).testPads[p as number]!.axes = [ax as number, ay as number, 0, 0];
}, [pad, x, y]);
// A controller joins with Cross. A pad is first seen on the frame after the screen opens, and a button it already
// holds then is not a press: on a slow machine the first tap can land there, so tap again until the seat shows it.
async function join(page: Page, pad: number, seat: number): Promise<void> {
  const device = page.locator(`#togetherDevice${seat}`);
  await expect(async () => {
    if (!(await device.isVisible())) await tap(page, pad, BTN.cross);
    await expect(device).toHaveText(`Controller ${pad + 1}`, {timeout: 500});
  }).toPass({timeout: 10_000});
}
const players = (page: Page) => api(page, t => t.world().players.map(p => ({x: p.x, y: p.y})));

test('two controllers join and play together: each moves its own player, the second pauses, a spare one takes over ' +
  'an unplugged one, and the team is on the results', async ({page}) => {
    await withPads(page);
    await page.goto('/');
    await page.locator('#togetherBtn').click();
    await expect(page.locator('#togetherHeading')).toBeVisible();
    await expect(page.locator('#togetherStart')).toBeDisabled();
    await join(page, 0, 0);                         // each controller's Cross seats it
    await join(page, 1, 1);
    await expect(page.locator('#togetherStart')).toBeEnabled();
    await tap(page, 0, BTN.cross);                  // a seated player's Cross starts the show
    await expect.poll(() => api(page, t => t.mode())).toBe('play');
    expect(await api(page, t => t.world().players.length)).toBe(2);
    await expect(page.locator('#teamStrip li')).toHaveCount(2);
    await api(page, t => t.steps(320));              // past the walk-on

    const a0 = await players(page);
    await stick(page, 0, 1, 0);                      // the first controller pushes right
    await expect.poll(async () => (await players(page))[0]!.x - a0[0]!.x).toBeGreaterThan(30);
    await stick(page, 0, 0, 0);
    const a1 = await players(page);
    expect(Math.hypot(a1[1]!.x - a0[1]!.x, a1[1]!.y - a0[1]!.y)).toBeLessThan(12); // the other player stayed
    await stick(page, 1, 0, -1);                     // the second controller pushes up
    await expect.poll(async () => a1[1]!.y - (await players(page))[1]!.y).toBeGreaterThan(30);
    await stick(page, 1, 0, 0);

    await tap(page, 1, BTN.options);                // the second player pauses
    await expect(page.locator('#pauseHeading')).toBeVisible();
    expect(await api(page, t => t.mode())).toBe('paused');
    await expect(page.locator('#pause .dlg-note, [data-screen="pause"] .dlg-note')).toContainText('P2');
    const focused = () => page.evaluate(() => document.activeElement?.id ?? '');
    const before = await focused();
    await tap(page, 0, BTN.down);                   // the first controller does not run this menu
    expect(await focused()).toBe(before);
    await tap(page, 1, BTN.down);                   // the second one does
    expect(await focused()).not.toBe(before);
    await tap(page, 1, BTN.options);                // Options again resumes
    await expect.poll(() => api(page, t => t.mode())).toBe('play');

    const b0 = await players(page);                  // the third controller has no seat: it does nothing
    await stick(page, 2, 1, 0);
    await tap(page, 2, BTN.options);
    expect(await api(page, t => t.mode())).toBe('play');
    const b1 = await players(page);
    for (const i of [0, 1]) expect(Math.hypot(b1[i]!.x - b0[i]!.x, b1[i]!.y - b0[i]!.y)).toBeLessThan(12);
    await stick(page, 2, 0, 0);
    await page.evaluate(() => { (window as unknown as Win).testPads[1]!.connected = false; }); // P2's unplugged
    await expect(page.locator('#teamStripLine')).toContainText('P2 lost their controller');
    await tap(page, 2, BTN.cross);                  // the third controller takes over P2
    await expect(page.locator('#teamStripLine')).not.toContainText('lost their controller');
    const b2 = await players(page);
    await stick(page, 2, 0, 1);
    await expect.poll(async () => (await players(page))[1]!.y - b2[1]!.y).toBeGreaterThan(30);
    await stick(page, 2, 0, 0);

    await api(page, t => { t.ui.score(5000); t.ui.endRun(true); });
    await expect(page.locator('#endTeam li')).toHaveCount(2);   // the results list the team
    await expect(page.locator('#endTeam')).toContainText('PLAYER 2');
    const teams = await page.evaluate(() => JSON.parse(localStorage.getItem('bmbp2-records') ?? '{}').data?.teams);
    expect(Object.values(teams ?? {})).toEqual([expect.objectContaining({seats: 2, score: 5000, won: true})]);
    await page.locator('#againBtn').click();         // Play again: back to PLAY TOGETHER, still seated
    await expect(page.locator('#togetherHeading')).toBeVisible();
    await expect(page.locator('#togetherDevice1')).toHaveText('Controller 3');
  });

// Two saved contestants, Bo selected in this tab.
async function withRoster(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (localStorage.getItem('bmbp2-contestants')) return;
    const c = (name: string, money: number) => ({name, money, earned: money, runs: 1, perks: [], equipped: [],
      cards: [], chosen: [], build: {levels: {}, tiers: {}, sliders: {}, solo: {}, guns: ['blaster']}});
    localStorage.setItem('bmbp2-contestants', JSON.stringify({v: 2, data: {slots: [c('ANN', 1200), c('BO', 0), null],
      selected: 1, veteran: {sliders: {}, equipped: [], chosen: []}}}));
  });
}

test('the keyboard and a controller pick saved contestants, the seats move up when one leaves, and both bank the show',
  async ({page}) => {
    await withPads(page);
    await withRoster(page);
    await page.goto('/');
    await page.locator('#togetherBtn').click();
    await expect(page.locator('#togetherHeading')).toBeVisible();
    await page.keyboard.press('Enter');               // the keyboard joins, as the contestant selected here
    await expect(page.locator('#togetherDevice0')).toHaveText('Keyboard and mouse');
    await expect(page.locator('#togetherName0')).toHaveText('BO');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#togetherName0')).toHaveText('Standard contestant');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#togetherName0')).toHaveText('ANN');
    await join(page, 0, 1);                         // the controller gets the first contestant nobody plays
    await expect(page.locator('#togetherName1')).toHaveText('BO');
    await tap(page, 0, BTN.right);                  // Ann is taken: the standard contestant, then Bo again
    await expect(page.locator('#togetherName1')).toHaveText('Standard contestant');
    await tap(page, 0, BTN.right);
    await expect(page.locator('#togetherName1')).toHaveText('BO');
    await page.keyboard.press('Escape');              // the keyboard player leaves; the controller moves up to P1
    await expect(page.locator('#togetherDevice0')).toHaveText('Controller 1');
    await expect(page.locator('#togetherStart')).toBeDisabled();
    await page.keyboard.press('Enter');               // and joins again as P2
    await expect(page.locator('#togetherName1')).toHaveText('ANN');
    await page.keyboard.press('Enter');               // Enter starts once two are in
    await expect.poll(() => api(page, t => t.mode())).toBe('play');
    expect(await api(page, t => t.world().players.map(p => p.name))).toEqual(['BO', 'ANN']);
    await api(page, t => { t.steps(320); t.ui.score(5000); t.ui.endRun(true); });
    await expect(page.locator('#endTeam li')).toHaveCount(2);
    await expect(page.locator('#endTeam li').first()).toContainText('Prize Money +$5,000');
    const money = await api(page, t => t.contestants.roster().slots.map(c => c?.money ?? -1));
    expect(money).toEqual([6200, 5000, -1]);          // each seated contestant banked the team's winnings
    await page.locator('#endHome').click();
    await page.locator('#togetherBtn').click();
    await page.keyboard.press('Escape');              // nobody seated: back to the title
    await expect(page.locator('#togetherHeading')).toHaveCount(0);
    await expect(page.locator('#startBtn')).toBeVisible();
  });
