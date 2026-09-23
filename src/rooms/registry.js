import { experimentRoom } from './experiment/plugin.js';
import { isX } from './experiment/room.js';
import { gauntletRoom } from './gauntlet/plugin.js';
import { isGauntlet } from './gauntlet/room.js';
import { geometryRoom } from './geometry/plugin.js';
import { isGeoRoom } from './geometry/room.js';
import { haloRoom } from './halo/plugin.js';
import { isHalo } from './halo/room.js';
import { robotronRoom } from './robotron/plugin.js';
import { isRobotron } from './robotron/room.js';
import { tiltRoom } from './tilt/plugin.js';
import { isTilt } from './tilt/room.js';
// ROOM PLUGINS. The one place that knows which themed room is being played. Shared code calls activeRoom() and uses
// that room's hooks (listed in src/rooms/AGENTS.md) instead of testing isHalo()/isTilt()/... itself. The circuit
// arenas, the Vault and the House have no plugin: activeRoom() is null there and shared code does its default.
// Every room plugin, for questions about rooms other than the current one (e.g. whose enemy is this?).
// Filled on first use: the plugins live in modules that may not have loaded when this one does. The order matters only
// where rooms build on one another: setup (each room's Try button goes after the previous one) and the dev schema.
/** @type {RoomPlugin[]} */
export const ROOM_PLUGIN_LIST = [];
export function roomPlugins() {
  if (!ROOM_PLUGIN_LIST.length)
    ROOM_PLUGIN_LIST.push(gauntletRoom, tiltRoom, robotronRoom, haloRoom, experimentRoom, geometryRoom);
  return ROOM_PLUGIN_LIST;
}
// The room an enemy type belongs to (its plugin's ownsEnemy), wherever the enemy happens to be.
/** @type {Map<string, RoomPlugin | null>} */
export const ENEMY_HOMES = new Map();
/** @param {string} type */
export function enemyHome(type) {
  if (!ENEMY_HOMES.has(type)) ENEMY_HOMES.set(type, roomPlugins().find((r) => r.ownsEnemy?.(type)) ?? null);
  return ENEMY_HOMES.get(type);
}
// The plugin of a themed room by its id ('tilt', 'powder'...), or null for the circuit arenas and secret rooms.
/** @param {string} id */
export function roomById(id) {
  return roomPlugins().find((r) => (r.ownsRoom ? r.ownsRoom(id) : r.id === id)) ?? null;
}
export function activeRoom() {
  if (isX()) return experimentRoom;
  if (isHalo()) return haloRoom;
  if (isRobotron()) return robotronRoom;
  if (isTilt()) return tiltRoom;
  if (isGauntlet()) return gauntletRoom;
  if (isGeoRoom()) return geometryRoom;
  return null;
}
