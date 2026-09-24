// The shared art handed to room views as DrawInfo.kit, bound to this renderer's caches and frame state.
import {drawDoors, drawExitRings, drawRailGates} from '../arena/door-art.ts';
import type {ArenaFloors} from '../arena/floor-paint.ts';
import {drawBurstLayer, drawFireLayer} from '../effects/fx-draw.ts';
import {drawGift, drawPickupItem} from '../entities/pickup-art.ts';
import {drawStudioContestant, drawProtectionRings, drawRoll} from '../entities/player-art.ts';
import {drawAllShots} from '../entities/shot-art.ts';
import {drawEnemyShape} from '../entities/unit-art.ts';
import {drawWarnings} from '../entities/warning-art.ts';
import type {RenderKit} from '../render-api.ts';
import type {Scene} from './scene.ts';

export function makeRenderKit(sc: Scene, floors: ArenaFloors): RenderKit {
  return {
    rail(g, style) { g.drawImage(floors.rail(style), 0, 0); drawRailGates(g, style, sc.portals); },
    doors(g, w) { drawDoors(g, w, sc); },
    exits(g, points) { drawExitRings(g, sc, points ?? null); },
    enemy(g, e, w) { drawEnemyShape(g, e, w, sc); },
    player(g, p, w) { drawStudioContestant(g, p, w, sc); },
    roll(g, p, color) { return drawRoll(g, p, color, sc); },
    protection(g, p, neon) { drawProtectionRings(g, p, sc, neon); },
    pickup(g, item) { drawPickupItem(g, item, sc); },
    gift(g, gift, w) { drawGift(g, gift, w, sc); },
    shots(g, w) { drawAllShots(g, w, sc); },
    warnings(g, w) { drawWarnings(g, w); },
    effects(g, w) { drawFireLayer(g, w, sc); drawBurstLayer(g, sc); },
    gun(g, x, y, angle, color, muzzle, long) { sc.guns.draw(g, x, y, angle, color, muzzle, long); },
    sprite: (kind, frame, hit, seat) => sc.sprites.unit(kind, frame, hit, seat),
    icon: type => sc.sprites.icon(type),
    text(g, text, x, y, z, color, align) { sc.text.draw(g, text, x, y, z, color, align); },
    seatColor: pid => sc.seatColor(pid),
  };
}
