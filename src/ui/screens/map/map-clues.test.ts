import {describe, expect, it} from 'vitest';
import type {RoomRecord} from '../../../sim/sim-api.ts';
import {boardSpot, levelStatus, secretLabel, trailLine} from './map-clues.ts';

const rec = (patch: Partial<RoomRecord>): RoomRecord => ({visited: false, cleared: false, gift: false,
  secretUnlocked: false, secretVisited: false, secretChecked: false, kills: 0, vehicles: 0, air: 0, fire: 0, chain: 0,
  wipes: 0, deaths: 0, damageHits: 0, continues: 0, score: 0, prizes: 0, time: 0, extra: {}, ...patch});

describe('map clues', () => {
  it('names each level by where you are and what you did', () => {
    expect(levelStatus(0, undefined, true, false)).toBe('YOU ARE HERE');
    expect(levelStatus(0, undefined, true, true)).toBe('IN SECRET ROOM');
    expect(levelStatus(2, rec({cleared: true, visited: true}), false, false)).toBe('CLEARED');
    expect(levelStatus(2, rec({visited: true}), false, false)).toBe('VISITED');
    expect(levelStatus(4, undefined, false, false)).toBe('LEVEL 5');
  });

  it('labels the secret diamond', () => {
    expect(secretLabel(rec({secretVisited: true}), '')).toBe('SECRET VISITED');
    expect(secretLabel(rec({secretUnlocked: true}), '')).toBe('SECRET OPEN');
    expect(secretLabel(rec({}), 'MISSED THIS RUN')).toBe('SECRET MISSED');
    expect(secretLabel(undefined, '')).toBe('SECRET LOCKED');
  });

  it('writes the trail line for a run and for the title', () => {
    expect(trailLine(null, null, [])).toBe('ONE ROUTE · 9 NORMAL LEVELS · 9 OPTIONAL SECRETS');
    const records = {money: rec({cleared: true}), motor: rec({visited: true}), fanclub: rec({visited: true})};
    expect(trailLine(records, 'motor', ['fanclub', 'garage'])).toBe('LEVEL 2 OF 9 · 1/9 CLEARED · 1 SECRET VISITED');
  });

  it('lays the route out as a serpentine', () => {
    expect([0, 1, 2, 3, 5, 6].map(i => boardSpot(i, 3)).map(s => [s.x, s.y])).toEqual(
      [[110, 40], [330, 40], [550, 40], [550, 136], [110, 136], [110, 232]]);
    expect(boardSpot(0, 3)).toMatchObject({w: 660, h: 272});
    expect(boardSpot(0, 2)).toMatchObject({w: 360, h: 464});
  });
});
