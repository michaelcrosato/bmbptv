import {describe, expect, it} from 'vitest';
import {spatialPick, type NavBox} from './menu-nav.ts';

const at = (x: number, y: number): NavBox => ({x, y, w: 100, h: 40});

describe('spatialPick', () => {
  const grid = [at(0, 0), at(120, 0), at(240, 0), at(0, 60), at(120, 60), at(240, 60)];

  it('moves to the nearest control in each direction', () => {
    const from = grid[4] as NavBox, others = grid.filter(b => b !== from);
    expect(others[spatialPick(from, others, 'up')]).toBe(grid[1]);
    expect(others[spatialPick(from, others, 'left')]).toBe(grid[3]);
    expect(others[spatialPick(from, others, 'right')]).toBe(grid[5]);
  });

  it('does not wrap at the edges', () => {
    const from = grid[0] as NavBox, others = grid.filter(b => b !== from);
    expect(spatialPick(from, others, 'up')).toBe(-1);
    expect(spatialPick(from, others, 'left')).toBe(-1);
  });

  it('prefers controls in line over closer ones off to the side', () => {
    const from = at(0, 0);
    const straight = at(0, 200), diagonal = at(150, 60);
    expect(spatialPick(from, [diagonal, straight], 'down')).toBe(1);
  });

  it('goes to the next row under a wide button before a small link further down', () => {
    // The title: Circuit map, then a row of four menu buttons, then the Developer tools link in the footer.
    const map = {x: 250, y: 585, w: 160, h: 45};
    const row = [{x: 30, y: 637, w: 135, h: 43}, {x: 180, y: 637, w: 135, h: 43}, {x: 330, y: 637, w: 140, h: 43},
      {x: 482, y: 637, w: 138, h: 43}];
    const link = {x: 250, y: 695, w: 88, h: 18};
    expect(spatialPick(map, [...row, link], 'down')).toBe(2);
  });

  it('keeps Right along a row even when a button of the row above is closer', () => {
    // The title's footer: Developer tools, then PRIVACY far to the right; Featured maps sits just above.
    const dev = {x: 250, y: 695, w: 88, h: 18}, featured = {x: 330, y: 637, w: 140, h: 43};
    const privacy = {x: 511, y: 697, w: 48, h: 14};
    expect(spatialPick(dev, [featured, privacy], 'right')).toBe(1);
  });

  it('moves left and right only to controls beside this one, not to one below that starts further across', () => {
    // The pause menu: a wide button in the left column; the quick tools row starts at the same left edge below it.
    const wide = {x: 289, y: 380, w: 354, h: 47}, below = {x: 289, y: 520, w: 110, h: 44};
    const tool = {x: 410, y: 520, w: 160, h: 44};
    expect(spatialPick(wide, [below, tool], 'left')).toBe(-1);
    expect(spatialPick(wide, [below, tool], 'right')).toBe(-1);
    expect(spatialPick(below, [wide, tool], 'right')).toBe(1);
  });

  it('ignores controls less than 3 px ahead', () => {
    expect(spatialPick(at(0, 0), [at(2, 60)], 'right')).toBe(-1);
  });
});
