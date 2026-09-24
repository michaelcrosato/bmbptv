import {describe, expect, it} from 'vitest';
import {PIXEL_FONT} from '../../content/content-api.ts';
import {BODY_ROWS, ICON_ART, PRIZE_PALETTE, PRIZE_ROWS, PRIZE_TYPES, SEAT_JACKETS, SHOW_HOST_PALETTE, SHOW_HOST_ROWS,
  STRIDE_LEGS, UNIT_PALETTES} from './sprite-rows.data.ts';

const inks = (rows: readonly string[]) => new Set(rows.join('').replace(/\./g, ''));

describe('sprite data', () => {
  it('keeps the 16 x 18 body and its four-row stride frame', () => {
    expect(BODY_ROWS).toHaveLength(18);
    for (const row of BODY_ROWS) expect(row).toHaveLength(16);
    expect(STRIDE_LEGS).toHaveLength(4);
    for (const row of STRIDE_LEGS) expect(row.length).toBeLessThanOrEqual(16);
  });

  it('gives every unit palette a colour for every body pixel', () => {
    const needed = inks([...BODY_ROWS, ...STRIDE_LEGS]);
    const kinds = ['grunt', 'gunner', 'player', 'runner', 'zbrute', 'zombie', 'zrunner'];
    expect(Object.keys(UNIT_PALETTES).sort()).toEqual(kinds);
    for (const pal of Object.values(UNIT_PALETTES)) for (const key of needed) expect(pal[key], key).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('recolours only the jacket for co-op seats', () => {
    expect(SEAT_JACKETS).toHaveLength(4);
    expect(SEAT_JACKETS[0]).toEqual({});
    for (const jacket of SEAT_JACKETS) for (const key of Object.keys(jacket)) expect('ACcL').toContain(key);
  });

  it('draws every icon and prize from its own palette, prizes within one 16 x 16 cell', () => {
    for (const art of Object.values(ICON_ART)) for (const key of inks(art.rows)) expect(art.pal[key]).toBeDefined();
    for (const rows of Object.values(PRIZE_ROWS)) {
      expect(rows.length).toBeLessThanOrEqual(16);
      for (const row of rows) expect(row.length).toBeLessThanOrEqual(16);
      for (const key of inks(rows)) expect(PRIZE_PALETTE[key]).toBeDefined();
    }
    for (const type of PRIZE_TYPES) expect(ICON_ART[type] ?? PRIZE_ROWS[type], type).toBeDefined();
  });

  it('paints the title host from its palette', () => {
    for (const key of inks(SHOW_HOST_ROWS)) expect(SHOW_HOST_PALETTE[key]).toBeDefined();
  });

  it('only writes canvas labels the pixel font can show', () => {
    const labels = ['BOARD', 'P4 / YOU', 'NEXT ON BMBP', 'CASH OUT', 'TIER 5', '+1.5S', '+15%', 'AUTO 9', 'INVULN',
      'ROOM TEST / SCORES NOT SAVED', 'PHASE 2/3', 'SECRET', 'EXIT', 'GIFT', 'WIPE', 'ROCKET', 'MINIGUN', '12S', '!'];
    for (const label of labels) for (const ch of label.replace(/ /g, '')) expect(PIXEL_FONT[ch], `${label}: ${ch}`).toBeDefined();
  });
});
