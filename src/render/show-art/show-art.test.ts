import {describe, expect, it} from 'vitest';
import {fillPoly} from './show-art.ts';

describe('show art', () => {
  it('fills polygons with hard pixel rows, as the sprites are drawn', () => {
    const rows: [number, number, number, number][] = [];
    const g = {fillStyle: '', fillRect: (x: number, y: number, w: number, h: number) => rows.push([x, y, w, h])};
    fillPoly(g as unknown as CanvasRenderingContext2D, [[0, 0], [10, 0], [10, 10], [0, 10]], '#fff');
    expect(rows).toHaveLength(10);
    expect(rows.every(([x, , w, h]) => x === 0 && w === 10 && h === 1)).toBe(true);
    rows.length = 0;
    fillPoly(g as unknown as CanvasRenderingContext2D, [[0, 0], [8, 8], [0, 8]], '#fff');
    expect(rows.map(r => r[2])).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
