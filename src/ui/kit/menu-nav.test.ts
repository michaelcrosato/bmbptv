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

  it('ignores controls less than 3 px ahead', () => {
    expect(spatialPick(at(0, 0), [at(2, 60)], 'right')).toBe(-1);
  });
});
