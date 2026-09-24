import {chromium} from '@playwright/test';
export const OUT = '/tmp/claude-1000/qa-rooms-c-verify';
export const URL = 'http://127.0.0.1:27208/';
export async function open(size = {width: 1280, height: 760}) {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport: size});
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForSelector('#startBtn', {state: 'visible'});
  return {browser, page, errors};
}
export const api = (page, fn, arg) => page.evaluate(`(${fn.toString()})(window.__bmbp, ${JSON.stringify(arg ?? null)})`);
export async function practice(page, room, loadout = '') {
  await api(page, (t, a) => t.startPractice(a[0], a[1]), [room, loadout]);
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
}
export const steps = (page, n) => api(page, (t, n) => t.steps(n), n);
export const shot = (page, name) => page.screenshot({path: `${OUT}/${name}.png`});
export const room = page => api(page, t => t.world().room);
export async function devTest(page, room) {
  await page.keyboard.press('F8');
  await page.waitForSelector('#dmPanel', {state: 'visible'});
  await page.locator('[data-tab="quick"]').click();
  await page.locator('#dev-f-test_room').selectOption(room);
  await page.locator('[data-foot="start"]').click();
  await page.waitForSelector('#dmPanel', {state: 'hidden'});
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
}
export async function devAct(page, id) {
  await page.keyboard.press('F8');
  await page.waitForSelector('#dmPanel', {state: 'visible'});
  await page.locator('[data-tab="quick"]').click();
  await page.locator(`[data-action="${id}"]`).first().click();
  await page.keyboard.press('Escape');
  await page.waitForSelector('#dmPanel', {state: 'hidden'});
  await page.waitForTimeout(100);
}
const KEYS = {up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD'};
export async function hold(page, dirs, n) {
  for (const d of dirs) await page.keyboard.down(KEYS[d]);
  await steps(page, n);
  for (const d of dirs) await page.keyboard.up(KEYS[d]);
}
export const world = page => api(page, t => t.world());
// Walk the local player toward (x, y) with WASD, a few steps at a time.
export async function walkTo(page, x, y, maxSteps = 900, tol = 6) {
  for (let i = 0; i < maxSteps; i += 4) {
    const w = await world(page), p = w.players[0];
    const dx = x - p.x, dy = y - p.y;
    if (Math.abs(dx) < tol && Math.abs(dy) < tol) return {x: p.x, y: p.y, ok: true, room: w.circuit.current};
    const dirs = [];
    if (dx > tol) dirs.push('right'); else if (dx < -tol) dirs.push('left');
    if (dy > tol) dirs.push('down'); else if (dy < -tol) dirs.push('up');
    await hold(page, dirs, 4);
  }
  const w = await world(page);
  return {x: w.players[0].x, y: w.players[0].y, ok: false, room: w.circuit.current};
}
