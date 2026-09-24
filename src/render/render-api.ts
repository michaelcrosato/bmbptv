// The render contract: everything drawn on the canvas. It reads the World (never writes it) and turns simulation
// events into presentation effects (sparks, blasts, floating text, shake, flash). Rooms draw through RoomView.
import type {Enemy, FxEvent, Player, RoomId, SimEvent, World} from '../sim/sim-api.ts';
import type {Camera, ViewState} from './camera/camera.ts';
import type {Ctx} from './sprites/pixel-kit.ts';

export {Camera, WORLD_H, WORLD_W} from './camera/camera.ts';
export type {CameraChoice, CameraMode, ViewState} from './camera/camera.ts';
export {context2d, drawSprite, ellipse, INK, line, makeCanvas, makeSprite, pxText, rect, ring, textWidth,
  tintPalette} from './sprites/pixel-kit.ts';
export type {Ctx, Palette, Sprite} from './sprites/pixel-kit.ts';
export {createRenderer} from './renderer.ts';

// What a room's view file (rooms/<room>/<room>-view.ts) may draw. All optional; world coordinates unless noted.
export interface RoomView {
  readonly id: RoomId;
  floor?(g: Ctx, w: World, d: DrawInfo): boolean;          // its own floor; true replaces the standard arena
  below?(g: Ctx, w: World, d: DrawInfo): void;             // props under the actors
  enemy?(g: Ctx, e: Enemy, w: World, d: DrawInfo): boolean; // true: drawn (its own enemy types)
  player?(g: Ctx, p: Player, w: World, d: DrawInfo): boolean;
  above?(g: Ctx, w: World, d: DrawInfo): void;             // over the actors, still in the world
  overlay?(g: Ctx, w: World, d: DrawInfo): void;           // screen space (CSS pixels), after the world
  fx?(e: FxEvent & {fx: 'room'}, d: DrawInfo): void;       // start its own presentation effect
}

export interface DrawInfo {
  t: number;                 // presentation seconds (keeps moving while paused only for menus)
  dt: number;
  effects: boolean;          // the effects setting: false turns off shake, flash and decorative motion
  glow: boolean;             // the neon glow setting
  localPid: number;
  view: ViewState;
  camera: Camera;
  upright(g: Ctx, x: number, y: number, paint: () => void): void;
  // Presentation effects a room view can add (particles and floating text).
  spark(x: number, y: number, color: string, count: number, speed: number): void;
  float(x: number, y: number, text: string, color: string, size: number): void;
}

export interface RenderOptions { effects: boolean; glow: boolean; damageNumbers: boolean; touchSticks: TouchSticks }
export interface TouchSticks {
  move: {x: number; y: number; dx: number; dy: number} | null;
  aim: {x: number; y: number; dx: number; dy: number} | null;
  radius: number;
}

export interface Renderer {
  readonly camera: Camera;
  resize(w: number, h: number, dpr: number, safe: ViewState['safe']): void;
  draw(world: World | null, localPid: number, dt: number, now: number, opts: RenderOptions): void;
  onEvents(events: readonly SimEvent[], world: World | null): void;
  clearEffects(): void;
}

export interface RoomViewRegistry { get(id: RoomId): RoomView | undefined }
export function makeRoomViewRegistry(views: readonly RoomView[]): RoomViewRegistry {
  const byId: Record<string, RoomView> = {};
  for (const v of [...views].sort((a, b) => (a.id < b.id ? -1 : 1))) byId[v.id] = v;
  return {get: id => byId[id]};
}
