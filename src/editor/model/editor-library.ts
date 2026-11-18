// The room library on this device (persistence's room library key). Saved rooms that do not load are kept exactly as
// stored and written back with every save; a library that cannot be read at all is never written over. The stored
// data is read again before every change, so two open tabs do not undo each other's saves.
import {roomLibraryKey, type SavedRoom, type Store} from '../../persistence/persistence-api.ts';
import {t} from '../../lang/lang-api.ts';
import {EDITOR_LIMITS} from './editor-tables.data.ts';
import {isBlueprintId} from './game-blueprints.ts';
import {ROOM_FILE_VERSION} from './room-files.ts';
import {finiteEditorRoom, readEditorRoom, type EditorRoom} from './room-shape.ts';

export type EditorLibraryResult = {ok: true; room?: EditorRoom; message: string} | {ok: false; message: string};

// What saving says, by outcome: line ids, shown in the player's language.
const SAVE_LINES = {
  unreadable: 'editor.save.unreadable', newer: 'editor.save.newer', blocked: 'editor.save.blocked',
  full: 'editor.save.full', saved: 'editor.save.saved', deleted: 'editor.save.deleted',
} as const;
const said = (k: keyof typeof SAVE_LINES): string => t(SAVE_LINES[k]);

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
    if (this.locked) return said(this.locked);
    const n = this.kept.length;
    return n ? t('editor.kept.notice', {count: n}) : '';
  }

  // Save (add or replace by ID). The room must already be valid; a game room's ID must already be replaced.
  save(room: EditorRoom): EditorLibraryResult {
    this.refresh();
    if (this.locked) return {ok: false, message: said(this.locked)};
    const others = this.rooms.filter(r => r.id !== room.id);
    if (others.length + this.kept.length >= EDITOR_LIMITS.rooms) return {ok: false, message: said('full')};
    const next = [...others, finiteEditorRoom(room)];
    if (!this.write(next, this.kept)) return {ok: false, message: said('blocked')};
    this.rooms = next;
    return {ok: true, room: finiteEditorRoom(room), message: said('saved')};
  }

  remove(id: string): EditorLibraryResult {
    this.refresh();
    if (this.locked) return {ok: false, message: said(this.locked)};
    const next = this.rooms.filter(r => r.id !== id);
    if (!this.write(next, this.kept)) return {ok: false, message: said('blocked')};
    this.rooms = next;
    return {ok: true, message: said('deleted')};
  }

  // Delete the stored rooms that could not be loaded (the player chose to, after downloading them).
  dropKept(): EditorLibraryResult {
    this.refresh();
    if (this.locked) return {ok: false, message: said(this.locked)};
    if (!this.write(this.rooms, [])) return {ok: false, message: said('blocked')};
    this.kept = [];
    return {ok: true, message: t('editor.kept.removed')};
  }

  // An unreadable library: keep its text under a backup key and start an empty one.
  startFresh(): EditorLibraryResult {
    if (!this.locked) return {ok: true, message: ''};
    const backup = this.store.quarantine(roomLibraryKey);
    if (backup === null) return {ok: false, message: said('blocked')};
    this.refresh();
    return {ok: true, message: t('editor.fresh.started', {backup})};
  }

  private write(rooms: readonly EditorRoom[], kept: readonly SavedRoom[]): boolean {
    const stored = rooms.map(room => ({version: ROOM_FILE_VERSION, room}));
    return this.store.save(roomLibraryKey, {rooms: [...stored, ...kept]});
  }
}
