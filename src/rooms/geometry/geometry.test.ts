// Wars of Geometry plays as a practice run: arrivals come, shots kill them, score and gems pay, the run is
// deterministic, and a scripted path clears the room.
import {describe, expect, it} from 'vitest';
import {lineText} from '../../lang/lang-api.ts';
import {hashValue, NEUTRAL_INPUT, quantizeAim, type InputFrame} from '../../core/core-api.ts';
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import {makeRoomRegistry, makeSim, newRunWorld, practiceConfig, step} from '../../sim/sim-api.ts';
import type {SimEvent, StepContext, World} from '../../sim/sim-api.ts';
import {GEOMETRY_ROOM} from './geometry-room.ts';
import {isGeoType, type GeoRoom} from './geometry-state.ts';

const ctx = (): StepContext =>
  ({tuning: buildTuningTable(GEOMETRY_ROOM.tuning), rooms: makeRoomRegistry([GEOMETRY_ROOM])});
const room = (w: World) => w.room as GeoRoom;

// A wander-and-shoot bot: keeps away from the nearest enemy, circles the middle, fires at the nearest target.
function bot(w: World): InputFrame {
  const p = w.players[0];
  if (!p) return NEUTRAL_INPUT;
  let near = null, best = Infinity;
  for (const e of w.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (!e.dead && e.spawn < 0.3 && d < best) { best = d; near = e; }
  }
  let mx = 480 + Math.sin(w.t * 0.7) * 220 - p.x, my = 280 + Math.sin(w.t * 1.1) * 150 - p.y;
  if (near && best < 120 * 120) { mx = p.x - near.x; my = p.y - near.y; }
  const l = Math.hypot(mx, my) || 1;
  return {...NEUTRAL_INPUT, mx: Math.round(mx / l * 127), my: Math.round(my / l * 127),
    aim: near ? quantizeAim(Math.atan2(near.y - p.y, near.x - p.x)) : 0, fire: !!near};
}

function play(w: World, steps: number, c: StepContext, god = false, seen?: SimEvent[]): World {
  for (let i = 0; i < steps && !w.team.ended; i++) {
    if (god && w.players[0]) w.players[0].invulnerabilityT = 99;
    const ev = step(w, [bot(w)], [], c);
    if (seen) seen.push(...ev);
  }
  return w;
}

describe('Wars of Geometry practice', () => {
  it('opens as a solo practice run in combat with a supply gun waiting', () => {
    const c = ctx(), w = play(newRunWorld(practiceConfig('geometry', 'P1'), 5), 1, c);
    expect(w.circuit.current).toBe('geometry');
    expect(w.phase).toBe('combat');
    expect(w.players[0]?.hp).toBe(5);
    expect(w.pickups.some(it => it.type === 'spread')).toBe(true);
  });

  it('writes a rule card tip of its own (the card already adds the perks line) and a plain practice label', () => {
    expect(lineText(GEOMETRY_ROOM.ruleCard?.tip ?? {id: ''})).not.toMatch(/PERKS/i);
    expect(GEOMETRY_ROOM.guide?.practiceLabel).not.toContain('→');
  });

  it('plays: arrivals come, the bot kills them, score and neon effects flow', () => {
    const c = ctx(), seen: SimEvent[] = [], w = newRunWorld(practiceConfig('geometry', 'P1'), 11);
    play(w, 2400, c, true, seen);
    expect(room(w).spawned).toBeGreaterThan(20);
    expect(w.enemies.every(e => isGeoType(e.type))).toBe(true);
    expect(w.team.kills).toBeGreaterThan(10);
    expect(w.team.score).toBeGreaterThan(1000);
    const names = new Set(seen.flatMap(e => (e.k === 'fx' && e.fx === 'room' ? [e.name.split(':')[0]] : [])));
    expect(names.has('burst')).toBe(true);
    expect(names.has('hit')).toBe(true);
  });

  it('closes arrivals at 75 seconds and the scripted clear finishes the room', () => {
    const c = ctx(), seen: SimEvent[] = [], w = play(newRunWorld(practiceConfig('geometry', 'P1'), 23), 1, c);
    for (let i = 0; i < 60 * 90 && !room(w).closed; i++) play(w, 1, c, true, seen);
    expect(room(w).closed).toBe(true);
    expect(room(w).age).toBeGreaterThan(74.9);
    expect(seen.some(e => e.k === 'caption' && e.text.id === 'wave.no_more')).toBe(true);
    for (let i = 0; i < 60 * 120 && !room(w).done; i++) play(w, 1, c, true);
    expect(room(w).done).toBe(true);
    expect(w.phase).not.toBe('combat');
    expect(w.circuit.records.geometry?.cleared).toBe(true);
  });

  it('completes from the Dev Mode action', () => {
    const c = ctx(), w = play(newRunWorld(practiceConfig('geometry', 'P1'), 3), 900, c, true);
    GEOMETRY_ROOM.devActions.find(a => a.id === 'finishRoom')?.run(makeSim(w, c.tuning, c.rooms));
    play(w, 2, c, true);
    expect(room(w).done).toBe(true);
    expect(w.circuit.records.geometry?.cleared).toBe(true);
  });

  it('follows a Dev Mode mix override, and those enemies keep the shared behaviour', () => {
    const override = {key: 'spawn.override', type: 'select', def: 'room', options: {room: 'Room mix', grunt: 'Grunt'},
      label: 'Enemy mix override', tab: 'rooms'} as const;
    const c: StepContext = {tuning: buildTuningTable([...GEOMETRY_ROOM.tuning, override], {'spawn.override': 'grunt'}),
      rooms: makeRoomRegistry([GEOMETRY_ROOM])};
    const w = play(newRunWorld(practiceConfig('geometry', 'P1'), 8), 600, c, true);
    expect(w.enemies.length).toBeGreaterThan(0);
    expect(w.enemies.every(e => e.type === 'grunt' && e.room === null)).toBe(true);
  });

  it('is deterministic and survives a JSON round trip', () => {
    const a = play(newRunWorld(practiceConfig('geometry', 'P1'), 42), 1500, ctx());
    const b = play(newRunWorld(practiceConfig('geometry', 'P1'), 42), 1500, ctx());
    expect(hashValue(b)).toBe(hashValue(a));
    const copy = JSON.parse(JSON.stringify(a)) as World, c1 = ctx(), c2 = ctx();
    play(a, 600, c1);
    play(copy, 600, c2);
    expect(hashValue(copy)).toBe(hashValue(a));
  });
});
