// Room records: what the team did in each room this run (cleared, gift taken, secret flags and the stats the secret
// rules read). Writers: combat (kills, chain, vehicles, air, fire, score), pickups (prizes), players (damageHits,
// deaths), perks (wipes), run (continues), the circuit (time, flags). Reads never create a record.
import type {Sim} from '../sim-types.ts';
import {newRoomRecord} from '../world/world-new.ts';
import type {RoomId, RoomRecord, World} from '../world/world-types.ts';

// The record to write to, created on first use.
export function roomRecord(s: Sim, id: RoomId = s.w.circuit.current): RoomRecord {
  return (s.w.circuit.records[id] ??= newRoomRecord());
}

const EMPTY: RoomRecord = Object.freeze({...newRoomRecord(), extra: Object.freeze({})}) as RoomRecord;

// The record to read: the room's own, or a shared empty one (never stored, so reading adds nothing to the World).
export function peekRecord(w: World, id: RoomId = w.circuit.current): RoomRecord {
  return w.circuit.records[id] ?? EMPTY;
}
