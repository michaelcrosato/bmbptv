import {describe, expect, it} from 'vitest';
import type {ContestantRoster, SavedContestant} from '../../../persistence/persistence-api.ts';
import {seatChoices, TogetherSeats} from './together-model.ts';

const saved = (name: string): SavedContestant => ({name, money: 0, earned: 0, runs: 0, perks: [], equipped: [],
  cards: [], chosen: [], build: {levels: {}, tiers: {}, sliders: {}, solo: {}, guns: ['blaster']}});
const roster = (selected: ContestantRoster['selected'] = null, slots = [saved('ANN'), null, saved('CY')]):
  ContestantRoster => ({slots, selected, veteran: {sliders: {}, equipped: [], chosen: []}});

describe('PLAY TOGETHER seats', () => {
  it('seats each device once, in join order, up to four, with the keyboard and mouse as one player', () => {
    const seats = new TogetherSeats(), r = roster();
    expect(seats.join(2, r)).toBe(0);                 // the controller at index 2 is P1
    expect(seats.join('keys', r)).toBe(1);
    expect(seats.join(2, r)).toBe(-1);                // already seated
    expect(seats.ready()).toBe(true);
    expect([seats.join(0, r), seats.join(1, r), seats.join(3, r)]).toEqual([2, 3, -1]); // full at four
    expect(seats.seats().map(s => s.device)).toEqual([2, 'keys', 0, 1]);
    expect(seats.seatOf('keys')).toBe(1);
  });

  it('gives a new player the contestant selected here first, then the next free one, then the standard one', () => {
    const seats = new TogetherSeats(), r = roster(2);
    seats.join(0, r);
    seats.join(1, r);
    seats.join('keys', r);
    expect(seats.seats().map(s => s.slot)).toEqual([2, 0, null]);
    expect(seatChoices(r)).toEqual([0, 2, null]);
  });

  it('left and right go through the contestants nobody else plays, and the standard one any number may play', () => {
    const seats = new TogetherSeats(), r = roster();
    seats.join(0, r);                                 // ANN
    seats.join(1, r);                                 // CY
    seats.cycle(1, 1, r);                             // CY -> standard (ANN is taken)
    expect(seats.seats()[1]?.slot).toBeNull();
    seats.cycle(1, 1, r);                             // standard -> CY
    expect(seats.seats()[1]?.slot).toBe(2);
    seats.cycle(0, -1, r);                            // ANN -> standard, back past the end
    seats.cycle(1, -1, r);                            // CY -> ANN, free now
    expect(seats.seats().map(s => s.slot)).toEqual([null, 0]);
  });

  it('a player who leaves lets the ones after move up; an unplugged controller leaves its seat', () => {
    const seats = new TogetherSeats(), r = roster();
    for (const d of [0, 'keys', 1, 3] as const) seats.join(d, r);
    expect(seats.leave('keys')).toBe(true);
    expect(seats.leave('keys')).toBe(false);
    expect(seats.seats().map(s => s.device)).toEqual([0, 1, 3]);
    expect(seats.check([0, 3], r)).toBe(true);       // controller 1 unplugged on this screen
    expect(seats.seats().map(s => s.device)).toEqual([0, 3]);
    expect(seats.check([0, 3], r)).toBe(false);
    expect(seats.ready()).toBe(true);
    seats.leave(3);
    expect(seats.ready()).toBe(false);               // one player is not a team
  });

  it('a contestant deleted meanwhile becomes the standard contestant; a team coming back keeps its seats', () => {
    const seats = new TogetherSeats([{device: 1, slot: 2}, {device: 'keys', slot: 0}]);
    expect(seats.check([1], roster(null, [saved('ANN'), null, null]))).toBe(true);
    expect(seats.seats()).toEqual([{device: 1, slot: null}, {device: 'keys', slot: 0}]);
  });
});
