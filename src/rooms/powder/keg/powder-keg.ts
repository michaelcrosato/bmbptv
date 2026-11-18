// Powder Keg's rules: brickwork walls, bombs as props (they block shots and light when hit), fuses and cross-shaped
// chain blasts that break bricks and open magazines, the BOMB action, grid-walking enemies, bomb-planting attacks,
// the Foreman's armour and his arena.
import {clamp, dist2, keepWhere, lineRef, pushRolling, type LineRef, type Vec} from '../../../core/core-api.ts';
import {
  addScore, damageEnemy, explodeFx, floatText, hitPlayer, livingPlayers, spawnPickup, tune, type Enemy, type Player,
  type RoomMarker, type Sim,
} from '../../../sim/sim-api.ts';
import {
  bump, cellAt, cellCenter, cellWalls, chainBlast, lightBomb, positionSafe, tickFuses, type Box, type GridBomb,
  type KitSurfaces, type Prop,
} from '../../kit/kit-api.ts';
import {
  plantBomb, POWDER_CELL, POWDER_GRID, POWDER_LIMITS, powderState, saveGrid, type PowderState,
} from './powder-state.ts';
import {POWDER_KEYS} from './powder-tuning.ts';

const SHOT_LIGHT = 0.02, SPLASH_LIGHT = 0.04, LIT_BY_SHOT = 0.25; // fuses a hit or splash leaves; shots need > .25
const GOLD_TTL = 45, SPAWN_CLEARANCE = 130;
const DIRS: readonly Vec[] = [{x: 1, y: 0}, {x: -1, y: 0}, {x: 0, y: 1}, {x: 0, y: -1}];

// Every non-floor cell is a 44-unit block.
export function powderWalls(s: Sim, l: number, t: number, r: number, b: number): readonly Box[] {
  const st = powderState(s);
  return st ? cellWalls(POWDER_GRID, st.grid, POWDER_LIMITS.wall, v => v !== POWDER_CELL.floor, l, t, r, b) : [];
}

export function powderProps(s: Sim): readonly Prop[] {
  return powderState(s)?.bombs.filter(b => !b.dead) ?? [];
}

const SURFACES: KitSurfaces = {walls: powderWalls, props: powderProps};

// A shot or flame on a bomb lights it at once (unless it is about to go anyway); the shooter owns the blast.
export function powderHitProp(_s: Sim, prop: Prop, _dmg: number, owner: number): void {
  const b = prop as GridBomb;
  if (b.fuse > LIT_BY_SHOT) lightBomb(b, SHOT_LIGHT, owner);
}

// A player's blast lights every bomb it covers.
export function powderSplash(s: Sim, x: number, y: number, r: number, _dmg: number, owner: number): void {
  for (const b of powderState(s)?.bombs ?? []) {
    if (!b.dead && dist2(b, {x, y}) < r * r) lightBomb(b, SPLASH_LIGHT, owner);
  }
}

export function powderStep(s: Sim, st: PowderState): void {
  tickFuses(st.bombs, s.dt);
  for (const b of [...st.bombs]) {
    if (st.stage === 'clear') break;
    if (!b.dead && b.fuse <= 0) detonate(s, st, b);
  }
  for (const blast of st.blasts) blast.t -= s.dt;
  keepWhere(st.blasts, blast => blast.t > 0);
}

// One chain: its cells, broken bricks and opened magazines, damage to everyone standing in it (players too), and a
// bonus for three or more bombs. A chain nobody lit (enemy bombs only) credits no player.
function detonate(s: Sim, st: PowderState, first: GridBomb): void {
  const chain = chainBlast(POWDER_GRID, st.grid, st.bombs, first, tune(s, POWDER_KEYS.reach), POWDER_CELL.pillar,
    POWDER_CELL.brick);
  for (const {cell, was} of chain.broken) if (was === POWDER_CELL.magazine) openMagazine(s, st, cell);
  st.stats.chain = Math.max(st.stats.chain ?? 0, chain.count);
  pushRolling(st.blasts, {cells: chain.cells, t: POWDER_LIMITS.blastTime, owner: chain.owner}, POWDER_LIMITS.blasts);
  keepWhere(st.bombs, b => !b.dead);
  const dmg = tune(s, POWDER_KEYS.blastDamage);
  const inBlast = (q: Vec) => chain.cells.includes(cellAt(POWDER_GRID, q.x, q.y));
  for (const e of [...s.w.enemies]) {
    if (!e.dead && inBlast(e)) damageEnemy(s, e, dmg, {kind: 'powder', owner: chain.owner});
  }
  for (const p of livingPlayers(s)) if (inBlast(p)) hitPlayer(s, p);
  explodeFx(s, first.x, first.y, 35, '#ffbd73');
  if (chain.count < 3) return;
  floatText(s, lineRef('room.powder.chain', {n: chain.count}), first.x, first.y - 40, '#fff0b0', 1.3);
  addScore(s, chain.count * tune(s, POWDER_KEYS.chainBonus), chain.owner);
}

function openMagazine(s: Sim, st: PowderState, cell: number): void {
  bump(st, 'caches');
  const c = cellCenter(POWDER_GRID, cell);
  spawnPickup(s, 'gold', c.x, c.y, GOLD_TTL);
  floatText(s, lineRef('room.powder.magazine'), c.x, c.y - 20, '#ffd99b', 1);
}

