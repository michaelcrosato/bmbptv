// The room editor's library: rooms the player made. Each room keeps the data format version it was written in
// (1 and 2 are the legacy editor's formats), so the editor can upgrade or keep it. A room the editor cannot load
// stays stored exactly as it is; the editor decides what loads. Here only the shape and the limits are checked.
import type {RoomLibrary, SaveKey, SavedRoom} from './persistence-types.ts';

export const ROOM_LIBRARY_LIMITS = {rooms: 50, depth: 10, items: 20_000, text: 1000} as const;

function bounded(v: unknown, depth: number): boolean {
  if (v === null || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string') return v.length <= ROOM_LIBRARY_LIMITS.text;
  if (depth >= ROOM_LIBRARY_LIMITS.depth || typeof v !== 'object') return false;
  const items = Array.isArray(v) ? v : Object.values(v as object);
  return items.length <= ROOM_LIBRARY_LIMITS.items && items.every(item => bounded(item, depth + 1));
}

export function savedRoomFrom(raw: unknown): SavedRoom | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const {version, room} = raw as {version?: unknown; room?: unknown};
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1 || version > 999) return undefined;
  return room !== undefined && bounded(room, 0) ? {version, room} : undefined;
}

// The whole library fails only when its shape is wrong; that keeps it untouched rather than dropping rooms.
export function roomLibraryFrom(raw: unknown): RoomLibrary | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const rooms = (raw as {rooms?: unknown}).rooms;
  if (!Array.isArray(rooms) || rooms.length > ROOM_LIBRARY_LIMITS.rooms) return undefined;
  const out: SavedRoom[] = [];
  for (const r of rooms) {
    const room = savedRoomFrom(r);
    if (!room) return undefined;
    out.push(room);
  }
  return {rooms: out};
}

export const roomLibraryKey: SaveKey<RoomLibrary> = {
  name: 'bmbp2-rooms', version: 1, maxBytes: 2_500_000, defaults: () => ({rooms: []}),
  read: raw => roomLibraryFrom(raw),
};
