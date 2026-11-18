import {describe, expect, it} from 'vitest';
import {newRunWorld, routeConfig, runPlayer, type Enemy, type World} from '../../sim/sim-api.ts';
import {markerTargets, placeMarkers, type MarkerTarget} from './offscreen-markers.ts';

const SEATS = ['#6ef1d2', '#ff91ba', '#9fbdff', '#ffd766'];
function world(players = 1): World {
  const seats = Array.from({length: players}, (_, i) => runPlayer(`P${i + 1}`));
  return newRunWorld(routeConfig(seats), 3);
}
const enemy = (type: string, x: number, y: number, extra: Partial<Enemy> = {}) =>
  ({type, x, y, dead: false, claimable: false, ...extra}) as unknown as Enemy;

describe('off-screen markers: what gets one', () => {
  it('points at teammates only in co-op, never at yourself', () => {
    const solo = world(1), team = world(3);
    expect(markerTargets(solo, 0, [], [], SEATS).filter(t => t.priority === 0)).toHaveLength(0);
    const mates = markerTargets(team, 1, [], [], SEATS).filter(t => t.priority === 0);
    expect(mates.map(t => t.label).sort()).toEqual(['P1', 'P3']);
    expect(mates.find(t => t.label === 'P3')?.color).toBe('#9fbdff');
  });

  it('labels open exits EXIT or SECRET at their doors', () => {
    const w = world();
    const t = markerTargets(w, 0, [{side: 0, to: 'motor', label: {id: 'door.cash_out'}, kind: 'route'},
      {side: 3, to: 'fanclub', label: {id: 'room.fanclub.short'}, kind: 'secret'}], [], SEATS);
    const spots = t.map(q => `${q.label} ${q.x},${q.y} ${q.color}`).sort();
    expect(spots).toEqual(['EXIT 480,92 #6ef1d2', 'SECRET 99,280 #ff678d']);
  });

  it('points exits at the room\'s own exit rings when it moves them', () => {
    const w = world(), exits = [{x: 480, y: 56}, {x: 914, y: 280}, {x: 480, y: 504}, {x: 46, y: 280}];
    const t = markerTargets(w, 0, [{side: 1, to: 'motor', label: {id: 'door.cash_out'}, kind: 'route'}], [], SEATS, [],
      exits);
    expect(t.map(q => `${q.x},${q.y}`)).toEqual(['914,280']);
  });

  it('marks your own untaken gifts, and only while choosing', () => {
    const w = world(2);
    w.team.gifts.push({id: 1, owner: 0, boost: 'luck', tier: 1, x: 329, y: 280, sponsor: '', taken: false},
      {id: 2, owner: 1, boost: 'rate', tier: 1, x: 480, y: 280, sponsor: '', taken: false},
      {id: 3, owner: 0, boost: 'rate', tier: 1, x: 631, y: 280, sponsor: '', taken: true});
    expect(markerTargets(w, 0, [], [], SEATS).filter(t => t.label === 'GIFT')).toHaveLength(0);
    w.phase = 'intermission';
    expect(markerTargets(w, 0, [], [], SEATS).filter(t => t.label === 'GIFT').map(t => t.x)).toEqual([329]);
  });

  it('flags the last three fighting enemies, not wrecks or unmarked types', () => {
    const w = world();
    w.enemies.push(enemy('grunt', 10, 10), enemy('grunt', 20, 20), enemy('jeep', 30, 30, {claimable: true}),
      enemy('rHulk', 40, 40), enemy('runner', 50, 50));
    expect(markerTargets(w, 0, [], [], SEATS, ['rHulk']).filter(t => t.label === '!')).toHaveLength(3);
    w.enemies.push(enemy('grunt', 60, 60));
    expect(markerTargets(w, 0, [], [], SEATS, ['rHulk']).filter(t => t.label === '!')).toHaveLength(0);
  });

  it('sorts by priority, then by distance from you', () => {
    const w = world();
    const me = w.players[0];
    if (me) { me.x = 0; me.y = 0; }
    const room = [{x: 900, y: 0, label: {id: 'room.tilt.marker.target'}, color: ''},
      {x: 50, y: 0, label: {id: 'room.tilt.marker.ball'}, color: ''}];
    const t = markerTargets(w, 0, [], room, SEATS);
    expect(t.map(q => q.label)).toEqual(['Ball', 'Target']); // the room's lines, in the player's language
    expect(t[0]?.color).toBe('#6ef1d2');
  });
});

describe('off-screen markers: placement', () => {
  const box = {w: 400, h: 800, safe: {t: 0, r: 0, b: 0, l: 0}};
  const at = (x: number, y: number): MarkerTarget => ({x, y, label: 'X', color: '#fff', priority: 1});
  const same = (x: number, y: number) => ({x, y});

  it('skips targets already on screen and clamps the rest into the free band', () => {
    const placed = placeMarkers([at(200, 400), at(-300, 400), at(200, -500)], same, box);
    expect(placed).toHaveLength(2);
    expect(placed[0]).toMatchObject({x: 27, y: 400});
    expect(placed[0]?.angle).toBeCloseTo(Math.PI);
    expect(placed[1]).toMatchObject({x: 200, y: 122});
  });

  it('keeps markers 37 px apart and shows at most six', () => {
    expect(placeMarkers([at(-300, 400), at(-300, 420)], same, box)).toHaveLength(1);
    const many = Array.from({length: 12}, (_, i) => at(-300, 130 + i * 50));
    expect(placeMarkers(many, same, box)).toHaveLength(6);
  });
});