const ownBombs = (st: PowderState, pid: number) => st.bombs.filter(b => !b.dead && b.owner === pid && !b.barrel).length;
const cellFree = (st: PowderState, cell: number) => cell >= 0 && st.grid[cell] === POWDER_CELL.floor &&
  st.bombs.length < POWDER_LIMITS.bombs && !st.bombs.some(b => !b.dead && b.cell === cell);

// BOMB: plant a bomb in the cell underfoot, if it is free and the player has fewer than three lit.
export function powderAction(s: Sim, p: Player, ready: boolean): number | null {
  const st = powderState(s);
  if (!st || !ready) return null;
  const cell = cellAt(POWDER_GRID, p.x, p.y);
  if (!cellFree(st, cell) || ownBombs(st, p.pid) >= tune(s, POWDER_KEYS.ownBombs)) return null;
  plantBomb(st, cell, tune(s, POWDER_KEYS.fuse), p.pid);
  return tune(s, POWDER_KEYS.cooldown);
}

// Regular enemies walk the grid: of the four directions with room ahead, the one that closes on the target.
export function powderSteer(s: Sim, e: Enemy, target: Player): Vec | null {
  let best: Vec | null = null, bestD = Infinity;
  for (const n of DIRS) {
    if (!positionSafe(s, SURFACES, e.x + n.x * 22, e.y + n.y * 22, e.r)) continue;
    const d = dist2(target, {x: e.x + n.x * 38, y: e.y + n.y * 38});
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

// The Foreman plants a bomb under his target; fuse runners plant one under themselves and never shoot.
export function powderAttack(s: Sim, e: Enemy, target: Player): boolean {
  if (e.type !== 'xForeman' && e.type !== 'xFuse') return false;
  const st = powderState(s), at = e.type === 'xForeman' ? target : e;
  const cell = cellAt(POWDER_GRID, at.x, at.y);
  if (st && cellFree(st, cell)) plantBomb(st, cell, tune(s, POWDER_KEYS.enemyFuse), -1);
  return e.type === 'xFuse';
}

// Only bomb blasts hurt the Foreman properly.
export function powderArmor(s: Sim, e: Enemy, kind: string): number {
  return e.type === 'xForeman' && kind !== 'powder' ? tune(s, POWDER_KEYS.armor) : 1;
}

// The Foreman clears his arena: rows 2-4, columns 6-10 become floor (magazines keep their cells).
export function powderAwaken(_s: Sim, st: PowderState, boss: Enemy): void {
  boss.x = 480; boss.y = 232;
  for (let row = 2; row <= 4; row++) {
    for (let col = 6; col <= 10; col++) {
      const i = row * POWDER_GRID.cols + col;
      if (st.grid[i] !== POWDER_CELL.magazine) st.grid[i] = POWDER_CELL.floor;
    }
  }
}

export function powderFinish(s: Sim, st: PowderState): void {
  st.bombs.length = 0;
  st.blasts.length = 0;
  saveGrid(s, st);
}

export function powderMarkers(_s: Sim, st: PowderState): RoomMarker[] {
  const out: RoomMarker[] = [];
  const label = lineRef('room.powder.marker.magazine');
  st.grid.forEach((v, i) => {
    if (v !== POWDER_CELL.magazine) return;
    const c = cellCenter(POWDER_GRID, i);
    out.push({x: c.x, y: c.y, label, color: '#ffd99b'});
  });
  return out;
}

export function powderFields(s: Sim, st: PowderState, p: Player): [LineRef, LineRef][] {
  const left = Math.max(0, tune(s, POWDER_KEYS.ownBombs) - ownBombs(st, p.pid));
  const out: [LineRef, LineRef][] = [[lineRef('room.powder.field.bombs'), lineRef('rooms.hud.count', {n: left})],
    [lineRef('room.powder.field.chain'), lineRef('rooms.hud.count', {n: st.stats.chain ?? 0})]];
  if (st.stage === 'boss') out.push([lineRef('room.powder.field.armor'), lineRef('room.powder.armor')]);
  return out;
}

// Arrivals appear on open floor at least 130 units from every living player (none: this arrival is skipped).
export function powderWaveSpot(s: Sim, wave: number, i: number): Vec | null {
  const st = powderState(s);
  if (!st) return null;
  const living = livingPlayers(s), cells: number[] = [];
  st.grid.forEach((v, cell) => {
    if (v !== POWDER_CELL.floor) return;
    const c = cellCenter(POWDER_GRID, cell);
    if (living.every(q => dist2(q, c) > SPAWN_CLEARANCE * SPAWN_CLEARANCE)) cells.push(cell);
  });
  return cells.length ? cellCenter(POWDER_GRID, cells[(wave * 7 + i * 11) % cells.length] as number) : null;
}

// Sponsor gifts float along the open bottom lane.
export function powderGiftSpot(_s: Sim, x: number): Vec {
  const col = clamp(Math.round((x - POWDER_GRID.left) / POWDER_GRID.cell - 0.5), 1, POWDER_GRID.cols - 2);
  return {x: POWDER_GRID.left + (col + 0.5) * POWDER_GRID.cell, y: 424};
}
