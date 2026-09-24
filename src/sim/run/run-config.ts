// Every way to play is a run config: plain data, recorded in sessions. The simulation branches only on these fields.
import type {PerkId, RoomId, Side, WeaponId} from '../world/world-types.ts';

export type RunKind =
  | 'route'     // the 9-level show, solo or co-op; counts toward records
  | 'practice'  // one themed room from its guide screen, solo; no records
  | 'dev'       // a Dev Mode test (one room or the room tour), solo; Dev values apply; no records
  | 'editor'    // an editor test of a room from the library, solo; no records
  | 'demo';     // the title-screen demo, played by a simple seeded bot; silent

export interface RunPlayer { name: string; perk: PerkId | null }

export interface RunConfig {
  kind: RunKind;
  players: RunPlayer[];      // 1..4 slots, in pid order
  online: boolean;           // co-op over the network (the host runs this World)
  startRoom: RoomId;
  entry: Side;
  lives: number;             // each player's starting lives
  weapon: WeaponId;          // starting weapon
  loadout: string;           // a themed room's practice loadout id, or ''
  tour: boolean;             // Dev Mode's "play all maps"
  skipIntro: boolean;        // skip room and boss introductions (Dev Mode)
  editorRoom: unknown;       // an editor test's room data (schema-checked by the editor), or null
  records: boolean;          // whether the run counts toward player records
}

// The show: the contestants walk on from the stage and enter the Money Pit by its west door.
export function routeConfig(players: RunPlayer[], online = false): RunConfig {
  return {kind: 'route', players, online, startRoom: 'money', entry: 3, lives: 3, weapon: 'blaster', loadout: '',
    tour: false, skipIntro: false, editorRoom: null, records: true};
}

export function practiceConfig(room: RoomId, name: string, lives = 5, weapon: WeaponId = 'blaster',
  loadout = ''): RunConfig {
  return {kind: 'practice', players: [{name, perk: null}], online: false, startRoom: room, entry: 2, lives, weapon,
    loadout, tour: false, skipIntro: false, editorRoom: null, records: false};
}

export function demoConfig(): RunConfig {
  return {kind: 'demo', players: [{name: 'DEMO', perk: null}], online: false, startRoom: 'money', entry: 2, lives: 99,
    weapon: 'blaster', loadout: '', tour: false, skipIntro: true, editorRoom: null, records: false};
}

// An editor test: the editor's room (its checked room shape, with id and entry door) played solo with a stored wipe.
export function editorConfig(room: {id: string; entry?: number}, name: string, perk: PerkId | null = 'A'): RunConfig {
  const e = room.entry;
  return {kind: 'editor', players: [{name, perk}], online: false, startRoom: room.id,
    entry: e === 0 || e === 1 || e === 3 ? e : 2, lives: 3, weapon: 'blaster', loadout: '', tour: false,
    skipIntro: false, editorRoom: room, records: false};
}
