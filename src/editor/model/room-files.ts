// Room files: {"format": "bmbp-room", "version": 3, "room": {...}}. Versions 1 and 2 (the previous game's exports)
// read the same way; version 1 predates starting enemies. Version 3 marks the rebuilt rules (a mode checks only what it
// uses), so an older game may refuse a version 3 file.
import {t} from '../../lang/lang-api.ts';
import {EDITOR_LIMITS} from './editor-tables.data.ts';
import {finiteEditorRoom, readEditorRoom, type EditorRoom, type EditorRoomRead} from './room-shape.ts';

export const ROOM_FILE_FORMAT = 'bmbp-room';
export const ROOM_FILE_VERSION = 3;
const READABLE_VERSIONS = [1, 2, 3];

export function roomFileText(room: EditorRoom): string {
  return JSON.stringify({format: ROOM_FILE_FORMAT, version: ROOM_FILE_VERSION, room: finiteEditorRoom(room)}, null, 2);
}

// The room name, lower-cased, with runs of other characters as hyphens.
export function roomFileName(room: EditorRoom): string {
  const base = room.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return `${base || 'room'}.room.json`; // lines-ok a file name
}

export function roomUtf8Bytes(text: string): number { return new TextEncoder().encode(text).length; }

// Read a pasted or opened room file. Every import becomes a new draft, so the file's ID is replaced by newId.
export function parseRoomFile(raw: string, newId: string): EditorRoomRead {
  if (roomUtf8Bytes(raw) > EDITOR_LIMITS.fileBytes) {
    return {ok: false, error: t('editor.file_too_big')};
  }
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return {ok: false, error: t('editor.file.not_json')}; }
  const file = data as {format?: unknown; version?: unknown; room?: unknown} | null;
  if (!file || typeof file !== 'object' || file.format !== ROOM_FILE_FORMAT ||
    !READABLE_VERSIONS.includes(file.version as number)) {
    return {ok: false, error: t('editor.file.not_room')};
  }
  if (!file.room || typeof file.room !== 'object' || Array.isArray(file.room)) {
    return {ok: false, error: t('editor.file.empty')};
  }
  return readEditorRoom({...file.room, id: newId});
}

// A backup of stored rows that could not be loaded, exactly as they are stored.
export function keptRowsText(rows: readonly unknown[]): string {
  return JSON.stringify({format: 'bmbp-room-backup', version: 1, rows}, null, 2);
}
