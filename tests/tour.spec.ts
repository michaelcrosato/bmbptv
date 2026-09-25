// Every plug-in room and the route start and survive 15 seconds of bot play without a page error.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  rooms(): string[]; bot(on: boolean): void; steps(n: number): void; startRoute(perk?: string): void;
  startPractice(room: string): void; summary(): {room: string; tick: number; ended: boolean} | null;
}
const api = (page: Page) => page.evaluate(() => Object.keys((window as unknown as {__bmbp: Api}).__bmbp));

async function play(page: Page, start: string, arg: string): Promise<{room: string; tick: number}> {
  return page.evaluate(([how, id]) => {
    const t = (window as unknown as {__bmbp: Api}).__bmbp;
    if (how === 'route') t.startRoute('deepPockets'); else t.startPractice(id as string);
    t.bot(true);
    t.steps(900);
    const s = t.summary();
    return {room: s?.room ?? '', tick: s?.tick ?? 0};
  }, [start, arg]);
}

test('the route survives bot play', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  expect(await api(page)).toContain('bot');
  const s = await play(page, 'route', '');
  expect(s.tick).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('every plug-in room survives bot play', async ({page}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const rooms = await page.evaluate(() => (window as unknown as {__bmbp: Api}).__bmbp.rooms());
  for (const id of rooms.filter(r => r !== 'house')) {
    const s = await play(page, 'practice', id);
    expect(s.room, `practice ${id}`).toBe(id);
    expect(errors, `errors in ${id}`).toEqual([]);
  }
});
