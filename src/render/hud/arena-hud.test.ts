import {describe, expect, it} from 'vitest';
import {testNoteLine, testNoteShown} from './arena-hud.ts';

describe('the room-test note', () => {
  it('shows on runs that do not count toward records, but not in a 52in1 round, whose score the hub keeps', () => {
    expect(testNoteShown(false, {})).toBe(true);                  // practice, Dev Mode, editor tests
    expect(testNoteShown(true, {})).toBe(false);                  // a show that counts
    expect(testNoteShown(false, {testNote: false})).toBe(false);  // a 52in1 round
  });

  it('calls a themed room\'s practice practice, and Dev Mode\'s and the editor\'s runs room tests', () => {
    expect(testNoteLine('practice')).toBe('arena.practice_note');
    expect(testNoteLine('dev')).toBe('arena.test_note');
    expect(testNoteLine('editor')).toBe('arena.test_note');
  });
});
