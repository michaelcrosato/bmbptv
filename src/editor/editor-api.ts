// The room editor contract, loaded on demand by app/editor-link.ts. The editor reaches the game only through the
// EditorHost the app passes in; room tests are ordinary runs (kind 'editor') with the room in config.editorRoom.
import type {Store} from '../persistence/persistence-api.ts';
import type {RunConfig, World} from '../sim/sim-api.ts';
import type {AppMode, Ui} from '../ui/ui-api.ts';
import {RoomEditor} from './room-editor.ts';

export interface EditorHost {
  readonly doc: Document;
  readonly store: Store;
  readonly ui: Ui;
  mode(): AppMode;
  setMode(mode: AppMode): void;
  world(): World | null;
  solo(): boolean;                   // no online co-op running or starting
  startRun(config: RunConfig): void; // closes every screen and plays
  advance(steps: number): void;      // step the simulation now (frame stepping)
  resume(): void;
  toTitle(): void;
  focusGame(): void;
  quiet(): void;                     // stop the voice line playing now (the editor is silent)
}

export interface RoomEditorHandle {
  open(): void;              // show the editor (refused, with a spoken message, during online co-op)
  close(): void;             // Back
  active(): boolean;         // the editor screen is open
  testing(): boolean;        // a room test is running
  frame(dt: number): void;   // once per frame: the test bar and the spawn log
}

export function createRoomEditor(host: EditorHost): RoomEditorHandle {
  const editor = new RoomEditor(host);
  return {open: () => editor.open(), close: () => editor.close(), active: () => editor.active(),
    testing: () => editor.test.active(), frame: () => editor.frame()};
}
