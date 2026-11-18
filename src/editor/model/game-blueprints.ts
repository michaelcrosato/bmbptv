// The game's own combat rooms as editor rooms ("Game rooms" in the library): each data room that uses a shared spawn
// mix, built from its catalogue row, its spawn profile and its mix rows in content/rooms. Editing one and saving
// makes a copy; the game's rooms never change.
import {
  DATA_ROOMS, DEFAULT_PROFILE_ROOM, HAZARD_INTERVALS, PLAN_DEFAULTS, SPAWN_MIXES, SPAWN_PROFILES, type RoomEntry,
} from '../../content/content-api.ts';
import {lineText} from '../../lang/lang-api.ts';
import {roomName} from '../../sim/sim-api.ts';
import type {EditorRoom} from './room-shape.ts';

export interface GameBlueprint { room: EditorRoom; secret: boolean }

function blueprintOf(row: RoomEntry): EditorRoom | null {
  const mixes = SPAWN_MIXES[row.id];
  const profile = SPAWN_PROFILES[row.id] ?? SPAWN_PROFILES[DEFAULT_PROFILE_ROOM];
  if (!mixes || !profile || row.kind !== 'combat') return null;
  const vehicles = Object.entries(row.vehicles).map(([at, type]) => ({type, at: Number(at), every: 0}));
  const d = PLAN_DEFAULTS;
  return {
    id: row.id, source: row.id, name: lineText(roomName(row)), arena: row.theme, color: row.color,
      weapon: row.gun ?? 'none',
    entry: 2, hazard: row.hazard ?? 'none', hazardInterval: HAZARD_INTERVALS[row.hazard ?? 'air'] ?? 6.8,
    supplies: d.supplies, supplyInterval: d.supplyInterval, mode: 'adaptive', duration: profile.seconds,
    cap: profile.cap, burst: profile.burst, interval: profile.interval, startDelay: d.startDelay, warning: d.warning,
    surge: d.surge, adaptivePace: d.adaptivePace, doors: [...row.doors], doorMode: d.doorMode,
    doorBatch: mixes.doorBatch ?? 1, avoidPlayer: d.avoidPlayer, cycle: row.count, target: [...profile.target],
    mix: mixes.mix.map(([type, weight, from]) => ({type, weight, from})),
    overrides: [...vehicles, ...(mixes.overrides ?? []).map(([type, at, every]) => ({type, at, every}))],
    // A timed-waves starting point, used only if the mode is switched.
    waves: [{type: 'grunt', at: 0, every: 5, until: Math.min(30, profile.seconds), count: 4, doors: [...row.doors]}],
    initialEnemies: [],
  };
}

let cache: GameBlueprint[] | null = null;

// In mix-table order: the route rooms, then their secret rooms.
export function gameBlueprints(): readonly GameBlueprint[] {
  if (!cache) {
    cache = [];
    for (const id of Object.keys(SPAWN_MIXES)) {
      const row = DATA_ROOMS.find(r => r.id === id);
      const room = row ? blueprintOf(row) : null;
      if (row && room) cache.push({room, secret: row.parent !== null});
    }
  }
  return cache;
}

export function gameBlueprint(id: string | null): GameBlueprint | undefined {
  return id === null ? undefined : gameBlueprints().find(b => b.room.id === id);
}

export function isBlueprintId(id: string): boolean { return gameBlueprints().some(b => b.room.id === id); }
