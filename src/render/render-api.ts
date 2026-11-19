// The render contract: everything drawn on the canvas. It reads the World (never writes it) and turns simulation
// events into presentation effects (sparks, blasts, floating text, shake, flash). Rooms draw through RoomView and
// reuse the shared art through DrawInfo.kit. The UI's show art (lettering, host, stage) is built here.
import type {Boss, Enemy, FxEvent, Pickup, Player, RoomHud, RoomId, RoomMarker, SimEvent, SponsorGift,
  World} from '../sim/sim-api.ts';
import type {RailStyle} from './arena/arena-art.data.ts';
import {paintShowArt} from './show-art/show-art.ts';

export const WORLD_W = 960, WORLD_H = 560;

// The local camera (render/camera): full arena or a close view of the local player, turned in portrait.
export type CameraMode = 'all' | 'near';
export interface CameraChoice { portrait: CameraMode | null; landscape: CameraMode | null } // null: the default
export interface ViewState {
  w: number; h: number; dpr: number;       // screen size in CSS pixels, backing-store ratio
  scale: number; rotation: number;         // world units to CSS pixels; 0 or PI/2 (portrait)
  cx: number; cy: number;                  // screen point of the world centre
  camX: number; camY: number;              // world point at the screen centre
  portrait: boolean;
  safe: {t: number; r: number; b: number; l: number};
}
export interface CameraApi {
  readonly view: ViewState;
  choice: CameraChoice;                    // per screen shape; the app saves it (never sent online)
  mode(): CameraMode;
  toggle(): CameraMode;                    // flip the current screen shape's choice
  screenVector(x: number, y: number): {x: number; y: number};  // world direction -> screen direction
  worldVector(x: number, y: number): {x: number; y: number};   // screen direction -> world direction
  worldToScreen(x: number, y: number): {x: number; y: number}; // CSS pixels
  screenToWorld(x: number, y: number): {x: number; y: number};
}
export {context2d, dashedLine, drawSprite, ellipse, ellipseRing, fittedText, inPixelFont, INK, line, makeCanvas,
  makeSprite, pxText, rect, ring, star, textWidth, tintPalette} from './sprites/pixel-kit.ts';
// The drawing types (the same as the kit's), declared here to keep the contract small for room views.
export type Ctx = CanvasRenderingContext2D;
export type Palette = Readonly<Record<string, string>>;
export type Sprite = HTMLCanvasElement;
export {createRenderer} from './renderer.ts';

// The rail around the arena: its fill, line colour, grid strength and grid cell (legacy drawExtendedFloor palettes).
export type {RailStyle} from './arena/arena-art.data.ts';
export {RAIL_STUDIO, THEMED_RAILS} from './arena/arena-art.data.ts';

// What a room's view file (rooms/<room>/<room>-view.ts) may draw. All optional; world coordinates unless noted.
// Draw order: surround, rail, floor, doors, floor marks, exits, below, pickups, gifts, actors (depth-sorted),
// shots, fire, blasts, above, then in screen space: markers, overlay, the NEXT ON BMBP card, touch sticks, flash.
// The rail is drawn before floor(): paint only the inner floor (72..888 x 82..477) to keep it, or call kit.rail.
export interface RoomView {
  readonly id: RoomId;
  rail?: RailStyle | null;                                   // the rail's look; null: no rail (default: studio)
  exitPoints?: readonly {x: number; y: number}[];            // where exit rings sit, by door side
  unmarked?: readonly string[];                             // enemy types never counted for "!" markers
  surround?(g: Ctx, w: World, d: DrawInfo): boolean;        // screen space behind the arena; true replaces it
  floor?(g: Ctx, w: World, d: DrawInfo): boolean;           // its own floor; true replaces the studio floor
  doors?(g: Ctx, w: World, d: DrawInfo): boolean;           // true: it drew its own doors
  below?(g: Ctx, w: World, d: DrawInfo): void;              // props under the actors
  pickup?(g: Ctx, item: Pickup, w: World, d: DrawInfo): boolean; // true: drawn (its own item types)
  enemy?(g: Ctx, e: Enemy, w: World, d: DrawInfo): boolean;  // true: drawn (its own enemy types); upright frame set
  boss?(g: Ctx, b: Boss, w: World, d: DrawInfo): boolean;   // the boss in the actor pass (else nothing is drawn)
  player?(g: Ctx, p: Player, w: World, d: DrawInfo): boolean; // upright frame set
  shots?(g: Ctx, w: World, d: DrawInfo): boolean;           // true: it drew every bullet and shot itself
  above?(g: Ctx, w: World, d: DrawInfo): void;              // over the actors, still in the world
  markers?(w: World, localPid: number): RoomMarker[];       // extra off-screen markers
  overlay?(g: Ctx, w: World, d: DrawInfo): void;            // screen space (CSS pixels), after the world
  fx?(e: FxEvent & {fx: 'room'}, d: DrawInfo): void;        // start its own presentation effect
}

