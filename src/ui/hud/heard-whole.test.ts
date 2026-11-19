// Screen readers hear a notice with a second row whole: the headline, then the row under it.
import {describe, expect, it} from 'vitest';
import {heardWhole} from './heard-whole.ts';

describe('what screen readers hear', () => {
  it('a notice with a second row is heard whole; one without is heard as it is', () => {
    expect(heardWhole({id: 'room.tilt.bank_0'})).toBe('POWER BANK. BALL DAMAGE UP');
    expect(heardWhole({id: 'room.tilt.cooling', values: {seconds: 3}})).toBe('MAGNET COOLING. 3s');
    expect(heardWhole({id: 'room.tilt.circuit', values: {circuits: 2}}))
      .toBe('BUMPER CIRCUIT 2/3 ON THIS BALL. KEEP IT ALIVE');
    expect(heardWhole({id: 'room.tilt.closer'})).toBe('MOVE CLOSER TO A STEEL BALL');
  });
});
