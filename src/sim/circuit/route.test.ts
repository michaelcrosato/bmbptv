import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../../core/core-api.ts';
import type {Command} from '../commands.ts';
import {finishRoom} from './circuit.ts';
import {setPhase} from '../phases/phases.ts';
import {routeConfig, runPlayer} from '../run/run-config.ts';
import {step} from '../step/step-order.ts';
import type {Side} from '../world/world-types.ts';
import {circuitKit, stubRoom, stubSecret, type CircuitKit} from './circuit-test-kit.ts';

// A stand-in House: the fight is won as soon as it starts, then the shared jackpot and fans' gift follow.
const house = () => stubRoom({id: 'house', kind: 'boss', tier: 6, secret: 'winners', doors: []}, {
  flags: {perksOff: false, ownsCombat: true, fullScreen: false, solo: false},
  enter: (s, _e, returning) => { if (!returning) { finishRoom(s); setPhase(s, 'jackpot'); } },
}, stubSecret('winners', 'house', 'lounge'));

const DOOR_AT: Record<Side, [number, number]> = {0: [480, 22], 1: [948, 280], 2: [480, 538], 3: [12, 280]};

// A bot that plays the show's flow: finishes fights, picks gifts, sweeps prize rooms and walks into `door(room)`.
function playShow(kit: CircuitKit, door: (room: string) => Side, max = 20000): string[] {
  const w = kit.w, seen: string[] = [];
  for (let i = 0; i < max && !w.team.ended; i++) {
    if (seen[seen.length - 1] !== w.circuit.current) seen.push(w.circuit.current);
    const cmds: Command[] = [];
    for (const p of w.players) { p.invuln = 99; p.hp = Math.max(p.hp, 1); }
    if (w.phase === 'combat' && w.encounter) { w.encounter.closed = true; for (const e of w.enemies) e.dead = true; }
    if (w.phase === 'intermission') for (const p of w.players) cmds.push({c: 'gift', pid: p.pid, index: 0});
    if (w.phase === 'bonus' || w.phase === 'secretBonus') w.pickups.length = 0;
    const want = door(w.circuit.current);
    const open = w.circuit.portals.find(q => q.side === want) ?? w.circuit.portals[0];
    if (open) {
      const [x, y] = DOOR_AT[open.side];
      for (const p of w.players) { p.x = x; p.y = y; }
    }
    step(w, w.players.map(() => NEUTRAL_INPUT), cmds, kit.ctx);
  }
  return seen;
}

describe('the whole show', () => {
  it('runs the nine levels in order and cashes out', () => {
    const kit = circuitKit(routeConfig([runPlayer('P1')]), [house()]);
    const seen = playShow(kit, () => 0);
    expect(seen).toEqual(['money', 'motor', 'dead', 'rotor', 'cross', 'furnace', 'last', 'vault', 'house']);
    expect(kit.w.team.ended).toBe(true);
    expect(kit.w.team.win).toBe(true);
    expect(Object.values(kit.w.circuit.records).filter(r => r.cleared)).toHaveLength(9);
  });
  it('a co-op team travels together, with a detour through an earned secret room', () => {
    const kit = circuitKit(routeConfig([runPlayer('A'), runPlayer('B', ['crowdFavorite'])]), [house()]);
    const w = kit.w;
    const door = (room: string): Side => {
      const r = w.circuit.records.money;
      if (room === 'money' && r && !r.secretVisited) {
        if (!r.cleared) { r.kills = 200; r.chain = 90; }
        return 3;
      }
      return room === 'fanclub' ? 2 : 0;
    };
    const seen = playShow(kit, door);
    expect(seen.slice(0, 4)).toEqual(['money', 'fanclub', 'money', 'motor']);
    expect(w.team.win).toBe(true);
    expect(w.players.map(p => p.bonusCount)).toEqual([9, 9]); // 7 levels, a secret room and the fans' gift
  });
});

