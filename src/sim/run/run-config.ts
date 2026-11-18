// Every way to play is a run config: plain data, recorded in sessions. The simulation branches only on these fields.
import type {CardId} from '../contestant/challenge-cards.data.ts';
import type {ContestantBuild} from '../contestant/contestant-types.ts';
import type {PerkId, RoomId, Side, WeaponId} from '../world/world-types.ts';

export type RunKind =
  | 'route'     // the 9-level show, solo or co-op; counts toward records
  | 'practice'  // one themed room from its guide screen, solo; no records
  | 'dev'       // a Dev Mode test (one room or the room tour), solo; Dev values apply; no records
  | 'editor'    // an editor test of a room from the library, solo; no records
  | 'demo'      // the title-screen demo, played by a simple seeded bot; silent
  | 'moment';   // one of 52in1's moments: a few seconds of one room with one goal, solo (sim/moments/); no records

// A contestant: name, equipped perks and upgrades (null: the starting contestant's, as in tests and Dev Mode).
export interface RunPlayer { name: string; perks: PerkId[]; build: ContestantBuild | null }
export function runPlayer(name: string, perks: PerkId[] = [], build: ContestantBuild | null = null): RunPlayer {
  return {name, perks, build};
}

export interface RunConfig {
  kind: RunKind;
  players: RunPlayer[];      // 1..4 slots, in pid order
  online: boolean;           // co-op over the network (the host runs this World)
  startRoom: RoomId;
  entry: Side;
  health: number;            // starting HP for players without upgrades (a build's Health replaces it)
  weapon: WeaponId;          // starting weapon
  cards: CardId[];           // the team's Challenge Cards (route runs)
  loadout: string;           // a themed room's practice loadout id, or ''
  tour: boolean;             // Dev Mode's "play all maps"
  skipIntro: boolean;        // skip room and boss introductions (Dev Mode)
  editorRoom: unknown;       // an editor test's room data (schema-checked by the editor), or null
  records: boolean;          // whether the run counts toward player records
  moment: string;            // a moment run's moment id (sim/moments/moments.data.ts), or ''
}

// The show: the contestants walk on from the stage and enter the Money Pit by its west door.
export function routeConfig(players: RunPlayer[], online = false, cards: CardId[] = []): RunConfig {
  return {kind: 'route', players, online, startRoom: 'money', entry: 3, health: 3, weapon: 'blaster', cards,
    loadout: '', tour: false, skipIntro: false, editorRoom: null, records: true, moment: ''};
}

export function practiceConfig(room: RoomId, name: string, health = 5, weapon: WeaponId = 'blaster',
  loadout = ''): RunConfig {
  return {kind: 'practice', players: [{name, perks: [], build: null}], online: false, startRoom: room, entry: 2,
    health, weapon, cards: [], loadout, tour: false, skipIntro: false, editorRoom: null, records: false, moment: ''};
}

export function demoConfig(): RunConfig {
  return {kind: 'demo', players: [{name: 'DEMO', perks: [], build: null}], online: false, startRoom: 'money',
    entry: 2, health: 99, weapon: 'blaster', cards: [], loadout: '', tour: false, skipIntro: true, editorRoom: null,
    records: false, moment: ''};
}

// An editor test: the editor's room (its checked room shape, with id and entry door) played solo with Deep Pockets and
// a stored Bingo.
export function editorConfig(room: {id: string; entry?: number}, name: string,
  perk: PerkId | null = 'deepPockets'): RunConfig {
  const e = room.entry;
  return {kind: 'editor', players: [{name, perks: perk ? [perk] : [], build: null}], online: false,
    startRoom: room.id, entry: e === 0 || e === 1 || e === 3 ? e : 2, health: 3, weapon: 'blaster', cards: [],
    loadout: '', tour: false, skipIntro: false, editorRoom: room, records: false, moment: ''};
}
