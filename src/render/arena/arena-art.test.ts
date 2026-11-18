// The studio's painted words (the floor emblem's lower line and the four rail signs) are lines in every look; the
// emblem's big word is a line too, unless it is lettering that reads the same everywhere (BMBP, $$, 08).
import {describe, expect, it} from 'vitest';
import {hasLine} from '../../lang/lang-api.ts';
import {FLOOR_LOOKS} from './arena-art.data.ts';

describe('the studio floor\'s painted words', () => {
  it('are lines in every look', () => {
    for (const [name, look] of Object.entries(FLOOR_LOOKS)) {
      for (const id of [look.sub, ...look.signs]) expect(hasLine(id), `${name}: ${id}`).toBe(true);
      expect(hasLine(look.word) || /^[A-Z0-9$]{1,4}$/.test(look.word), `${name}: ${look.word}`).toBe(true);
    }
  });
});
