// The themed route with the real rooms: a scripted contestant leaves the Money Pit by its south door, finishes each
// room with its own "complete room" test action, and must reach The House and cash out.
import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../core/core-api.ts';
import {buildTuningTable} from '../tuning/tuning-api.ts';
import {makeRoomRegistry, makeSim, newRunWorld, routeConfig, runPlayer, SIM_TUNING, step, type Command, type Sim,
  type World} from '../sim/sim-api.ts';
import {ROOM_SIMS} from './room-sims.ts';

const DOOR_AT: Record<number, [number, number]> = {0: [480, 22], 1: [948, 280], 2: [480, 538], 3: [12, 280]};
const THEMED = ROOM_SIMS.filter(r => r.entry.kind === 'themed').map(r => r.id);
const STANDARD = ['motor', 'dead', 'rotor', 'cross', 'furnace', 'last'];

// Finish the room once its start is over: a plug-in room by its own test action, a level by ending its wave.
function finishHere(s: Sim, w: World, finished: Set<string>): void {
  const id = w.circuit.current;
  if (!w.circuit.started || w.circuit.travel || finished.has(id) || w.circuit.portals.length || w.phaseT < 1) return;
  if (w.broadcast.entrance || w.broadcast.briefing) return;
  const act = s.room?.devActions.find(a => a.id === 'finishRoom');
  if (act) { act.run(s); finished.add(id); return; }
  if (w.phase === 'combat' && w.encounter) { w.encounter.closed = true; for (const e of w.enemies) e.dead = true; }
}

function playThemedRoute(seed: number): {w: World; seen: string[]} {
  const w = newRunWorld(routeConfig([runPlayer('P1')]), seed);
  const tuning = buildTuningTable([...SIM_TUNING, ...ROOM_SIMS.flatMap(r => r.tuning)], {});
  const rooms = makeRoomRegistry(ROOM_SIMS), seen: string[] = [], finished = new Set<string>();
  for (let i = 0; i < 20000 && !w.team.ended; i++) {
    const s = makeSim(w, tuning, rooms), p = w.players[0];
    if (!p) break;
    if (seen[seen.length - 1] !== w.circuit.current) seen.push(w.circuit.current);
    p.invuln = 99; p.hp = Math.max(p.hp, 1);
    const cmds: Command[] = [];
    if (w.broadcast.entrance || w.broadcast.briefing) cmds.push({c: 'ready', pid: 0});
    const choice = s.room?.choice?.(s, p), option = choice?.options[0];
    if (choice && !choice.chosen && option) cmds.push({c: 'choice', pid: 0, id: option.id});
    finishHere(s, w, finished);
    if (w.phase === 'intermission') cmds.push({c: 'gift', pid: 0, index: 0});
    if (w.phase === 'bonus' || w.phase === 'secretBonus') w.pickups.length = 0;
    const want = w.circuit.current === 'money' ? 2 : 0;
    const open = w.circuit.portals.find(q => q.side === want) ?? w.circuit.portals[0];
    if (open) [p.x, p.y] = DOOR_AT[open.side] ?? [p.x, p.y];
    step(w, [NEUTRAL_INPUT], cmds, {tuning, rooms});
  }
  return {w, seen};
}

describe('the themed route with the real rooms', () => {
  it('plays all ten themed rooms, an ordinary level every third room, and cashes out after The House', () => {
    const {w, seen} = playThemedRoute(7);
    expect(seen[0]).toBe('money');
    const after = seen.slice(1);
    expect(after).toHaveLength(16);
    expect(after[15]).toBe('house');
    after.slice(0, 15).forEach((id, i) => expect((i + 1) % 3 === 0 ? STANDARD : THEMED).toContain(id));
    expect(after.filter(id => THEMED.includes(id)).sort()).toEqual([...THEMED].sort());
    expect(w.team.win).toBe(true);
  });
});
