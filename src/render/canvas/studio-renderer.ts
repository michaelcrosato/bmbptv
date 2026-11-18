// The frame's draw: camera, the arena and everything in it, the room's view, effects, then the canvas HUD, shake
// and flash. Effects advance only while the World does, so a paused show holds still instead of jittering.
import {SEAT_COLORS} from '../../core/core-api.ts';
import type {RoomRegistry, SimEvent, World} from '../../sim/sim-api.ts';
import {ArenaFloors} from '../arena/floor-paint.ts';
import {RoomLookup} from '../arena/room-looks.ts';
import {StudioSurround} from '../arena/studio-surround.ts';
import {Camera} from '../camera/camera.ts';
import {DecalLayer} from '../effects/fx-draw.ts';
import {FxLayer} from '../effects/fx-layer.ts';
import {WalkOnStage} from '../entrance/walk-on-stage.ts';
import {GunArt} from '../entities/gun-art.ts';
import {context2d} from '../sprites/pixel-kit.ts';
import {SpriteCache} from '../sprites/sprite-cache.ts';
import {TextCache} from '../sprites/text-cache.ts';
import type {DrawInfo, RenderOptions, Renderer, RoomViewRegistry} from '../render-api.ts';
import {ActorPass} from './actor-pass.ts';
import {makeRenderKit} from './render-kit.ts';
import {Scene} from './scene.ts';
import {drawScreenLayers} from './screen-layers.ts';
import {drawWorldLayers} from './world-layers.ts';

// The World counts as paused when its tick has not moved for this long.
const STALL_SECONDS = 0.1;

export class StudioRenderer implements Renderer {
  readonly camera = new Camera();
  private readonly g: CanvasRenderingContext2D;
  private readonly sc: Scene;
  private readonly info: DrawInfo;
  private readonly floors = new ArenaFloors();
  private readonly surround = new StudioSurround();
  private readonly decals = new DecalLayer();
  private readonly actors = new ActorPass();
  private readonly stage = new WalkOnStage();
  private readonly lastFire = [0, 0, 0, 0];
  private lastTick = -1;
  private stall = 0;
  private lastRoom = '';
  private damageNumbers = false;
  private readonly canvas: HTMLCanvasElement;
  private readonly views: RoomViewRegistry;

  constructor(canvas: HTMLCanvasElement, views: RoomViewRegistry, rooms: RoomRegistry | null) {
    this.canvas = canvas;
    this.views = views;
    this.g = context2d(canvas);
    this.sc = new Scene({sprites: new SpriteCache(), text: new TextCache(), guns: new GunArt(), fx: new FxLayer(),
      rooms: new RoomLookup(rooms), camera: this.camera});
    const sc = this.sc;
    this.info = {t: 0, dt: 0, effects: true, glow: true, localPid: 0, coop: false, view: this.camera.view,
      camera: this.camera, kit: makeRenderKit(sc, this.floors),
      upright: (g, x, y, paint) => { sc.up(g, x, y); paint(); sc.down(g); },
      spark: (x, y, color, count, speed) => sc.fx.spark(x, y, color, count, speed),
      float: (x, y, text, color, size) => sc.fx.float(x, y, text, color, size)};
  }

  resize(w: number, h: number, dpr: number, safe: {t: number; r: number; b: number; l: number}): void {
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.g.imageSmoothingEnabled = false;
    this.camera.resize(w, h, dpr, safe);
  }

