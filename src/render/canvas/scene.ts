// What every draw function shares during one frame: the presentation clock, the camera turn, the local seat,
// the sprite and text caches, the effects layer and this frame's open exits. Drawing only reads the World.
import {SEAT_COLORS} from '../../core/core-api.ts';
import type {Portal, World} from '../../sim/sim-api.ts';
import type {RoomLookup} from '../arena/room-looks.ts';
import type {Camera} from '../camera/camera.ts';
import type {FxLayer} from '../effects/fx-layer.ts';
import type {GunArt} from '../entities/gun-art.ts';
import {LabelStack} from '../entities/label-stack.ts';
import type {Ctx} from '../sprites/pixel-kit.ts';
import type {SpriteCache} from '../sprites/sprite-cache.ts';
import type {TextCache} from '../sprites/text-cache.ts';

export interface SceneParts {
  sprites: SpriteCache; text: TextCache; guns: GunArt; fx: FxLayer; rooms: RoomLookup; camera: Camera;
}

export class Scene {
  t = 0;                        // presentation seconds: blinks, bobs and rotors
  dt = 0;
  effects = true;               // the effects setting (shake, flash, decorative spin)
  glow = true;
  localPid = 0;
  coop = false;                 // more than one seat in this run
  seats: readonly string[] = SEAT_COLORS;   // each seat's colour in co-op (a 52in1 round's come from the hub)
  sameScreen = false;           // every seat plays on this screen (same-screen co-op): no one is "you"
  demo = false;                 // the title-screen demo
  rot = 0;                      // camera turn: drawings add it to world angles inside upright frames
  scale = 1;
  perksOff = false;             // perks are switched off in this room
  world: World | null = null;
  portals: readonly Portal[] = [];  // this frame's open exits (the circuit refreshes them every step)
  readonly muzzle = [0, 0, 0, 0];     // seconds of muzzle flash left, per seat
  readonly labels = new LabelStack(); // this frame's item labels, kept from printing over each other
  readonly sprites: SpriteCache;
  readonly text: TextCache;
  readonly guns: GunArt;
  readonly fx: FxLayer;
  readonly rooms: RoomLookup;
  readonly camera: Camera;

  constructor(parts: SceneParts) {
    this.sprites = parts.sprites; this.text = parts.text; this.guns = parts.guns; this.fx = parts.fx;
    this.rooms = parts.rooms; this.camera = parts.camera;
  }

  // Start drawing screen-upright around a world point; pair with down().
  up(g: Ctx, x: number, y: number): void {
    if (!this.rot) return;
    g.save(); g.translate(x, y); g.rotate(-this.rot); g.translate(-x, -y);
  }
  down(g: Ctx): void { if (this.rot) g.restore(); }

  seatColor(pid: number): string { return (this.coop ? this.seats[pid] : undefined) ?? '#6ef1d2'; }
}
