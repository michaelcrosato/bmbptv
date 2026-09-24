// TILT's drawing side. The table is painted as the whole 960 x 560 floor (no studio rail), over a dark surround;
// props sit under the actors, balls and bursts over them (see table-*-view.ts). Hazard marks and enemy aim lines are
// the shared renderer's (its warnings pass).
import type {RoomView} from '../../../render/render-api.ts';
import {drawTiltAbove, drawTiltEnemy, startTiltFx} from './table-actors-view.ts';
import {paintTiltFloor, tiltOfWorld} from './table-paint-view.ts';
import {drawTiltBelow} from './table-props-view.ts';

let floorCache: HTMLCanvasElement | null = null;

export const TILT_TABLE_VIEW: RoomView = {
  id: 'tilt',
  rail: null,
  surround: (g, w, d) => {
    if (!tiltOfWorld(w)) return false;
    g.fillStyle = '#0b181e'; g.fillRect(0, 0, d.view.w, d.view.h);
    return true;
  },
  floor: (g, w) => {
    if (!tiltOfWorld(w)) return false;
    floorCache ??= paintTiltFloor();
    g.drawImage(floorCache, 0, 0, 960, 560);
    return true;
  },
  below: drawTiltBelow,
  enemy: drawTiltEnemy,
  above: drawTiltAbove,
  fx: startTiltFx,
};
