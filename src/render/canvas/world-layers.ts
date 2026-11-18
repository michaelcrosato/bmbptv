// The world layers of one frame, bottom to top: the rail and floor, doors, floor marks, rides and exits, warnings,
// the room's props, pickups and gifts, the depth-sorted actors, shots, fire and lightning, blasts, the room's top
// layer, damage numbers and the crosshair.
import {rerollPadOpen, type World} from '../../sim/sim-api.ts';
import {drawDoors, drawExitRings, drawRailGates, drawRides} from '../arena/door-art.ts';
import {railFor, type ArenaFloors} from '../arena/floor-paint.ts';
import {drawBurstLayer, drawDamageNumbers, drawFireLayer, type DecalLayer} from '../effects/fx-draw.ts';
import {drawGift, drawGiftCountdown, drawPickupItem, drawRerollPad, drawSharedGifts} from '../entities/pickup-art.ts';
import {drawAllShots} from '../entities/shot-art.ts';
import {drawWarnings} from '../entities/warning-art.ts';
import {drawCrosshair} from '../hud/arena-hud.ts';
import type {Ctx} from '../sprites/pixel-kit.ts';
import type {DrawInfo, RoomView} from '../render-api.ts';
import type {ActorPass} from './actor-pass.ts';
import type {Scene} from './scene.ts';

export interface WorldParts {
  floors: ArenaFloors; decals: DecalLayer; actors: ActorPass;
  pointer: {x: number; y: number} | null;     // the crosshair's world point, or null
}

const BOUNDS = {l: 12, r: 948, t: 22, b: 538};

function drawGround(g: Ctx, w: World, view: RoomView | undefined, d: DrawInfo, sc: Scene, parts: WorldParts): void {
  const entry = sc.rooms.entry(w.circuit.current), theme = entry?.theme ?? 'pit';
  const rail = view?.rail === undefined ? railFor(theme) : view.rail;
  // The rail fills the arena's own 960 x 560; past it the studio audience shows (StudioSurround), to every edge.
  if (rail) {
    g.fillStyle = rail.fill;
    g.fillRect(0, 0, 960, 560);
  }
  let own = false;
  if (view?.floor) {
    if (rail) g.drawImage(parts.floors.rail(rail), 0, 0);
    own = view.floor(g, w, d);
  }
  if (!own) {
    g.drawImage(parts.floors.studio(entry, w.circuit.current), 0, 0);
    // A room that only restyles the rail keeps the studio floor inside it.
    if (rail && rail !== railFor(theme)) g.drawImage(parts.floors.rail(rail), 0, 0);
  }
  if (rail) drawRailGates(g, rail, sc.portals);
  if (!view?.doors?.(g, w, d)) drawDoors(g, w, sc);
  parts.decals.draw(g, sc.fx);
  if (!sc.demo) { drawRides(g, w, sc); drawExitRings(g, sc, view?.exitPoints ?? null); }
}

function drawItems(g: Ctx, w: World, view: RoomView | undefined, d: DrawInfo, sc: Scene): void {
  for (const item of w.pickups) {
    if (item.collected || (item.owner >= 0 && item.owner !== sc.localPid && !sc.sameScreen)) continue;
    if (view?.pickup?.(g, item, w, d)) continue;
    sc.up(g, item.x, item.y); drawPickupItem(g, item, sc); sc.down(g);
  }
  sc.labels.flush(g, sc);
  if (rerollPadOpen(w)) drawRerollPad(g, w, sc);
  const countdown = w.phase === 'intermission' && w.team.giftT > 0;
  if (sc.sameScreen) {
    const first = drawSharedGifts(g, w.team.gifts, sc);
    if (first && countdown) { sc.up(g, first.x, first.y); drawGiftCountdown(g, first, w.team.giftT, sc); sc.down(g); }
    return;
  }
  let first = true;
  for (const gift of w.team.gifts) {
    if (gift.taken || gift.owner !== sc.localPid) continue;
    sc.up(g, gift.x, gift.y);
    drawGift(g, gift, sc);
    if (first && countdown) drawGiftCountdown(g, gift, w.team.giftT, sc);
    sc.down(g);
    first = false;
  }
}

export function drawWorldLayers(g: Ctx, w: World, view: RoomView | undefined, d: DrawInfo, sc: Scene,
  parts: WorldParts): void {
  sc.labels.begin(sc.rot);
  drawGround(g, w, view, d, sc, parts);
  drawWarnings(g, w);
  view?.below?.(g, w, d);
  drawItems(g, w, view, d, sc);
  parts.actors.draw(g, w, view, d, sc);
  if (!view?.shots?.(g, w, d)) drawAllShots(g, w);
  drawFireLayer(g, w, sc);
  drawBurstLayer(g, sc);
  view?.above?.(g, w, d);
  sc.labels.flush(g, sc);   // labels of items a room drew in its own layers
  drawDamageNumbers(g, sc);
  const at = parts.pointer;
  if (at && at.x > BOUNDS.l && at.x < BOUNDS.r && at.y > BOUNDS.t && at.y < BOUNDS.b) drawCrosshair(g, at.x, at.y);
}
