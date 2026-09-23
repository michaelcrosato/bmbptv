import { ARENA_H, ARENA_W, BOUNDS } from '../core/constants.js';
import { doors } from '../content/doors.js';
import { clamp } from './010-core.js';
import { EXIT_PHASES, world } from './018-state.js';
import { audio } from './020-audio.js';
import { floatText } from './080-camera-combat-a.js';
import { transition } from './085-camera-combat-b.js';
import { ROOMS } from './160-rooms-blueprints-1.js';
import { SECRETS, conditionMet, roomDef, roomEditor, roomRecord } from './165-rooms-blueprints-b.js';
import { dev } from './415-dev-tools-b.js';
import { devTourNextId } from './420-dev-tools-2.js';
import { adaptive } from './460-adaptive-geometry.js';
import { CIRCUIT_ROUTE, circuitNext } from './480-view-route.js';
/** An open door out of the room (portalList): which side, where it leads, and its label. */
/** @typedef {{ side: number, to: string, label: string, kind: string }} Portal */
export function checkSecret(pl = world.p) {
  if (!ROOMS[world.circuit.current] || !roomDef().secret) return;
  const r = roomRecord();
  if (!r.cleared || r.secretChecked) return;
  r.secretChecked = true;
  if (!r.secretUnlocked && conditionMet(world.circuit.current)) {
    r.secretUnlocked = true;
    world.state.caption =
      'Secret found: ' + SECRETS[/** @type {string} */ (roomDef().secret)].name + '. Use the purple door.';
    world.state.captionT = 5;
    floatText('SECRET FOUND', pl.x, pl.y - 48, '#d2a2ef', 1);
    audio.play('power');
  }
}
/** @returns {Portal[]} */
export function portalList() {
  if (!world.circuit || !EXIT_PHASES.includes(world.state.phase)) return [];
  if (roomEditor.test) return [{ side: 0, to: 'finish', label: 'FINISH ROOM TEST', kind: 'route' }];
  const id = world.circuit.current,
    cfg = roomDef(),
    rec = roomRecord();
  if (dev.active && dev.tour?.active) {
    const next = devTourNextId();
    return [
      {
        side: 0,
        to: next,
        label: next === 'finish' ? 'FINISH MAP TOUR' : 'NEXT TEST: ' + roomDef(next).short,
        kind: 'route',
      },
    ];
  }
  // WHY (casts): a secret room's definition always names its parent room.
  if (SECRETS[id])
    return [
      {
        side: 2,
        to: /** @type {string} */ (cfg.parent),
        label: 'RETURN: ' + ROOMS[/** @type {string} */ (cfg.parent)].short,
        kind: 'return',
      },
    ];
  const next = circuitNext(id) || 'finish',
    result = [
      {
        side: 0,
        to: next,
        label: !CIRCUIT_ROUTE.includes(id)
          ? 'END ROOM TEST'
          : next === 'finish'
            ? 'CASH OUT'
            : 'NEXT: ' + roomDef(next).short,
        kind: 'route',
      },
    ];
  if (cfg.secret && rec.secretUnlocked && !rec.secretVisited)
    result.push({ side: 3, to: cfg.secret, label: roomDef(cfg.secret).short, kind: 'secret' });
  return result;
}
/** @param {number} side */
export function hasOpenDoor(side) {
  return portalList().some((port) => port.side === side);
}
/** @param {number} side */
export function doorReached(side, pl = world.p) {
  const d = doors[side];
  return side === 0
    ? pl.y <= BOUNDS.t + 4 && Math.abs(pl.x - d.x) < 36
    : side === 1
      ? pl.x >= BOUNDS.r - 4 && Math.abs(pl.y - d.y) < 36
      : side === 2
        ? pl.y >= BOUNDS.b - 4 && Math.abs(pl.x - d.x) < 36
        : pl.x <= BOUNDS.l + 4 && Math.abs(pl.y - d.y) < 36;
}
export function clampPlayerToRoom(pl = world.p) {
  pl.x = clamp(pl.x, BOUNDS.l, BOUNDS.r);
  pl.y = clamp(pl.y, BOUNDS.t, BOUNDS.b);
}

/** @param {number} dt */
export function checkDoorsLocal(dt) {
  world.circuit.doorLock = Math.max(0, world.circuit.doorLock - dt);
  if (world.circuit.doorLock > 0 || world.p.deadT > 0 || world.p.lives <= 0) return;
  const port = portalList().find((q) => doorReached(q.side));
  if (port) transition(port.to, port.side);
}
/** @param {number} side */
export function placeAtEntryLocal(side, pl = world.p) {
  world.circuit.entry = side;
  world.circuit.doorLock = 1;
  const pos = adaptive.kind
    ? [
        { x: ARENA_W / 2, y: BOUNDS.t + 35 },
        { x: BOUNDS.r - 35, y: ARENA_H / 2 },
        { x: ARENA_W / 2, y: BOUNDS.b - 35 },
        { x: BOUNDS.l + 35, y: ARENA_H / 2 },
      ][side]
    : [
        { x: 480, y: 113 },
        { x: 851, y: 280 },
        { x: 480, y: 445 },
        { x: 109, y: 280 },
      ][side];
  pl.x = pos.x;
  pl.y = pos.y;
  if (pl.vehicle) {
    pl.vehicle.x = pl.x;
    pl.vehicle.y = pl.y;
    pl.vehicle.vx = 0;
    pl.vehicle.vy = 0;
  }
  pl.invuln = Math.max(pl.invuln, 2.5);
}
