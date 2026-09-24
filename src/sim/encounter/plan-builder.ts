// A room's spawn plan: the editor's plan in an editor test, else built from the room's catalogue row (doors, cycle,
// vehicle slots) plus its profile and mix rows. Rooms without a profile row use the default room's pacing.
import {DEFAULT_PROFILE_ROOM, DEV_DOOR_PATTERNS, HAZARD_INTERVALS, PLAN_DEFAULTS, SPAWN_MIXES, SPAWN_PROFILES,
  type DoorSide, type PlanOverride, type SpawnPlan, type SpawnProfile} from '../../content/content-api.ts';
import {roomEntry, testRoomOf} from '../circuit/room-lookup.ts';
import {roomTune} from '../circuit/room-tuning.ts';
import {cardOn} from '../contestant/challenge-cards.ts';
import type {Sim} from '../sim-types.ts';
import {LIMITS} from '../world/limits.ts';
import {tune} from '../world/sim-context.ts';
import type {RoomId} from '../world/world-types.ts';
import {SPAWN_TUNING} from './encounter-tuning.ts';

const ALL_DOORS: readonly DoorSide[] = [0, 1, 2, 3];

export function spawnPlanFor(s: Sim, id: RoomId): SpawnPlan {
  const test = testRoomOf(s);
  if (test && test.entry.id === id) return test.plan;
  const entry = roomEntry(s, id), data = SPAWN_MIXES[id];
  const profile = SPAWN_PROFILES[id] ?? SPAWN_PROFILES[DEFAULT_PROFILE_ROOM] as SpawnProfile;
  const vehicles: PlanOverride[] = Object.entries(entry.vehicles)
    .map(([at, type]) => ({type, at: Number(at), every: 0}));
  const extra: PlanOverride[] = (data?.overrides ?? []).map(([type, at, every]) => ({type, at, every}));
  return {
    mode: 'adaptive', duration: profile.seconds, target: profile.target, cap: profile.cap, burst: profile.burst,
    interval: profile.interval, ...PLAN_DEFAULTS,
    doors: entry.doors.length ? entry.doors : ALL_DOORS, doorBatch: data?.doorBatch ?? 1,
    cycle: Math.max(1, entry.count), mix: (data?.mix ?? []).map(([type, weight, from]) => ({type, weight, from})),
    overrides: [...vehicles, ...extra], waves: [], initialEnemies: [],
    hazardInterval: entry.hazard ? HAZARD_INTERVALS[entry.hazard] ?? 6.8 : 6.8,
  };
}

// This step's pacing: the plan's numbers, or Dev Mode's per-room values (targets and groups never above the cap;
// the arrival frequency multiplier shortens the interval).
export interface LiveProfile { low: number; high: number; cap: number; burst: number; interval: number }
export function liveProfile(s: Sim, id: RoomId, plan: SpawnPlan): LiveProfile {
  const more = crowdFactor(s);
  const cap = Math.min(LIMITS.enemies, Math.max(1, roomTune(s, id, 'cap', plan.cap) * more));
  const low = Math.min(cap, roomTune(s, id, 'low', plan.target[0]) * more);
  const high = Math.max(low, Math.min(cap, roomTune(s, id, 'high', plan.target[1]) * more));
  const burst = Math.min(cap, roomTune(s, id, 'burst', plan.burst) * more);
  const interval = roomTune(s, id, 'interval', plan.interval) / Math.max(0.1, tune(s, SPAWN_TUNING.keys.rate));
  return {low, high, cap, burst, interval};
}

// We Pissed Them Off: twice the enemies in each room (more at once, bigger groups, twice the scheduled rows).
export function crowdFactor(s: Sim): number { return cardOn(s, 'pissedOff') ? 2 : 1; }

// The doors arrivals use (Dev Mode can replace the room's pattern).
export function arrivalDoors(s: Sim, id: RoomId, plan: SpawnPlan): readonly DoorSide[] {
  const choice = roomTune(s, id, 'doors', 'original');
  return DEV_DOOR_PATTERNS[choice] ?? plan.doors;
}