  draw(world: World | null, localPid: number, dt: number, now: number, opts: RenderOptions): void {
    const live = this.prepare(world, localPid, dt, opts);
    const me = world?.players[localPid];
    const follow = me && !this.sc.demo && !opts.sameScreen ? {x: me.x, y: me.y} : null; // no one to follow: all of it
    this.camera.update(now, follow, !world || this.sc.demo || !opts.effects);
    this.sc.rot = this.camera.view.rotation;
    this.sc.scale = this.camera.view.scale;
    const g = this.g, v = this.camera.view, view = world ? this.views.get(world.circuit.current) : undefined;
    g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    g.globalAlpha = 1;
    // The contestants' walk-on replaces the whole frame while it holds the show.
    const walkOn = world?.broadcast.entrance;
    if (world && walkOn) { this.stage.draw(g, world, this.sc, v, walkOn.t); return; }
    // Around the arena, the studio audience to every edge of the window, unless a room draws its own surround.
    const custom = world ? view?.surround?.(g, world, this.info) : false;
    if (!custom) this.surround.draw(g, v.w, v.h, v.scale);
    if (!world) return;
    const shake = opts.effects && live && this.sc.fx.shake > 0 ?
      this.sc.fx.shakeOffset(opts.fxScale?.shake ?? 1) : {x: 0, y: 0};
    this.camera.applyTransform(g, shake.x, shake.y);
    // The crosshair shows only while the local contestant is in play (not paused, not the title demo).
    const at = opts.pointer, aiming = at && me && me.deadT <= 0 && live && !this.sc.demo;
    const pointer = aiming ? this.camera.screenToWorld(at.x, at.y) : null;
    drawWorldLayers(g, world, view, this.info, this.sc,
      {floors: this.floors, decals: this.decals, actors: this.actors, pointer});
    g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    g.globalAlpha = 1;
    drawScreenLayers(g, world, view, this.info, this.sc, opts, live);
  }

  // Frame state shared by every layer. Returns whether the World is advancing (not paused).
  private prepare(world: World | null, localPid: number, dt: number, opts: RenderOptions): boolean {
    const sc = this.sc, info = this.info;
    sc.t += dt; sc.dt = dt; sc.effects = opts.effects; sc.glow = opts.glow; sc.localPid = localPid;
    sc.world = world; sc.demo = !world || world.config.kind === 'demo'; sc.coop = (world?.players.length ?? 1) > 1;
    sc.sameScreen = !!opts.sameScreen;
    sc.fx.particleScale = opts.fxScale?.particles ?? 1;
    this.damageNumbers = opts.damageNumbers;
    Object.assign(info, {t: sc.t, dt, effects: opts.effects, glow: opts.glow, localPid, coop: sc.coop});
    if (!world) return false;
    if (world.tick !== this.lastTick) { this.lastTick = world.tick; this.stall = 0; } else this.stall += dt;
    const live = this.stall < STALL_SECONDS;
    if (world.circuit.current !== this.lastRoom) { this.lastRoom = world.circuit.current; sc.fx.clearRoom(); }
    sc.portals = world.circuit.portals ?? [];
    sc.perksOff = sc.rooms.perksOff(world.circuit.current);
    if (live) {
      sc.fx.step(dt);
      this.trackMuzzles(world, dt);
    }
    return live;
  }

  // A gun flashes for a moment after each shot: a rise in the player's cooldown means it just fired.
  private trackMuzzles(w: World, dt: number): void {
    for (let i = 0; i < 4; i++) {
      const p = w.players[i], m = this.sc.muzzle;
      m[i] = Math.max(0, (m[i] as number) - dt);
      if (!p) continue;
      if (p.fireT > (this.lastFire[i] as number) + 1e-6) m[i] = 0.05;
      this.lastFire[i] = p.fireT;
    }
  }

  onEvents(events: readonly SimEvent[], world: World | null): void {
    for (const e of events) {
      if (e.k === 'run' && e.what === 'roomEntered') {
        this.sc.fx.clearRoom();
        if (world) this.lastRoom = world.circuit.current;
        continue;
      }
      if (e.k !== 'fx') continue;
      if (e.fx === 'room') {
        if (world) this.views.get(world.circuit.current)?.fx?.(e, this.info);
      } else this.sc.fx.handle(e, this.damageNumbers);
    }
  }

  seatColors(colors: readonly string[] | null): void {
    this.sc.seats = colors ?? SEAT_COLORS;
    this.sc.sprites.seatColors(colors);
  }

  clearEffects(): void {
    this.sc.fx.clearAll();
    this.lastRoom = '';
    this.lastFire.fill(0);
    this.sc.muzzle.fill(0);
  }
}
