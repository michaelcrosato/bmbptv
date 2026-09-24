import {describe, expect, it} from 'vitest';
import {saveJsonFile} from './file-save.ts';

// A page with just what saving touches: the share sheet (when given) and a body that takes the download link.
function fakeWin(share?: (data: ShareData) => Promise<void>) {
  const log: string[] = [], timers: number[] = [];
  const link = {href: '', download: '', hidden: false, click: () => log.push(`download ${link.download}`),
    remove: () => log.push('removed')};
  const win = {
    navigator: share ? {canShare: (d: ShareData) => !!d.files?.length, share} : {},
    document: {createElement: () => link, body: {append: () => log.push('added')}},
    setTimeout: (_fn: () => void, ms: number) => { timers.push(ms); return 1; },
  };
  return {win: win as unknown as Window, log, timers, link};
}

describe('saving a file', () => {
  it('downloads through a hidden link, kept valid for a minute', async () => {
    const {win, log, timers, link} = fakeWin();
    expect(await saveJsonFile(win, 'a.json', '{}', true)).toBe('saved');
    expect(log).toEqual(['added', 'download a.json', 'removed']);
    expect(link.hidden).toBe(true);
    expect(timers).toEqual([60_000]);
  });

  it('uses the share sheet on a touch screen that can share files', async () => {
    const shared: string[] = [];
    const {win, log} = fakeWin(d => { shared.push(d.files?.[0]?.name ?? ''); return Promise.resolve(); });
    expect(await saveJsonFile(win, 'b.json', '{}', true)).toBe('saved');
    expect(shared).toEqual(['b.json']);
    expect(log).toEqual([]);
  });

  it('downloads with a mouse, even where sharing works', async () => {
    const {win, log} = fakeWin(() => Promise.reject(new Error('not used')));
    expect(await saveJsonFile(win, 'c.json', '{}', false)).toBe('saved');
    expect(log).toContain('download c.json');
  });

  it('stops when the player closes the share sheet, and downloads when sharing fails', async () => {
    const closed = fakeWin(() => Promise.reject(new DOMException('closed', 'AbortError')));
    expect(await saveJsonFile(closed.win, 'd.json', '{}', true)).toBe('cancelled');
    expect(closed.log).toEqual([]);
    const refused = fakeWin(() => Promise.reject(new DOMException('no', 'NotAllowedError')));
    expect(await saveJsonFile(refused.win, 'e.json', '{}', true)).toBe('saved');
    expect(refused.log).toContain('download e.json');
  });
});
