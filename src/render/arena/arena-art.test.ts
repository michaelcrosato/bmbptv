// The studio's painted words (the floor emblem's lower line and the four rail signs) are lines in every look; the
// emblem's big word is a line too, unless it is lettering that reads the same everywhere (BMBP, $$, 08).
import {describe, expect, it} from 'vitest';
import {hasLine} from '../../lang/lang-api.ts';
import {EXIT_RING_SPOTS, FLOOR_LOOKS, NAME_PLATE, RAIL_INNER} from './arena-art.data.ts';

describe('the studio floor\'s painted words', () => {
  it('are lines in every look', () => {
    for (const [name, look] of Object.entries(FLOOR_LOOKS)) {
      for (const id of [look.sub, ...look.signs]) expect(hasLine(id), `${name}: ${id}`).toBe(true);
      expect(hasLine(look.word) || /^[A-Z0-9$]{1,4}$/.test(look.word), `${name}: ${look.word}`).toBe(true);
    }
  });
});

describe('the route room\'s name plate', () => {
  it('lies inside the floor by the south wall, clear of the top-left corner the HUD\'s lines stand over', () => {
    const p = NAME_PLATE, inner = RAIL_INNER;
    expect(p.x).toBeGreaterThanOrEqual(inner.x);
    expect(p.x + p.w).toBeLessThanOrEqual(inner.x + inner.w);
    expect(p.y + p.h).toBeLessThanOrEqual(inner.y + inner.h);
    expect(p.y).toBeGreaterThan(inner.y + inner.h / 2);              // the south half: the HUD's lines are north
    for (const [x, y] of EXIT_RING_SPOTS) {                           // and off the exit rings by the doors
      expect(x + 24 < p.x || x - 24 > p.x + p.w || y + 24 < p.y || y - 24 > p.y + p.h).toBe(true);
    }
  });
});
