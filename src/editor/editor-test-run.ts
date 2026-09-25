// A room test is an ordinary run config (the simulation's editorConfig): kind 'editor', one player with 3 HP and
// Deep Pockets holding a Bingo, no records, and the room itself in config.editorRoom (the flat editor room, which the
// circuit reads as the test room's catalogue row and spawn plan), plus `watch` for Watch spawns (the player cannot be
// hurt). The test room has its own ID, so no game room's rules, secrets or voice lines apply to it.
import {editorConfig, type RunConfig, type World} from '../sim/sim-api.ts';
import {finiteEditorRoom, type EditorRoom} from './model/room-shape.ts';

export const EDITOR_TEST_ROOM = 'editor-test';

export interface EditorRunRoom extends EditorRoom { watch: boolean }

export function editorRunConfig(room: EditorRoom, watch: boolean): RunConfig {
  const runRoom: EditorRunRoom = {...finiteEditorRoom(room), id: EDITOR_TEST_ROOM, watch};
  return editorConfig(runRoom, 'P1', 'deepPockets');
}

export function isEditorRun(w: World | null): boolean { return w?.config.kind === 'editor'; }

// Whether starting a test would end a run the player can still play on, so the editor asks first. A lost show with
// free credits left still counts (the legacy editor ended it without asking).
export function runAtStake(w: World | null): boolean {
  if (!w || w.config.kind === 'demo' || w.config.kind === 'editor') return false;
  if (!w.team.ended) return true;
  return w.config.kind === 'route' && !w.team.win && w.team.continues > 0;
}

