// The four studio doors with sliding panels and state lights, the rail gates in front of them, the pulsing exit
// rings with the name of where each exit leads, and rides left behind in the room (legacy drawDoor 3163,
// drawExtendedFloor gates 7483-7488, drawCircuitWorld 2751-2762).
import {lineText, t, upper} from '../../lang/lang-api.ts';
import type {Door, Portal, Side, World} from '../../sim/sim-api.ts';
import {line, rect, ring, textWidth, type Ctx} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';
import {drawVehicleBody, type VehiclePose} from '../entities/vehicle-art.ts';
import {DOOR_COLORS, DOOR_FRAMES, EXIT_RING_SPOTS, RAIL_OPEN, type RailStyle} from './arena-art.data.ts';

export function portalOn(portals: readonly Portal[], side: number): Portal | undefined {
  for (const p of portals) if (p.side === side) return p;
  return undefined;
}

// Cyan (or lilac for a secret) over an open exit; pink while an enemy is arriving; amber when idle.
export function doorLight(door: Door, portal: Portal | undefined): string {
  if (portal) return portal.kind === 'secret' ? DOOR_COLORS.secret : DOOR_COLORS.exit;
  return door.timer > 0 || door.warn > 0 ? DOOR_COLORS.arriving : DOOR_COLORS.idle;
}

function drawPanels(g: Ctx, open: number, color: string): void {
  g.save(); g.beginPath(); g.rect(-44, -20, 88, 39); g.clip();
  for (const side of [-1, 1]) {
    const x = side === -1 ? -43 - 42 * open : 42 * open;
    rect(g, x, -19, 43, 37, '#3b4c58'); rect(g, x + 2, -17, 39, 2, '#83928a');
    for (let y = -11; y < 15; y += 7) { rect(g, x + 1, y, 41, 3, '#223743'); rect(g, x + 1, y + 3, 41, 1, '#687c7c'); }
    rect(g, side === -1 ? x + 38 : x + 1, -19, 3, 37, color);
  }
  g.restore();
}

export function drawStudioDoor(g: Ctx, side: number, open: number, color: string, exit: boolean): void {
  const [x, y, a] = DOOR_FRAMES[side] ?? DOOR_FRAMES[0] as readonly [number, number, number];
  g.save(); g.translate(x, y); g.rotate(a);
  rect(g, -51, -25, 102, 51, '#0a1720'); rect(g, -49, -23, 98, 47, '#50646a'); rect(g, -44, -20, 88, 39, '#071017');
  drawPanels(g, open, color);
  for (let i = 0; i < 12; i++) {
    rect(g, -48 + i * 8, 20, 7, 5, i % 2 ? '#15242c' : '#b7a45a');
    rect(g, -48 + i * 8, -25, 7, 4, i % 2 ? '#16242d' : '#b7a45a');
  }
  rect(g, -49, -15, 3, 28, color); rect(g, 46, -15, 3, 28, color);
  if (open > 0.3) {
    const alpha = g.globalAlpha; g.globalAlpha = alpha * 0.15;
    rect(g, -43, 24, 86, 17, exit ? DOOR_COLORS.exit : DOOR_COLORS.arriving); g.globalAlpha = alpha;
  }
  for (const bx of [-50, 47]) { rect(g, bx, -22, 3, 3, '#bbbea4'); rect(g, bx, 18, 3, 3, '#c2c2a5'); }
  g.restore();
}

// The panels follow the World's door leaves (sim/circuit eases them), so every screen shows the same doors.
export function drawDoors(g: Ctx, w: World, sc: Scene): void {
  for (let i = 0; i < 4; i++) {
    const portal = portalOn(sc.portals, i), door = w.doors[i as Side];
    drawStudioDoor(g, i, door.open, doorLight(door, portal), Boolean(portal));
  }
}

// The gate strip in the rail at each door, lit while that door is an open exit.
export function drawRailGates(g: Ctx, style: RailStyle, portals: readonly Portal[]): void {
  for (let i = 0; i < 4; i++) {
    const [x, y, a] = DOOR_FRAMES[i] as readonly [number, number, number], open = Boolean(portalOn(portals, i));
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = style.fill; g.fillRect(-32, -7, 64, 15);
    g.fillStyle = open ? RAIL_OPEN : style.line; g.fillRect(-28, -2, 56, 4);
    if (open) { g.globalAlpha *= 0.2; g.fillRect(-30, 2, 60, 14); }
    g.restore();
  }
}

// A pulsing ring and chevron inside each open exit, and where it leads ("NEXT: MOTOR POOL", "CASH OUT").
export function drawExitRings(g: Ctx, sc: Scene, spots: readonly {x: number; y: number}[] | null): void {
  const alpha = g.globalAlpha;
  for (const port of sc.portals) {
    const side = port.side, col = port.kind === 'secret' ? DOOR_COLORS.secret : DOOR_COLORS.exit;
    const spot = spots?.[side], [sx, sy] = EXIT_RING_SPOTS[side] as readonly [number, number];
    const qx = spot?.x ?? sx, qy = spot?.y ?? sy;
    g.globalAlpha = alpha * (0.13 + 0.05 * Math.sin(sc.t * 4)); ring(g, qx, qy, 22, col, 9); g.globalAlpha = alpha;
    const dx = [0, 1, 0, -1][side] as number, dy = [-1, 0, 1, 0][side] as number, x = qx - dx * 8, y = qy - dy * 8;
    line(g, x - dx * 8 - dy * 6, y - dy * 8 + dx * 6, x + dx * 3, y + dy * 3, col, 3);
    line(g, x - dx * 8 + dy * 6, y - dy * 8 - dx * 6, x + dx * 3, y + dy * 3, col, 3);
    const label = lineText(port.label), at = exitLabelOffset(dx, dy, sc.rot, textWidth(label, 1));
    sc.labels.reserve(qx, qy, at.x, at.y - 4, label);
    sc.up(g, qx, qy);
    sc.text.draw(g, label, qx + at.x, qy + at.y - 4, 1, col, 'center');
    sc.down(g);
  }
}

// Where an exit's name goes from its ring's centre, along the screen's axes: toward the middle of the arena (away
// from the door), just clear of the ring, whichever way that points on the turned or unturned screen.
export function exitLabelOffset(dx: number, dy: number, rot: number, width: number): {x: number; y: number} {
  const c = Math.cos(rot), s = Math.sin(rot), ux = -(c * dx - s * dy), uy = -(s * dx + c * dy);
  const reach = 32 + Math.abs(ux) * (width / 2) + Math.abs(uy) * 4;
  return {x: ux * reach, y: uy * reach};
}

const ridePose: VehiclePose = {type: 'jeep', x: 0, y: 0, heading: 0, aim: 0, walk: 0, hit: 0, hp: 1, maxHp: 1, seed: 0};

// Rides a player left in this room: faded, with the seconds before they are scrapped.
export function drawRides(g: Ctx, w: World, sc: Scene): void {
  for (const r of w.rides) {
    if (r.room !== w.circuit.current) continue;
    Object.assign(ridePose, {type: r.type, x: r.x, y: r.y, heading: r.heading, aim: r.heading, hp: r.hp,
      maxHp: r.maxHp, seed: r.id});
    sc.up(g, r.x, r.y);
    const alpha = g.globalAlpha;
    g.globalAlpha = alpha * 0.55; drawVehicleBody(g, ridePose, true, false, sc); g.globalAlpha = alpha;
    sc.text.draw(g, upper(t('arena.seconds', {seconds: Math.ceil(r.ttl)})), r.x, r.y - 43, 1, '#ffd766', 'center');
    sc.down(g);
  }
}
