// Creating the renderer. The frame's layers live in canvas/; this file stays small because the app's contract
// closure includes it.
import type {RoomRegistry} from '../sim/sim-api.ts';
import {StudioRenderer} from './canvas/studio-renderer.ts';
import type {Renderer, RoomViewRegistry} from './render-api.ts';

// rooms: the plug-in rooms' registry (optional), so their rooms and secret rooms get their names and looks.
export function createRenderer(canvas: HTMLCanvasElement, views: RoomViewRegistry, rooms?: RoomRegistry): Renderer {
  return new StudioRenderer(canvas, views, rooms ?? null);
}
