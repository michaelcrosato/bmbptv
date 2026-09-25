import {describe, expect, it} from 'vitest';
import {devRunConfig, makeRoomRegistry, newRunWorld, type DevLoadout} from '../../sim/sim-api.ts';
import {devTourList} from './dev-options.ts';
import {tourDue, tourView} from './dev-tour.ts';

const rooms = makeRoomRegistry([]);
const loadout: DevLoadout = {weapon: 'spread', health: 3, shield: 0, stored: null, third: null, level: 1,
  perk: 'deepPockets', skipIntro: true};
const tourWorld = (room: string) => newRunWorld(devRunConfig({room, entry: 2, tour: true, loadout}), 3);

describe('the map tour in Dev Mode', () => {
  it('lists each room followed by its secret room', () => {
    const list = devTourList(rooms);
    expect(list.slice(0, 4)).toEqual(['money', 'fanclub', 'motor', 'garage']);
  });

  it('shows progress, the countdown once exits open, and what comes next', () => {
    const w = tourWorld('money'), n = devTourList(rooms).length;
    expect(tourView(w, rooms, 3)).toEqual({text: `Map 1 / ${n} · THE MONEY PIT · Next: THE FAN CLUB`,
      finishNext: false});
    w.phase = 'exit';
    w.phaseT = 1.25;
    expect(tourView(w, rooms, 3).text).toContain('next in 1.8 s');
    expect(tourDue(w, 3)).toBe(false);
    w.phaseT = 3;
    expect(tourDue(w, 3)).toBe(true);
    const last = devTourList(rooms).at(-1) ?? '';
    expect(tourView(tourWorld(last), rooms, 3)).toMatchObject({finishNext: true});
    expect(tourView(newRunWorld(devRunConfig({room: 'money', entry: 2, tour: false, loadout}), 3), rooms, 3).text)
      .toBe('');
  });

  it('waits while the contestant is down', () => {
    const w = tourWorld('money'), p = w.players[0];
    w.phase = 'exit';
    w.phaseT = 9;
    if (p) p.deadT = 1;
    expect(tourDue(w, 3)).toBe(false);
  });
});