// The shared art, for room views that mix their own look with the studio's. The renderer already draws the
// warnings and effects layers every frame; kit.warnings and kit.effects only add a second copy.
export interface RenderKit {
  rail(g: Ctx, style: RailStyle): void;                      // rail, grid, rim and door gates
  doors(g: Ctx, w: World): void;                            // the four studio doors
  exits(g: Ctx, points?: readonly {x: number; y: number}[]): void; // open exit rings with their labels
  enemy(g: Ctx, e: Enemy, w: World): void;                  // an ordinary enemy's look (no upright frame)
  player(g: Ctx, p: Player, w: World): void;                // a contestant: roll, rings, ride, tag (no upright frame)
  roll(g: Ctx, p: Player, color: string): boolean;          // the roll (I am Samus); false when not rolling
  protection(g: Ctx, p: Player, neon?: boolean): void;      // timed protection rings
  pickup(g: Ctx, item: Pickup): void;                       // a shared item (no upright frame)
  gift(g: Ctx, gift: SponsorGift, w: World): void;          // a sponsor gift card (no upright frame)
  shots(g: Ctx, w: World): void;                            // every player bullet and enemy shot
  warnings(g: Ctx, w: World): void;                         // hazard marks and enemy aim lines
  effects(g: Ctx, w: World): void;                          // tracers, flames, blasts, sparks and floating text
  gun(g: Ctx, x: number, y: number, angle: number, color: string, muzzle: boolean, long?: boolean): void;
  sprite(kind: string, frame: number, hit: boolean, seat?: number): Sprite | undefined; // unit frames
  icon(type: string): Sprite | undefined;                   // prize and money icons
  text(g: Ctx, text: string, x: number, y: number, z: number, color: string, align?: 'left' | 'center' | 'right'): void;
  seatColor(pid: number): string;                           // a seat's team colour (cyan when solo)
}

export interface DrawInfo {
  t: number;                 // presentation seconds (they run on while paused)
  dt: number;
  effects: boolean;          // the effects setting: false turns off shake, flash and decorative motion
  glow: boolean;             // the neon glow setting
  localPid: number;
  coop: boolean;             // more than one seat in this run
  view: ViewState;
  camera: CameraApi;
  kit: RenderKit;
  upright(g: Ctx, x: number, y: number, paint: () => void): void;
  // Presentation effects a room view can add (particles and floating text).
  spark(x: number, y: number, color: string, count: number, speed: number): void;
  float(x: number, y: number, text: string, color: string, size: number): void;
}

export interface RenderOptions {
  effects: boolean; glow: boolean; damageNumbers: boolean; touchSticks: TouchSticks;
  roomHud?: RoomHud | null;   // the active room's HUD (boss bar, hint, markers), when the app has it
  pointer?: {x: number; y: number} | null; // the mouse in CSS pixels, for the crosshair (null with touch)
  arenaHud?: boolean;         // also draw the boss bar and banner on the canvas (the page HUD has them)
  showHud?: boolean;          // the "Show score + lives" setting (hides the boss bar)
  touch?: boolean;            // touch controls are showing (their buttons take the bottom centre on short screens)
  fxScale?: {shake: number; flash: number; particles: number}; // Dev Mode effect strengths
  // Same-screen co-op: every seat plays here, so the whole arena stays in view, each player's own items and gifts show
  // and no one is tagged YOU.
  sameScreen?: boolean;
  // A run that does not count toward records says so at the bottom ("Room test / Scores not saved"), except in a
  // 52in1 round, where the hub keeps the score (false hides it).
  testNote?: boolean;
}
export interface TouchSticks {
  move: {x: number; y: number; dx: number; dy: number} | null;
  aim: {x: number; y: number; dx: number; dy: number} | null;
  radius: number;
}

export interface Renderer {
  readonly camera: CameraApi;
  resize(w: number, h: number, dpr: number, safe: ViewState['safe']): void;
  draw(world: World | null, localPid: number, dt: number, now: number, opts: RenderOptions): void;
  onEvents(events: readonly SimEvent[], world: World | null): void;
  clearEffects(): void;
  seatColors(colors: readonly string[] | null): void;  // each seat's colour in co-op (null: the game's own)
}

export interface RoomViewRegistry { get(id: RoomId): RoomView | undefined }
export function makeRoomViewRegistry(views: readonly RoomView[]): RoomViewRegistry {
  const byId: Record<string, RoomView> = {};
  for (const v of [...views].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) byId[v.id] = v;
  return {get: id => (Object.hasOwn(byId, id) ? byId[id] : undefined)}; // never Object's own members
}

// The show art for the UI, painted once: the halftone paper, the splash and menu logos, the stage with the host,
// curtains and the prize shelf, and each prize's 16 x 16 icon. Pixel scale; the UI enlarges it with
// image-rendering: pixelated.
export interface ShowArt {
  paper: Sprite; splashLogo: Sprite; menuLogo: Sprite; stage: Sprite; prizeIcon(key: string): Sprite | null;
}
export const buildShowArt: () => ShowArt = paintShowArt;
