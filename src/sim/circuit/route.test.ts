import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../../core/core-api.ts';
import type {Command} from '../commands.ts';
import {finishRoom} from './circuit.ts';
import {setPhase} from '../phases/phases.ts';
import {routeConfig} from '../run/run-config.ts';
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
    for (const p of w.players) { p.invuln = 99; p.lives = Math.max(p.lives, 1); }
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
    const kit = circuitKit(routeConfig([{name: 'P1', perk: null}]), [house()]);
    const seen = playShow(kit, () => 0);
    expect(seen).toEqual(['money', 'motor', 'dead', 'rotor', 'cross', 'furnace', 'last', 'vault', 'house']);
    expect(kit.w.team.ended).toBe(true);
    expect(kit.w.team.win).toBe(true);
    expect(Object.values(kit.w.circuit.records).filter(r => r.cleared)).toHaveLength(9);
  });
  it('a co-op team travels together, with a detour through an earned secret room', () => {
    const kit = circuitKit(routeConfig([{name: 'A', perk: null}, {name: 'B', perk: 'G'}]), [house()]);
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