describe('the themed route behind the Money Pit\'s south door', () => {
  const themed = ['alpha', 'bravo', 'charlie', 'delta', 'echo'];
  const rooms = () => [house(), ...themed.map(id => stubRoom({id}))];
  const STANDARD = ['motor', 'dead', 'rotor', 'cross', 'furnace', 'last'];

  it('plays every themed room in a random order, an ordinary level every third room, then The House', () => {
    const kit = circuitKit(routeConfig([runPlayer('P1')]), rooms());
    const seen = playShow(kit, room => (room === 'money' ? 2 : 0));
    expect(seen[0]).toBe('money');
    const after = seen.slice(1);
    expect(after).toHaveLength(8); // T T S T T S T, then The House: five themed rooms and two ordinary levels
    expect(after[after.length - 1]).toBe('house');
    after.slice(0, -1).forEach((id, i) => {
      expect((i + 1) % 3 === 0 ? STANDARD : themed).toContain(id);
    });
    expect([...after.filter(id => themed.includes(id))].sort()).toEqual(themed);
    expect(new Set(after).size).toBe(after.length);
    expect(kit.w.team.win).toBe(true);
    expect(kit.w.circuit.route).toEqual(seen);
  });

  it('the order changes with the seed', () => {
    const orders = [3, 4, 5, 6].map(seed => circuitKit(routeConfig([runPlayer('P1')]), rooms(), {}, seed))
      .map(kit => { kit.step(); return kit.w.circuit.south.join(); });
    expect(new Set(orders).size).toBeGreaterThan(1);
  });

  it('the north door keeps the nine levels and closes the south one', () => {
    const kit = circuitKit(routeConfig([runPlayer('P1')]), rooms());
    kit.step();
    expect(kit.w.circuit.south.length).toBeGreaterThan(0);
    const seen = playShow(kit, () => 0);
    expect(seen).toEqual(['money', 'motor', 'dead', 'rotor', 'cross', 'furnace', 'last', 'vault', 'house']);
    expect(kit.w.circuit.south).toEqual([]);
  });

  it('is offered only to a solo contestant: themed rooms are solo-only', () => {
    const kit = circuitKit(routeConfig([runPlayer('A'), runPlayer('B')]), rooms());
    kit.step();
    expect(kit.w.circuit.south).toEqual([]);
    const online = circuitKit(routeConfig([runPlayer('A')], true), rooms());
    online.step();
    expect(online.w.circuit.south).toEqual([]);
  });

  it('with all ten themed rooms: five ordinary levels, in every third place, all different', () => {
    const ten = Array.from({length: 10}, (_, i) => stubRoom({id: `themed${i}`}));
    const kit = circuitKit(routeConfig([runPlayer('P1')]), [house(), ...ten]);
    kit.step();
    const south = kit.w.circuit.south;
    expect(south).toHaveLength(16);
    expect(south.filter((_, i) => (i + 1) % 3 === 0).every(id => STANDARD.includes(id))).toBe(true);
    expect(south.filter(id => STANDARD.includes(id))).toHaveLength(5);
    expect(new Set(south).size).toBe(16);
    expect(south[15]).toBe('house');
  });

  it('themed rooms keep their rule cards on this route', () => {
    const card = {title: {id: 'show.fallback.lounge.title'}, lines: [{id: 'show.fallback.lounge.step_1'}], tip: null};
    const kit = circuitKit(routeConfig([runPlayer('P1')]), [house(), stubRoom({id: 'alpha'}, {ruleCard: card})]);
    kit.step();
    expect(kit.w.circuit.south[0]).toBe('alpha');
    for (let i = 0; i < 4000 && kit.w.circuit.current !== 'alpha'; i++) {
      playShow(kit, room => (room === 'money' ? 2 : 0), 1);
    }
    expect(kit.w.circuit.current).toBe('alpha');
    expect(kit.w.broadcast.briefing?.room).toBe('alpha');
  });
});
