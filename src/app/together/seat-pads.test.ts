import {describe, expect, it} from 'vitest';
import {SeatPads} from './seat-pads.ts';

describe('the controllers of a same-screen show', () => {
  it('knows which player each controller and the keyboard drive; a controller with no seat drives no one', () => {
    const seats = new SeatPads([1, 'keys', 0]);
    expect([seats.pidOf(1), seats.pidOf(0), seats.pidOf(2), seats.keys()]).toEqual([0, 2, -1, 1]);
    expect(seats.deviceOf(1)).toBe('keys');
    expect(new SeatPads([0, 1]).keys()).toBe(-1);
  });

  it('a seated controller unplugged leaves its seat waiting, and takes it back when it returns at its index', () => {
    const seats = new SeatPads([0, 1, 'keys']);
    expect(seats.lost([0, 1])).toEqual([]);
    expect(seats.lost([0])).toEqual([1]);             // controller 1 unplugged: P2 waits (the keyboard never does)
    expect(seats.lost([0, 1])).toEqual([]);           // plugged back in at the same index: P2 is driven again
    expect(seats.pidOf(1)).toBe(1);
  });

  it('a controller with no seat takes over the first seat whose controller is gone, and only then', () => {
    const seats = new SeatPads([0, 1, 2]);
    expect(seats.claim(3, [0, 1, 2, 3])).toBe(-1);    // nobody's controller is gone
    expect(seats.claim(3, [0, 3])).toBe(1);          // controllers 1 and 2 gone: the new one is P2
    expect(seats.devicesNow()).toEqual([0, 3, 2]);
    expect(seats.claim(3, [0, 3])).toBe(-1);         // seated now
    expect(seats.claim(0, [0, 3])).toBe(-1);         // a seated controller takes nothing
    expect(seats.lost([0, 3])).toEqual([2]);
  });
});
