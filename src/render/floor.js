import { ARENA_H, ARENA_W, C, TAU } from '../core/constants.js';
import { ctx } from '../core/dom.js';
import { X_IDS } from '../rooms/experiment/room.js';
import { gPaintFloor } from '../rooms/gauntlet/render.js';
import { geo, resetGeometry } from '../rooms/geometry/room.js';
import { activeRoom } from '../rooms/registry.js';
import { doors } from '../content/doors.js';
import { upright, view } from './camera.js';
import { line, pxText, rect, ring } from './font.js';
import { drawVehicle } from './units.js';
import { adaptive, adaptiveExitPoint, adaptivePrepare } from '../sim/adaptive.js';
import { roomDef } from '../sim/circuit.js';
import { hasOpenDoor, portalList } from '../sim/doors.js';
import { ROOMS } from '../sim/rooms.js';
import { world } from '../sim/state.js';
import { pres } from '../ui/state.js';
export const floorCanvas = document.createElement('canvas');
export function floorCanvasSetup() {
  floorCanvas.width = ARENA_W;
  floorCanvas.height = ARENA_H;
}
/** @param {string} which The floor style: a room id or 'pit', 'vault', 'boss', 'zombie'. */
export function makeFloor(which) {
  for (const id of X_IDS) document.body.classList.toggle(id + '-room', which === id);
  adaptivePrepare(which);
  if (X_IDS.includes(which) || which === 'halo' || which === 'robotron' || which === 'tilt') {
    resetGeometry(false);
    world.room = which;
    return;
  }
  if (which === 'gauntlet') {
    if (geo.active) resetGeometry(false);
    world.room = which;
    gPaintFloor();
    return;
  }
  if ((which === 'geometry') !== geo.active) resetGeometry(which === 'geometry');
  world.room = which;
  const g = /** @type {CanvasRenderingContext2D} */ (floorCanvas.getContext('2d'));
  g.imageSmoothingEnabled = false;
  const vault = which === 'vault',
    boss = which === 'boss';
  const base = vault ? '#343a32' : boss ? '#28303d' : which === 'zombie' ? '#303f35' : '#2c3e43',
    edge = vault ? '#6f6542' : boss ? '#584254' : which === 'zombie' ? '#69714a' : '#37585d';
  rect(0, 0, ARENA_W, ARENA_H, '#0a131e', g);
  rect(28, 22, 904, 516, '#182832', g);
  rect(52, 58, 856, 439, edge, g);
  rect(56, 62, 848, 431, base, g);
  let seed = 58291;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 63; y < 493; y += 32)
    for (let x = 57; x < 904; x += 32) {
      const tone = rand();
      g.fillStyle =
        tone < 0.25
          ? vault
            ? '#394032'
            : boss
              ? '#2b3340'
              : '#304248'
          : tone > 0.8
            ? vault
              ? '#30382e'
              : boss
                ? '#252c38'
                : '#283b40'
            : base;
      g.fillRect(x, y, 31, 31);
      line(x, y, x + 31, y, vault ? '#454a39' : boss ? '#343a46' : '#3a4b4f', 1, g);
      line(x, y, x, y + 31, '#202f36', 1, g);
      if (rand() < 0.09) {
        line(x + 12, y + 6, x + 8, y + 13, '#182c32', 1, g);
        line(x + 8, y + 13, x + 12, y + 18, '#182c32', 1, g);
      }
    }
  for (let i = 0; i < 190; i++) {
    const x = 60 + rand() * 840,
      y = 64 + rand() * 426;
    rect(x, y, rand() * 5 + 1, 1, '#72807822', g);
  }
  // Recessed service lanes and the central show emblem.
  g.strokeStyle = vault ? '#7b704533' : boss ? '#82677633' : '#85b6ae24';
  g.lineWidth = 2;
  g.strokeRect(83, 88, 794, 377);
  g.setLineDash([12, 10]);
  g.strokeRect(104, 107, 752, 339);
  g.setLineDash([]);
  g.globalAlpha = 0.12;
  g.strokeStyle = vault ? '#f5cf6b' : boss ? '#f9a2b9' : '#b5d6c4';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(480, 277, 107, 0, TAU);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(480, 277, 98, 0, TAU);
  g.stroke();
  g.save();
  pxText(
    which === 'vault' ? '$$' : which === 'boss' ? '08' : which === 'zombie' ? 'DEAD' : 'BMBP',
    480,
    245,
    which === 'pit' || which === 'zombie' ? 5 : 8,
    '#deedcf',
    'center',
    false,
    g,
  );
  pxText(
    which === 'vault' ? 'TAKE IT ALL' : which === 'boss' ? 'THE HOUSE' : which === 'zombie' ? 'AIR' : 'TELEVISION',
    480,
    310,
    2,
    '#deedcf',
    'center',
    false,
    g,
  );
  g.restore();
  g.globalAlpha = 1;
  for (const x of [59, 853])
    for (const y of [69, 448]) {
      rect(x, y, 48, 26, '#192e34', g);
      for (let n = 0; n < 7; n++) rect(x + 3 + n * 6, y + 3, 3, 20, '#0d2029', g);
    }
  // Heavy bevelled walls with indicator lamps, rivets, and stripe paint.
  for (const y of [24, 498]) {
    rect(32, y, 896, 37, '#101d29', g);
    rect(34, y + 2, 892, 5, '#5d737a', g);
    rect(34, y + 7, 892, 20, '#2b414d', g);
    rect(34, y + 28, 892, 7, '#192732', g);
    line(36, y + 36, 924, y + 36, '#6c8983', 1, g);
    for (let x = 48; x < 926; x += 32) {
      rect(x, y + 10, 2, 2, '#93a49b', g);
      rect(x, y + 22, 2, 2, '#0b151f', g);
    }
  }
  for (const x of [24, 907]) {
    rect(x, 52, 29, 455, '#162630', g);
    rect(x + 2, 54, 5, 451, '#4d646c', g);
    rect(x + 8, 54, 17, 451, '#293e49', g);
    for (let y = 72; y < 489; y += 31) {
      rect(x + 10, y, 10, 13, '#172a35', g);
      rect(x + 11, y + 2, 8, 2, '#405864', g);
      rect(x + 3, y, 2, 2, '#a9b6a2', g);
    }
  }
  for (const y of [62, 491])
    for (let x = 66; x < 899; x += 28) {
      if (x > 420 && x < 532) continue;
      rect(x, y, 16, 2, vault ? '#ac914b' : boss ? '#b95d78' : '#64b8a9', g);
    }
  for (const x of [54, 904])
    for (let y = 78; y < 477; y += 26) {
      if (y > 222 && y < 333) continue;
      rect(x, y, 2, 13, boss ? '#ba627c' : '#64b8a9', g);
    }
  const sign = /** @param {number} x @param {number} y @param {number} w @param {string} label @param {string} col */ (
    x,
    y,
    w,
    label,
    col,
  ) => {
    rect(x, y, w, 25, '#101a24', g);
    rect(x, y, w, 2, '#587077', g);
    rect(x + 4, y + 4, w - 8, 17, '#111c26', g);
    pxText(label, x + w / 2, y + 9, 1, col, 'center', true, g);
  };
  sign(101, 28, 216, vault ? 'CASH IS KING' : 'BMBP // LIVE FROM STUDIO 08', C.cyan);
  sign(643, 28, 216, boss ? 'THE HOUSE ALWAYS WINS' : 'BIG MONEY. BIG PRIZES.', C.gold);
  sign(103, 501, 212, 'YOUR LIFE. THEIR ENTERTAINMENT.', C.gold);
  sign(645, 501, 212, 'NO REFUNDS. NO REGRETS.', C.pink);
  for (const x of [25, 900])
    for (const y of [24, 495]) {
      rect(x, y, 34, 40, '#13222c', g);
      rect(x + 3, y + 3, 28, 32, '#4a5d65', g);
      rect(x + 6, y + 6, 22, 26, '#142532', g);
      for (let v = 0; v < 6; v++) rect(x + 8, y + 8 + v * 4, 18, 2, '#35434c', g);
      rect(x + 4, y + 4, 2, 2, '#c0c4a5', g);
    }
}
export function paintRoomFloor() {
  if (!world.circuit || activeRoom()?.ownFloor) return;
  const cfg = roomDef(),
    g = /** @type {CanvasRenderingContext2D} */ (floorCanvas.getContext('2d')),
    col = cfg.color || ROOMS[/** @type {string} */ (cfg.parent)]?.color || C.cyan;
  // Floor marks are paint, not hidden collision walls.
  g.save();
  g.globalAlpha = 0.12;
  rect(60, 67, 840, 423, col, g);
  g.globalAlpha = 0.45;
  if (['motor', 'rotor'].includes(cfg.theme)) {
    for (const x of [240, 480, 720]) {
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, 277, 64, 64, 0, 0, TAU);
      g.stroke();
      pxText(cfg.theme === 'rotor' ? 'H' : 'P', x, 260, 4, col, 'center', false, g);
    }
    for (let y = 110; y < 470; y += 40) {
      rect(388, y, 3, 18, col, g);
      rect(570, y, 3, 18, col, g);
    }
  } else if (cfg.theme === 'cross') {
    for (let x = 130; x < 840; x += 48) {
      rect(x, 190, 22, 2, col, g);
      rect(x, 368, 22, 2, col, g);
    }
    for (let y = 120; y < 450; y += 38) {
      rect(327, y, 2, 18, col, g);
      rect(630, y, 2, 18, col, g);
    }
  } else if (cfg.theme === 'furnace') {
    for (const x of [240, 480, 720])
      for (const y of [185, 375]) {
        rect(x - 38, y - 20, 76, 40, '#0c1720', g);
        for (let n = 0; n < 8; n++) rect(x - 32 + n * 9, y - 17, 4, 34, '#ad704d', g);
      }
  } else if (cfg.theme === 'zombie' || cfg.theme === 'cold') {
    for (let i = 0; i < 12; i++) {
      const x = 140 + (i % 6) * 135,
        y = 165 + Math.floor(i / 6) * 215;
      rect(x - 20, y - 10, 40, 20, '#91a879', g);
      rect(x - 4, y - 16, 8, 32, '#596c55', g);
    }
  } else if (cfg.theme === 'last') {
    for (const x of [160, 720]) for (let n = 0; n < 12; n++) rect(x + n * 6, 123 + n * 2, 5, 3, col, g);
  }
  g.globalAlpha = 1;
  rect(88, 86, 220, 19, '#14202bea', g);
  pxText(cfg.short, 198, 92, 1, col, 'center', false, g);
  g.restore();
}
export function drawCircuitWorld() {
  if (world.state.mode === 'title') return;
  for (const wr of world.abandonedRides) {
    if (wr.room !== world.circuit.current) continue;
    upright(wr.x, wr.y, () => {
      ctx.globalAlpha = 0.55;
      drawVehicle(wr, false);
      ctx.globalAlpha = 1;
      pxText(Math.ceil(wr.ttl) + 'S', wr.x, wr.y - 43, 1, C.gold, 'center');
    });
  }
  for (const port of portalList()) {
    const side = port.side,
      col = port.kind === 'secret' ? '#d2a2ef' : C.cyan;
    const q = adaptive.kind
      ? adaptiveExitPoint(side)
      : [
          { x: 480, y: 92 },
          { x: 859, y: 280 },
          { x: 480, y: 463 },
          { x: 99, y: 280 },
        ][side];
    ctx.globalAlpha = 0.13 + 0.05 * Math.sin(pres.clock * 4);
    ring(q.x, q.y, 22, col, 9);
    ctx.globalAlpha = 1;
    const dx = [0, 1, 0, -1][side],
      dy = [-1, 0, 1, 0][side];
    const x = q.x - dx * 8,
      y = q.y - dy * 8;
    line(x - dx * 8 - dy * 6, y - dy * 8 + dx * 6, x + dx * 3, y + dy * 3, col, 3);
    line(x - dx * 8 + dy * 6, y - dy * 8 - dx * 6, x + dx * 3, y + dy * 3, col, 3);
  }
}
export function drawSurround() {
  const room = activeRoom();
  if (room?.drawSurround) {
    room.drawSurround();
    return;
  }
  if (room?.surround) {
    rect(0, 0, view.w, view.h, room.surround);
    return;
  }
  // Continue the studio floor to the edge on very wide or square screens.
  rect(0, 0, view.w, view.h, '#10212c');
  const tile = Math.max(24, Math.round(32 * view.scale));
  for (let y = 0; y < view.h; y += tile)
    for (let x = 0; x < view.w; x += tile) {
      rect(x, y, tile - 1, tile - 1, (Math.floor(x / tile) + Math.floor(y / tile)) % 2 ? '#162832' : '#142630');
      rect(x + 3, y + 3, 2, 2, '#304750');
    }
}
// ARENA REFINEMENT / 13. The simulation is identical on every device.
// The floor beyond the arena walls: the room plugin's colours and grid (extendedFloor), or the studio defaults.
export function drawExtendedFloor() {
  const floor = activeRoom()?.extendedFloor ?? /** @type {NonNullable<RoomPlugin['extendedFloor']>} */ ({}),
    palette = floor.palette ?? (world.room === 'vault' ? ['#343a32', '#aa9958'] : ['#2c3e43', '#557b7b']);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-960, -560, 2880, 1680);
  ctx.rect(72, 82, 816, 395);
  ctx.clip('evenodd');
  ctx.fillStyle = palette[0];
  ctx.fillRect(-960, -560, 2880, 1680);
  if (floor.grid !== false) {
    ctx.globalAlpha = floor.gridAlpha ?? 0.18;
    ctx.strokeStyle = palette[1];
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    const cell = floor.gridCell ?? 40;
    for (let x = 0; x <= 960; x += cell) {
      ctx.moveTo(x, 10);
      ctx.lineTo(x, 550);
    }
    for (let y = 10; y <= 550; y += cell) {
      ctx.moveTo(0, y);
      ctx.lineTo(960, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = palette[1];
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 13, 954, 534);
  // A narrow rail, not unused cabinet space. Gate centers match collision checks.
  for (let i = 0; i < 4; i++) {
    const d = doors[i],
      open = hasOpenDoor(i);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.a);
    ctx.fillStyle = palette[0];
    ctx.fillRect(-32, -7, 64, 15);
    ctx.fillStyle = open ? '#7cf4c5' : palette[1];
    ctx.fillRect(-28, -2, 56, 4);
    if (open) {
      ctx.globalAlpha = 0.2;
      ctx.fillRect(-30, 2, 60, 14);
    }
    ctx.restore();
  }
  ctx.restore();
}
