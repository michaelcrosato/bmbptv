// The editor's state between opens (until the page reloads): the draft, its saved baseline, the library, history,
// the tab, the brush, the selected starting enemy, the status line and the last test's spawn log. No page access here:
// the view reads this state and calls these methods, so the behaviour is unit-tested without a browser.
import type {Store} from '../../persistence/persistence-api.ts';
import {t, upper} from '../../lang/lang-api.ts';
import {EDITOR_LIMITS} from './editor-tables.data.ts';
import {EditorLibrary, type EditorLibraryResult} from './editor-library.ts';
import {EditHistory} from './edit-history.ts';
import {gameBlueprint, gameBlueprints, isBlueprintId} from './game-blueprints.ts';
import {DEFAULT_EDITOR_BRUSH, type EditorBrush} from './layout-tools.ts';
import {parseRoomFile, roomFileText} from './room-files.ts';
import {validateEditorRoom, type EditorIssue} from './room-rules.ts';
import {cloneEditorRoom, finiteEditorRoom, type EditorRoom} from './room-shape.ts';

export type EditorTab = 'room' | 'layout' | 'spawning' | 'share';
export const EDITOR_TABS: readonly EditorTab[] = ['room', 'layout', 'spawning', 'share'];
// One arrival in a test's spawn log. side: the door (0-3), or null for a starting enemy.
export interface EditorSpawnLogRow { time: number; type: string; side: number | null; x: number; y: number }
export interface EditorLastTest { name: string; total: number; log: EditorSpawnLogRow[] }
export interface EditorSessionDeps { store: Store; newId(): string; now(): number }

// A new room: the Money Pit's setup as timed waves, with nothing placed yet. Its name starts in the player's language
// and is theirs to change, like any name they type.
function newRoomFrom(base: EditorRoom, id: string): EditorRoom {
  return {...cloneEditorRoom(base), id, source: null, name: upper(t('editor.new_room_name')), hazard: 'none',
    mode: 'schedule',
    duration: 30, cap: 30, target: [10, 20], initialEnemies: [],
    waves: [{type: 'grunt', at: 1, every: 5, until: 26, count: 4, doors: [0, 2]}]};
}

export class EditorSession {
  readonly library: EditorLibrary;
  readonly history = new EditHistory<EditorRoom>(cloneEditorRoom, EDITOR_LIMITS.undo, EDITOR_LIMITS.coalesceMs);
  readonly deps: EditorSessionDeps;
  draft: EditorRoom;
  selected: string;
  baseline = '';
  status = '';
  tab: EditorTab = 'room';
  placed = -1;
  brush: EditorBrush = {...DEFAULT_EDITOR_BRUSH};
  lastTest: EditorLastTest | null = null;
  issues: EditorIssue[] = [];

  constructor(deps: EditorSessionDeps, startId = 'money') {
    this.deps = deps;
    this.library = new EditorLibrary(deps.store);
    this.draft = cloneEditorRoom(this.moneyPit());
    this.selected = this.draft.id;
    if (!this.load(startId)) this.load(this.draft.id);
    this.status = this.library.notice();
  }

  moneyPit(): EditorRoom { return (gameBlueprint('money') ?? gameBlueprints()[0] as {room: EditorRoom}).room; }

  check(): void { this.issues = validateEditorRoom(this.draft); }
  get valid(): boolean { return this.issues.length === 0; }
  dirty(): boolean { return JSON.stringify(this.draft) !== this.baseline; }
  isGameRoom(): boolean { return isBlueprintId(this.draft.id); }
  isSaved(): boolean { return !!this.library.find(this.selected); }
  marker(): string {
    return upper(t(this.dirty() ? 'editor.marker.unsaved' : this.isGameRoom() ? 'editor.marker.game' :
      'editor.marker.saved'));
  }
  remember(key: string | null): void { this.history.remember(this.draft, key, this.deps.now()); }

  load(id: string): boolean {
    const data = gameBlueprint(id)?.room ?? this.library.find(id);
    if (!data) return false;
    this.use(cloneEditorRoom(data), id, JSON.stringify(cloneEditorRoom(data)), '');
    return true;
  }

  newRoom(): void {
    const room = newRoomFrom(this.moneyPit(), this.deps.newId());
    this.use(room, room.id, '', t('editor.status.new'));
  }

  // A copy of the draft, including unsaved edits; the original stays as it was saved.
  duplicate(): void {
    const name = t('editor.copy_name', {room: this.draft.name.slice(0, 41)}).slice(0, EDITOR_LIMITS.name);
    const room = {...cloneEditorRoom(this.draft), id: this.deps.newId(), name};
    this.use(room, room.id, '', t('editor.status.copy'));
  }

  save(): boolean {
    this.check();
    if (!this.valid) { this.status = (this.issues[0] as EditorIssue).message; return false; }
    const room = finiteEditorRoom(this.draft);
    if (isBlueprintId(room.id)) room.id = this.deps.newId();
    const result = this.library.save(room);
    if (!result.ok || !result.room) { this.status = result.message; return false; }
    const id = result.room.id;
    this.history.each(s => { s.id = id; });
    this.history.settle();
    this.draft = cloneEditorRoom(result.room);
    this.selected = id;
    this.baseline = JSON.stringify(this.draft);
    this.status = result.message;
    this.check();
    return true;
  }

  remove(): EditorLibraryResult {
    if (!this.isSaved()) return {ok: false, message: t('editor.status.delete_unsaved')};
    const result = this.library.remove(this.selected);
    if (result.ok) this.load('money');
    this.status = result.message;
    return result;
  }

  // Read a room file; the draft changes only in useImport (after the discard check).
  parseImport(raw: string): EditorRoom | null {
    const read = parseRoomFile(raw, this.deps.newId());
    if (!read.ok) { this.status = read.error; return null; }
    return read.room;
  }

  useImport(room: EditorRoom): void { this.use(room, room.id, '', t('editor.status.imported')); }

  exportText(): string | null {
    this.check();
    if (!this.valid) { this.status = (this.issues[0] as EditorIssue).message; return null; }
    return roomFileText(finiteEditorRoom(this.draft));
  }

  undo(): boolean { return this.step(false); }
  redo(): boolean { return this.step(true); }

  private step(forward: boolean): boolean {
    const next = forward ? this.history.redo(this.draft) : this.history.undo(this.draft);
    if (!next) return false;
    this.draft = next;
    this.placed = Math.min(this.placed, next.initialEnemies.length - 1);
    this.status = t(forward ? 'editor.status.redone' : 'editor.status.undone');
    this.check();
    return true;
  }

  private use(room: EditorRoom, selected: string, baseline: string, status: string): void {
    this.draft = room;
    this.selected = selected;
    this.baseline = baseline;
    this.history.reset();
    this.placed = -1;
    this.status = status;
    this.check();
  }
}
