import {describe, expect, it} from 'vitest';
import type {World} from '../../sim/sim-api.ts';
import {musicIntensity, musicScene} from './music-link.ts';

// Only what the music reads: the run kind, the room, the enemies, the local player's HP and the result.
const world = (o: {enemies?: number; hp?: number; room?: string; demo?: boolean; win?: boolean} = {}): World =>
  ({config: {kind: o.demo ? 'demo' : 'route'}, circuit: {current: o.room ?? 'money'}, team: {win: !!o.win},
    enemies: Array.from({length: o.enemies ?? 0}, () => ({})), players: [{hp: o.hp ?? 3}]}) as unknown as World;

describe('the music follows the screen', () => {
  it('plays the theme on the title and menus, and the results after a show', () => {
    expect(musicScene('title', world({demo: true}), 'combat', 0)).toEqual({track: 'title'});
    expect(musicScene('menu', world(), 'combat', 0)).toEqual({track: 'title'});
    expect(musicScene('ended', world({win: true}), 'boss', 0)).toEqual({track: 'results-win'});
    expect(musicScene('ended', world(), 'combat', 0)).toEqual({track: 'results-lose'});
  });

  it('picks the song by the kind of room', () => {
    expect(musicScene('play', world({room: 'tilt', enemies: 3}), 'themed', 0)).toEqual({track: 'themed', room: 'tilt',
      intensity: 1});
    expect(musicScene('play', world({room: 'house'}), 'boss', 0)).toEqual({track: 'house', intensity: 0});
    expect(musicScene('play', world({room: 'vault'}), 'bonus', 0)).toEqual({track: 'prize', room: 'vault'});
    expect(musicScene('play', world({room: 'goldroom'}), 'secretBonus', 0)).toEqual({track: 'prize'});
    expect(musicScene('play', world(), 'combat', 0)).toEqual({track: 'show', intensity: 0});
  });

  it('rises with the room: calm when empty, full with enemies, hot on the last HP or a big crowd', () => {
    expect(musicIntensity(world(), 0)).toBe(0);
    expect(musicIntensity(world({enemies: 5}), 0)).toBe(1);
    expect(musicIntensity(world({enemies: 5, hp: 1}), 0)).toBe(2);
    expect(musicIntensity(world({enemies: 24}), 0)).toBe(2);
    expect(musicIntensity(world({hp: 0}), 0)).toBe(0);           // down: no heartbeat on an empty room
  });
});
