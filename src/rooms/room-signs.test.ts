// The words painted into the themed rooms (titles, livery, crate labels, the hotel's sign) are lines, so every
// language shows them in its own words (plan 3.2): the data holds line ids, and each one exists in English.
import {describe, expect, it} from 'vitest';
import {hasLine} from '../lang/lang-api.ts';
import {DRIFT_PAINT} from './drift/drift.data.ts';
import {HAUNTED_FLOOR} from './haunted/haunted.data.ts';
import {PAINT_TEXT} from './paint/paint.data.ts';
import {POWDER_FLOOR} from './powder/powder.data.ts';
import {TRAIN_TEXT} from './train/train.data.ts';

describe('signs painted into the rooms', () => {
  it('are line ids, each a line the game has', () => {
    const signs = [DRIFT_PAINT.sign, HAUNTED_FLOOR.name, HAUNTED_FLOOR.sub, HAUNTED_FLOOR.ruleText, PAINT_TEXT.sign,
      PAINT_TEXT.crate, PAINT_TEXT.title, POWDER_FLOOR.titleText, POWDER_FLOOR.subText, TRAIN_TEXT.express,
      'room.powder.sign.tnt', 'room.tilt.sign.table', 'room.tilt.sign.marquee', 'room.tilt.sign.number',
      'room.train.sign.title', 'room.train.sign.sub'];
    for (const id of signs) expect(hasLine(id), id).toBe(true);
  });
});
