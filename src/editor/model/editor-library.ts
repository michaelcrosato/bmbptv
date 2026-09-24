// The room library on this device (persistence's room library key). Saved rooms that do not load are kept exactly as
// stored and written back with every save; a library that cannot be read at all is never written over. The stored
// data is read again before every change, so two open tabs do not undo each other's saves.
import {roomLibraryKey, type SavedRoom, type Store} from '../../persistence/persistence-api.ts';
import {EDITOR_LIMITS} from './editor-tables.data.ts';
import {isBlueprintId} from './game-blueprints.ts';
import {ROOM_FILE_VERSION} from './room-files.ts';
import {finiteEditorRoom, readEditorRoom, type EditorRoom} from './room-shape.ts';

export type EditorLibraryResult = {ok: true; room?: EditorRoom; message: string} | {ok: false; message: string};

export const EDITOR_LIBRARY_TEXT = {
  unreadable: 'Your saved rooms could not be read, so saving is off to keep them safe. ' +
    'Export your room to keep a copy.',
  newer: 'Your saved rooms were saved by a newer version of the game, so saving is off to keep them safe. ' +
    'Export your room to keep a copy.',
  blocked: 'Browser storage is unavailable or full. Export your room to keep a copy.',
  full: 'Your library holds 50 rooms. Export or delete a room to make space.',
  saved: 'Saved on this device.',
  deleted: 'Room deleted from this device.',
} as const;

export class EditorLibrary {
  rooms: EditorRoom[] = [];
  kept: SavedRoom[] = [];            // stored rooms that did not load (damaged, from a newer game, or a clashing ID)
  locked: 'unreadable' | 'newer' | null = null;
  private readonly store: Store;

  constructor(store: Store) {
    this.store = store;
    this.refresh();
  }

  refresh(): void {
    const lib = this.store.load(roomLibraryKey), state = this.store.state(roomLibraryKey);
    this.locked = state === 'unreadable' || state === 'newer' ? state : null;
    const rooms: EditorRoom[] = [], kept: SavedRoom[] = [], seen = new Set<string>();
    for (const saved of lib.rooms) {
      const read = saved.version <= ROOM_FILE_VERSION ? readEditorRoom(saved.room) : null;
      if (!read?.ok || isBlueprintId(read.room.id) || seen.has(read.room.id)) { kept.push(saved); continue; }
      seen.add(read.room.id);
      rooms.push(read.room);
    }
    this.rooms = rooms;
    this.kept = kept;
  }

  find(id: string): EditorRoom | undefined { return this.rooms.find(r => r.id === id); }

  // What the player should know about the library when the editor opens ('' when all is well).
  notice(): string {
    if (this.locked) return EDITOR_LIBRARY_TEXT[this.locked];
    const n = this.kept.length;
    if (!n) return '';
    return n === 1 ? '1 saved room could not be loaded. It stays saved on this device.'
      : `${n} saved rooms could not be loaded. They stay saved on this device.`;
  }

  // Save (add or replace by ID). The room must already be valid; a game room's ID must already be replaced.
  save(room: EditorRoom): EditorLibraryResult {
    this.refresh();
    if (this.locked) return {ok: false, message: EDITOR_LIBRARY_TEXT[this.locked]};
    const others = this.rooms.filter(r => r.id !== room.id);
    if (others.length + this.kept.length >= EDITOR_LIMITS.rooms) return {ok: false, message: EDITOR_LIBRARY_TEXT.full};
    const next = [...others, finiteEditorRoom(room)];
    if (!this.write(next, this.kept)) return {ok: false, message: EDITOR_LIBRARY_TEXT.blocked};
    this.rooms = next;
    return {ok: true, room: finiteEditorRoom(room), message: EDITOR_LIBRARY_TEXT.saved};
  }

  remove(id: string): EditorLibraryResult {
    this.refresh();
    if (this.locked) return {ok: false, message: EDITOR_LIBRARY_TEXT[this.locked]};
    const next = this.rooms.filter(r => r.id !== id);
    if (!this.write(next, this.kept)) return {ok: false, message: EDITOR_LIBRARY_TEXT.blocked};
    this.rooms = next;
    return {ok: true, message: EDITOR_LIBRARY_TEXT.deleted};
  }

  // Delete the stored rooms that could not be loaded (the player chose to, after downloading them).
  dropKept(): EditorLibraryResult {
    this.refresh();
    if (this.locked) return {ok: false, message: EDITOR_LIBRARY_TEXT[this.locked]};
    if (!this.write(this.rooms, [])) return {ok: false, message: EDITOR_LIBRARY_TEXT.blocked};
    this.kept = [];
    return {ok: true, message: 'Rooms that could not be loaded were removed from this device.'};
  }

  // An unreadable library: keep its text under a backup key and start an empty one.
  startFresh(): EditorLibraryResult {
    if (!this.locked) return {ok: true, message: ''};
    const backup = this.store.quarantine(roomLibraryKey);
    if (backup === null) return {ok: false, message: EDITOR_LIBRARY_TEXT.blocked};
    this.refresh();
    return {ok: true, message: `Started a new room library. The old one stays on this device as "${backup}".`};
  }

  private write(rooms: readonly EditorRoom[], kept: readonly SavedRoom[]): boolean {
    const stored = rooms.map(room => ({version: ROOM_FILE_VERSION, room}));
    return this.store.save(roomLibraryKey, {rooms: [...stored, ...kept]});
  }
}
