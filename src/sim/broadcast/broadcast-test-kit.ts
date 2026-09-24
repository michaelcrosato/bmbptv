// Test helpers for this folder: a Sim on a fresh route World, and a way to let air time pass.
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import type {SimEvent} from '../events.ts';
import type {AnyRoomSim, RoomRegistry} from '../rooms/room-contract.ts';
import {routeConfig, runPlayer, type RunConfig} from '../run/run-config.ts';
import type {Sim} from '../sim-types.ts';
import {makeSim} from '../world/sim-context.ts';
import {createWorld} from '../world/world-new.ts';
import {BROADCAST_TUNING} from './broadcast-tuning.ts';
import {pumpVoice} from './voice-schedule.ts';

export function broadcastSim(rooms: readonly AnyRoomSim[] = [], config?: RunConfig,
  tuning: Record<string, unknown> = {}): Sim {
  const reg: RoomRegistry = {get: id => rooms.find(r => r.id === id), all: () => rooms};
  const w = createWorld(config ?? routeConfig([runPlayer('P1')]), 7);
  w.tick = 1;
  return makeSim(w, buildTuningTable(BROADCAST_TUNING.decls, tuning), reg);
}

// n steps of air time, pumping the voice schedule each step (what the step order does).
export function airSteps(s: Sim, n: number): void {
  for (let i = 0; i < n; i++) { s.w.tick++; pumpVoice(s); }
}

export function showEvents<K extends SimEvent['k']>(s: Sim, k: K): Extract<SimEvent, {k: K}>[] {
  return s.events.filter((e): e is Extract<SimEvent, {k: K}> => e.k === k);
}

export const voiceNames = (s: Sim): string[] => showEvents(s, 'voice').map(e => e.clip);
