// Controllers and the DualSense (plan 5.x): Settings > Controller, button names that follow the pad's make, the map
// on Create and the touchpad, 52in1's Create + Options left alone, and the DualSense's extras through 52in1's
// window.AIHubSettings (a fake one here).
import {expect, test, type Page} from '@playwright/test';

interface Api { mode(): string; startRoute(perk?: string): void; steps(n: number): void; buttonName(a: string): string }
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;

interface FakePad { buttons: {pressed: boolean; value: number}[]; axes: number[] }
type Win = {testPad: FakePad; hubCalls: unknown[][]};

// A DualSense as Chrome sees it (18 buttons: 16 is PS, 17 the touchpad); with `hub`, also 52in1's settings holding it.
async function withDualSense(page: Page, hub = false): Promise<void> {
  await page.addInitScript(withHub => {
    const pad = {connected: true, index: 0, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0,
      id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
      buttons: Array.from({length: 18}, () => ({pressed: false, touched: false, value: 0}))};
    const w = window as unknown as Win & {AIHubSettings?: unknown};
    w.testPad = pad;
    w.hubCalls = [];
    navigator.getGamepads = () => [pad as unknown as Gamepad];
    if (!withHub) return;
    const dualsense = {connected: true, lightbar: true, triggers: true, motion: false, touchpad: true, speaker: false,
      aim: false, touches: [], light: (c: string | null) => w.hubCalls.push(['light', c]),
      trigger: (which: string, e: unknown) => w.hubCalls.push(['trigger', which, e])};
    w.AIHubSettings = Object.assign(new EventTarget(), {music: 1, effects: 1, vibration: 1, dualsense});
  }, hub);
}
const hold = (page: Page, i: number, on: boolean) =>
  page.evaluate(([b, v]) => { (window as unknown as Win).testPad.buttons[b as number]!.pressed = !!v; }, [i, on]);
const frames = (page: Page) => page.waitForTimeout(80);
const BTN = {cross: 0, create: 8, options: 9, touchpad: 17};

async function playing(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  await api(page, t => { t.startRoute('deepPockets'); t.steps(320); });
  await page.locator('#game').focus();
}

test('Settings > Controller: vibration, prompts and the DualSense rows, saved on this device', async ({page}) => {
  await page.goto('/');
  await page.locator('#titleSettings').click();
  await page.locator('#setControllerTab').click();
  await expect(page.locator('#set-vibration')).toBeChecked();
  await expect(page.locator('#setDualsenseNote')).toContainText('52in1');
  await page.locator('#set-vibration').uncheck();
  const prompts = page.locator('#set-buttonPrompts');
  await expect(prompts).toHaveText('AUTO');
  await prompts.click();
  await expect(prompts).toHaveText('PLAYSTATION');
  await prompts.click();
  await expect(prompts).toHaveText('XBOX');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bmbp2-settings') ?? '{}').data))
    .toMatchObject({vibration: false, buttonPrompts: 'xbox'});
});

test('with a DualSense in 52in1 the note says it is connected', async ({page}) => {
  await withDualSense(page, true);
  await page.goto('/');
  await page.locator('#titleSettings').click();
  await page.locator('#setControllerTab').click();
  await expect(page.locator('#setDualsenseNote')).toHaveText(/is connected/);
});

test('a DualSense: PlayStation names, Create and the touchpad open the map, Create + Options does nothing',
  async ({page}) => {
    await withDualSense(page);
    await playing(page);
    await hold(page, BTN.cross, true);                 // the pad is the device in use now
    await frames(page);
    await hold(page, BTN.cross, false);
    expect(await api(page, t => t.buttonName('confirm'))).toBe('✕');
    expect(await api(page, t => t.buttonName('room'))).toBe('△');
    await hold(page, BTN.create, true);                // 52in1's shortcut: Create held, then Options
    await frames(page);
    await hold(page, BTN.options, true);
    await frames(page);
    await hold(page, BTN.options, false);
    await hold(page, BTN.create, false);
    await frames(page);
    expect(await api(page, t => t.mode())).toBe('play');
    await hold(page, BTN.create, true);                // Create alone: the map when let go
    await frames(page);
    await expect(page.locator('#mapHeading')).toHaveCount(0);
    await hold(page, BTN.create, false);
    await expect(page.locator('#mapHeading')).toBeVisible();
    await page.keyboard.press('KeyQ');
    await expect(page.locator('#mapHeading')).toHaveCount(0);
    await page.locator('#game').focus();
    await hold(page, BTN.touchpad, true);              // the touchpad's press
    await expect(page.locator('#mapHeading')).toBeVisible();
    await hold(page, BTN.touchpad, false);
  });

test('in 52in1 the light bar and R2 follow play, and are given back on pause', async ({page}) => {
  await withDualSense(page, true);
  await playing(page);
  await page.waitForTimeout(200);
  const calls = () => page.evaluate(() => (window as unknown as Win).hubCalls);
  await expect.poll(async () => (await calls()).some(c => c[0] === 'light' && typeof c[1] === 'string')).toBe(true);
  await expect.poll(async () => (await calls()).some(c => c[0] === 'trigger' && c[1] === 'right' && c[2])).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await calls()).filter(c => c[0] === 'light').at(-1)?.[1]).toBeNull();
  expect((await calls()).filter(c => c[0] === 'trigger' && c[1] === 'right').at(-1)?.[2]).toBeNull();
});

test('a show played on the pad: the left stick moves, the right stick aims and fires, and the money comes in',
  async ({page}) => {
    await withDualSense(page);
    await playing(page);
    const me = () => page.evaluate(() => {
      const w = (window as unknown as {__bmbp: {world(): {players: {x: number; y: number}[]; team: {score: number}}}})
        .__bmbp.world();
      return {x: w.players[0]!.x, y: w.players[0]!.y, score: w.team.score};
    });
    const start = await me();
    const axes = (a: number[]) => page.evaluate(v => { (window as unknown as Win).testPad.axes = v; }, a);
    let turn = 0;
    await expect.poll(async () => {                    // circle-strafe and sweep the fire around the room
      const a = (turn++ * Math.PI) / 4;
      await axes([Math.cos(a) * 0.8, Math.sin(a) * 0.8, Math.cos(a * 3), Math.sin(a * 3)]);
      return (await me()).score;
    }, {timeout: 30_000, intervals: [400]}).toBeGreaterThan(start.score);
    const end = await me();
    expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeGreaterThan(10);
    expect(await api(page, t => t.mode())).toBe('play');
  });
