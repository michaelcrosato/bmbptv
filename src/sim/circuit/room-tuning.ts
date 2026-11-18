// Per-room tuning (Dev Mode's rooms tab): arrival pacing, enemy mix, doors, supplies, floor attacks, the first
// weapon supply and prize-room timers. Keys keep the legacy names: room.<id>.<name>. Every data room declares its
// own; a plug-in room may declare the same names in its tuning list, and they are read the same way.
import {DATA_ROOMS, DEV_DOOR_CHOICES, DEV_MIX_CHOICES, HAZARD_INTERVALS, PLAN_DEFAULTS, PRIZE_TIMERS,
  SPAWN_PROFILES, type RoomEntry} from '../../content/content-api.ts';
import {defineTuning, type TuningDecl, type TuningKey, type TuningSpec, type TuningValue} from
  '../../tuning/tuning-api.ts';
import {WEAPON_TABLE} from '../weapons/weapons.data.ts';
import {tune, type Sim} from '../world/sim-context.ts';

const TAB = 'rooms';
// Dev Mode's own words: guns by their tuning group name, and each room's group as room:<id> (the panel shows the
// room's name there).
const GUN_CHOICES: Record<string, string> = Object.fromEntries(
  Object.entries(WEAPON_TABLE).map(([id, gun]) => [id, gun.group]));
const roomGroup = (entry: RoomEntry): string => `room:${entry.id}`;

function profileSpecs(entry: RoomEntry): Record<string, TuningSpec> {
  const e = SPAWN_PROFILES[entry.id];
  if (!e) return {};
  const g = {tab: TAB, group: roomGroup(entry)};
  return {
    seconds: {type: 'num', def: e.seconds, min: 1, max: 600, step: 1, unit: 's', label: 'Arrival duration',
      when: 'Restart room', ...g},
    low: {type: 'num', def: e.target[0], min: 1, max: 150, step: 1, unit: 'enemies', label: 'Early target count',
      when: 'Next group', ...g},
    high: {type: 'num', def: e.target[1], min: 1, max: 150, step: 1, unit: 'enemies', label: 'Late target count',
      when: 'Next group', ...g},
    cap: {type: 'num', def: e.cap, min: 1, max: 200, step: 1, unit: 'enemies', label: 'Maximum active enemies',
      when: 'Next spawn', ...g},
    burst: {type: 'num', def: e.burst, min: 1, max: 30, step: 1, unit: 'enemies', label: 'Base group size',
      when: 'Next group', ...g},
    interval: {type: 'num', def: e.interval, min: 0.1, max: 15, step: 0.05, unit: 's', label: 'Base group interval',
      when: 'Next group', help: 'Adaptive pacing and group warning time also affect arrivals.', ...g},
    mix: {type: 'select', def: 'room', options: DEV_MIX_CHOICES, label: 'Enemy mix', when: 'Next spawn', ...g},
    doors: {type: 'select', def: 'original', options: DEV_DOOR_CHOICES, label: 'Arrival doors', when: 'Next group',
      ...g},
    supply: {type: 'num', def: PLAN_DEFAULTS.supplyInterval, min: 0.5, max: 120, step: 0.5, unit: 's',
      label: 'Time between weapon supplies', when: 'Next supply', ...g},
  };
}

function timerSpecs(entry: RoomEntry): Record<string, TuningSpec> {
  const timer = PRIZE_TIMERS[entry.kind];
  if (timer === undefined) return {};
  return {bonus: {type: 'num', def: timer, min: 1, max: 300, step: 1, unit: 's', label: 'Prize room timer',
    when: 'Restart room', tab: TAB, group: roomGroup(entry)}};
}

function roomSpecs(entry: RoomEntry): Record<string, TuningSpec> {
  const g = {tab: TAB, group: roomGroup(entry)}, specs = {...profileSpecs(entry), ...timerSpecs(entry)};
  if (entry.gun) {
    specs.gun = {type: 'select', def: entry.gun, options: GUN_CHOICES, label: 'First weapon supply',
      when: 'Restart room', ...g};
  }
  if (entry.hazard) {
    specs.hazard = {type: 'num', def: HAZARD_INTERVALS[entry.hazard] ?? 6.8, min: 0.5, max: 60, step: 0.1, unit: 's',
      label: 'Time between floor attacks', when: 'Next attack', ...g};
  }
  return specs;
}

// Every data room's declarations, in catalogue order.
export const ROOM_TUNING: readonly TuningDecl[] = DATA_ROOMS.flatMap(r => defineTuning(`room.${r.id}`,
  roomSpecs(r)).decls);

// A plug-in room's timed secret prize room (the Fuse Box, Lost and Found...) declares its own timer with this, in the
// room's tuning list: room.<id>.bonus, 12 s, as the legacy Coin Return. Nothing for rooms without a timer.
export function prizeRoomTuning(entry: RoomEntry): readonly TuningDecl[] {
  return defineTuning(`room.${entry.id}`, timerSpecs(entry)).decls;
}

// A room value: the Dev Mode value when one is set, else the room's own value (a plan, a catalogue row).
export function roomTune<T extends TuningValue>(s: Sim, id: string, name: string, own: T): T {
  const key: TuningKey<T> = {key: `room.${id}.${name}`, def: own};
  return Object.hasOwn(s.tuning.values, key.key) ? tune(s, key) : own;
}

// A shared value that a plan may set (spawn.warning, spawn.surge...): the Dev Mode value when set, else the plan's.
export function tunedOr<T extends TuningValue>(s: Sim, key: TuningKey<T>, own: T): T {
  return Object.hasOwn(s.tuning.values, key.key) ? tune(s, key) : own;
}
