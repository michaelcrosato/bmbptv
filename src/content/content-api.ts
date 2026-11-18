// The content contract: data many slices share. Plain values only; the simulation, render and UI read it.
export {PIXEL_FONT, PIXEL_MARKS} from './font.data.ts';
export {CIRCUIT_ROUTE, DATA_ROOMS} from './rooms/data-rooms.data.ts';
export type {DoorSide, RoomHazard, RoomEntry, RoomKind, SecretRule} from './room-entry.ts';
export {DEFAULT_PROFILE_ROOM, DEV_DOOR_CHOICES, DEV_DOOR_PATTERNS, DEV_MIX_CHOICES, DEV_TOUR_ORDER, HAZARD_INTERVALS,
  PLAN_DEFAULTS, SPAWN_MIXES, SPAWN_PROFILES} from './rooms/spawn-plans.data.ts';
export {CLEAN_SWEEP_BONUS, LOUNGE_SUPPLIES, PRIZE_GRACE_SECONDS, PRIZE_GRIDS, PRIZE_TIMERS,
  VAULT_LAYOUT} from './rooms/prize-rooms.data.ts';
export type {MixData, PlanDefaults, PlanEnemy, PlanMixRow, PlanMode, PlanOverride, PlanWave, SpawnPlan,
  SpawnProfile} from './rooms/room-plans.ts';
