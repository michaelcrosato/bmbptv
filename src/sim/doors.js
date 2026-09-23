import { ARENA_H, ARENA_W, BOUNDS } from '../core/constants.js';
import { clamp } from '../core/math.js';
import { settings } from '../core/storage.js';
import { doors } from '../content/doors.js';
import { audio } from '../audio/audio.js';
import { roomEditor } from '../editor/blueprints.js';
import { dev } from '../game/415-dev-tools-b.js';
import { devTourNextId } from '../game/420-dev-tools-2.js';
import { CIRCUIT_ROUTE, circuitNext } from '../game/480-view-route.js';
import { adaptive } from './adaptive.js';
import { CLEAR_IDLE_REPEAT_SECONDS, CLEAR_IDLE_SECONDS, roomDef, roomRecord, transition } from './circuit.js';
import { hostileCount } from './encounters.js';
import { ROOMS } from './rooms.js';
import { SECRETS } from './secrets.js';
import { EXIT_PHASES, world } from './state.js';
import { screenReaderSay } from '../ui/overlays.js';
import { pageHidden } from '../ui/viewport.js';
/** @typedef {import('./secrets.js').Portal} Portal */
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
export function exitIdleAllowed() {
  return (
    world.state.mode === 'play' &&
    world.p.lives > 0 &&
    world.p.deadT <= 0 &&
    !pageHidden() &&
    ['intermission', 'exit', 'secretExit', 'victoryExit', 'bonusEnd'].includes(world.state.phase) &&
    hostileCount() === 0
  );
}
export function exitIdlePrompt() {
  return world.state.phase === 'intermission' && !world.state.giftChosen
    ? 'Go! Take one sponsor gift. Then use an open door.'
    : 'Go! Take any remaining power-ups. Then use an open door.';
}
/** @param {number} dt */
export function updateExitIdle(dt) {
  if (!exitIdleAllowed()) {
    world.state.exitIdle = null;
    return;
  }
  let idle = world.state.exitIdle;
  if (!idle || idle.room !== world.circuit.current || idle.phase !== world.state.phase) {
    world.state.exitIdle = {
      room: world.circuit.current,
      phase: world.state.phase,
      x: world.p.x,
      y: world.p.y,
      prizes: world.state.prizes,
      elapsed: 0,
      next: CLEAR_IDLE_SECONDS,
    };
    return;
  }
  // Count actual movement, not held fire or a button pressed against a wall.
  if (Math.hypot(world.p.x - idle.x, world.p.y - idle.y) > 0.5 || world.state.prizes !== idle.prizes) {
    idle.x = world.p.x;
    idle.y = world.p.y;
    idle.prizes = world.state.prizes;
    idle.elapsed = 0;
    idle.next = CLEAR_IDLE_SECONDS;
    audio.voiceQueue = audio.voiceQueue.filter((q) => q.name !== 'idleGo');
    return;
  }
  idle.elapsed += dt;
  if (idle.elapsed >= idle.next) {
    // Retry a busy announcer after one second; never build a reminder queue.
    const called = audio.say('idleGo');
    if (called || settings.muted || settings.announcerVolume <= 0) {
      idle.next = idle.elapsed + CLEAR_IDLE_REPEAT_SECONDS;
      if (!called) {
        world.state.caption = exitIdlePrompt();
        world.state.captionT = 4;
        screenReaderSay(world.state.caption);
      }
    } else idle.next = idle.elapsed + 1;
  }
}
