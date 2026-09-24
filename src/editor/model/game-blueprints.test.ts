import {describe, expect, it} from 'vitest';
import {gameBlueprint, gameBlueprints} from './game-blueprints.ts';
import type {EditorRoom} from './room-shape.ts';

// The 14 game rooms as the editor opens them: the circuit reference's default blueprints (legacy ROOM_BLUEPRINTS,
// circuit.md 4.4 and 4.5), built from content with no copy of the data in the editor.
type Row = [name: string, arena: string, color: string, weapon: string, hazard: string, duration: number, cap: number,
  target: number[], burst: number, interval: number, doors: number[], batch: number, cycle: number];
const ROWS: Record<string, Row> = {
  money: ['THE MONEY PIT', 'pit', '#69e3d1', 'minigun', 'none', 45, 58, [16, 30], 4, 0.8, [0, 1, 2, 3], 5, 44],
  motor: ['MOTOR POOL', 'motor', '#d6b46a', 'rapid', 'none', 60, 68, [22, 38], 4, 0.82, [1, 3], 1, 66],
  dead: ['DEAD AIR', 'zombie', '#b8d983', 'flame', 'none', 60, 92, [32, 52], 6, 0.76, [0, 2, 1, 3], 1, 88],
  rotor: ['ROTOR DOME', 'rotor', '#8dcad7', 'minigun', 'air', 75, 74, [24, 42], 4, 0.84, [0, 2], 1, 78],
  cross: ['CROSSFIRE', 'cross', '#c3a0e1', 'laser', 'none', 75, 74, [24, 42], 4, 0.85, [1, 3, 0, 2], 1, 80],
  furnace: ['THE FURNACE', 'furnace', '#ffa16b', 'flame', 'heat', 80, 94, [32, 54], 6, 0.78, [1, 2], 1, 84],
  last: ['LAST STAND', 'last', '#f2a0ba', 'rocket', 'air', 90, 100, [34, 58], 6, 0.76, [0, 1, 2, 3], 1, 96],
  fanclub: ['THE FAN CLUB', 'fan', '#99e4c3', 'spread', 'none', 45, 54, [16, 28], 4, 0.85, [0], 1, 18],
  garage: ['SPARE PARTS', 'motor', '#dfc276', 'rapid', 'none', 50, 60, [18, 32], 4, 0.85, [1, 3], 1, 20],
  coldstore: ['COLD STORAGE', 'cold', '#a2ded6', 'flame', 'none', 50, 78, [24, 42], 5, 0.84, [0, 2], 1, 24],
  hangar: ['HANGAR NINE', 'rotor', '#86d2e4', 'minigun', 'none', 60, 64, [20, 36], 4, 0.86, [0, 1], 1, 22],
  offcamera: ['OFF CAMERA', 'cross', '#d8b3eb', 'laser', 'none', 60, 60, [18, 34], 4, 0.9, [3], 1, 22],
  coldfeed: ['COLD FEED', 'cold', '#91cfdc', 'flame', 'none', 65, 80, [26, 44], 5, 0.78, [2, 3], 1, 26],
  sponsors: ['SPONSOR SUITE', 'fan', '#f2d798', 'rocket', 'none', 75, 86, [28, 48], 5, 0.78, [0, 1, 2, 3], 1, 28],
};

// Fixed spawns, vehicle slots first: [type, zero-based slot, every].
const FIXED: Record<string, [string, number, number][]> = {
  motor: [['jeep', 9, 0], ['tank', 20, 0], ['jeep', 31, 0], ['tank', 42, 0], ['jeep', 53, 0], ['tank', 64, 0]],
  dead: [['zbrute', 12, 13]],
  rotor: [8, 19, 30, 41, 52, 63, 74].map(at => ['helicopter', at, 0]),
  cross: [['mine', 8, 9]],
  furnace: [['zbrute', 6, 7]],
  last: [['jeep', 7, 0], ['helicopter', 18, 0], ['tank', 29, 0], ['jeep', 40, 0], ['helicopter', 51, 0],
    ['tank', 62, 0], ['jeep', 73, 0], ['helicopter', 84, 0], ['tank', 95, 0]],
  garage: [['jeep', 4, 0], ['tank', 14, 0]],
  coldstore: [['zbrute', 5, 6]],
  hangar: [['helicopter', 3, 0], ['helicopter', 12, 0]],
  offcamera: [['mine', 2, 3]],
  sponsors: [['gunner', 0, 3]],
};

describe('game-room blueprints', () => {
  it('match the circuit reference for all 14 ordinary rooms', () => {
    expect(gameBlueprints().map(b => b.room.id)).toEqual(Object.keys(ROWS));
    for (const [id, r] of Object.entries(ROWS)) {
      const b = (gameBlueprint(id) as {room: EditorRoom}).room;
      expect([b.name, b.arena, b.color, b.weapon, b.hazard, b.duration, b.cap, b.target, b.burst, b.interval, b.doors,
        b.doorBatch, b.cycle], id).toEqual(r);
      expect(b.hazardInterval, id).toBe(b.hazard === 'heat' ? 5.2 : 6.8);
      expect(b.overrides.map(o => [o.type, o.at, o.every]), id).toEqual(FIXED[id] ?? []);
      expect(b, id).toMatchObject({source: id, entry: 2, mode: 'adaptive', supplies: true, supplyInterval: 11.5,
        startDelay: 0.12, warning: 0.5, surge: true, adaptivePace: true, doorMode: 'cycle', avoidPlayer: true,
        initialEnemies: []});
      // The timed-waves starting point, used only if the mode is switched.
      const until = Math.min(30, r[5]);
      expect(b.waves, id).toEqual([{type: 'grunt', at: 0, every: 5, until, count: 4, doors: r[10]}]);
    }
  });

  it('keep the mix rows in table order, with first slots', () => {
    const mix = (id: string) => (gameBlueprint(id) as {room: EditorRoom}).room.mix.map(m => [m.type, m.weight, m.from]);
    expect(mix('money')).toEqual([['runner', 18, 15], ['grunt', 82, 0]]);
    expect(mix('last')).toEqual([['gunner', 20, 0], ['runner', 16, 0], ['mine', 7, 0], ['zbrute', 13, 0],
      ['zombie', 19, 0], ['grunt', 25, 0]]);
    expect(mix('sponsors')).toEqual([['runner', 100, 0]]);
  });

  it('mark the seven secret rooms', () => {
    expect(gameBlueprints().filter(b => b.secret).map(b => b.room.id)).toEqual(['fanclub', 'garage', 'coldstore',
      'hangar', 'offcamera', 'coldfeed', 'sponsors']);
  });
});
