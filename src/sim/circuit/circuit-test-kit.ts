// Test helpers for the circuit, encounter, phase, reward and run slices: a Sim on a fresh World for any run config,
// stand-in plug-in rooms, whole steps with input frames, and event filters. Used only by *.test.ts files.
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import type {RoomEntry} from '../../content/content-api.ts';
import {buildTuningTable, type TuningTable} from '../../tuning/tuning-api.ts';
import type {SimEvent} from '../events.ts';
import type {AnyRoomSim, RoomRegistry} from '../rooms/room-contract.ts';
import {makeRoomRegistry} from '../rooms/room-registry.ts';
import {routeConfig, runPlayer, type RunConfig} from '../run/run-config.ts';
import type {Sim, StepContext} from '../sim-types.ts';
import {SIM_TUNING} from '../sim-tuning.ts';
import {step} from '../step/step-order.ts';
import {makeSim} from '../world/sim-context.ts';
import {createWorld} from '../world/world-new.ts';
import type {World} from '../world/world-types.ts';

export interface CircuitKit {
  w: World; ctx: StepContext; sim(): Sim; step(n?: number, frames?: InputFrame[]): SimEvent[];
}

// A World for `config` (a solo route by default), with the given rooms and Dev Mode values.
export function circuitKit(config: RunConfig = routeConfig([runPlayer('P1')]), rooms: AnyRoomSim[] = [],
  values: Record<string, unknown> = {}, seed = 11): CircuitKit {
  const w = createWorld(config, seed);
  const tuning: TuningTable = buildTuningTable([...SIM_TUNING, ...rooms.flatMap(r => r.tuning)], values);
  const reg: RoomRegistry = makeRoomRegistry(rooms);
  const ctx: StepContext = {tuning, rooms: reg};
  return {
    w, ctx,
    sim: () => makeSim(w, ctx.tuning, reg),
    step: (n = 1, frames = [NEUTRAL_INPUT]) => {
      const events: SimEvent[] = [];
      for (let i = 0; i < n; i++) events.push(...step(w, frames, [], ctx));
      return events;
    },
  };
}

// A stand-in plug-in room with its catalogue row (and optionally a secret room row) and hooks.
export function stubRoom(entry: Partial<RoomEntry> & {id: string}, hooks: Partial<AnyRoomSim> = {},
  secretRoom: RoomEntry | null = null): AnyRoomSim {
  const row: RoomEntry = {name: entry.id.toUpperCase(), short: entry.id.toUpperCase(), tier: 3, theme: 'pit',
    kind: 'themed', color: '#ffffff', map: [0, 0], links: [], parent: null, secret: null, challenge: 'Play.',
    spawn: '', gun: null, doors: [0, 1, 2, 3], count: 10, vehicles: {}, hazard: null, rule: null, ...entry};
  return {id: row.id, entry: row, secretRoom, flags: {perksOff: false, ownsCombat: false, fullScreen: false,
    solo: false}, enemyTypes: {}, enemyNames: {}, tuning: [], guide: null, ruleCard: null, practice: [],
  devActions: [], keys: [], initRoom: () => null, ...hooks};
}

// A secret room row for a stub room.
export function stubSecret(id: string, parent: string, kind: RoomEntry['kind']): RoomEntry {
  return {id, name: id.toUpperCase(), short: id.toUpperCase(), tier: 0, theme: 'vault', kind, color: '#ffffff',
    map: [0, 0], links: [], parent, secret: null, challenge: 'Take it.', spawn: '', gun: null, doors: [], count: 0,
    vehicles: {}, hazard: null, rule: null};
}

export function eventsOfKind<K extends SimEvent['k']>(events: readonly SimEvent[], k: K): Extract<SimEvent, {k: K}>[] {
  return events.filter((e): e is Extract<SimEvent, {k: K}> => e.k === k);
}

// Steps until `done` holds or `max` steps pass; returns the steps taken.
export function stepUntil(kit: CircuitKit, done: () => boolean, max = 6000): number {
  let n = 0;
  while (!done() && n < max) { kit.step(); n++; }
  return n;
}
