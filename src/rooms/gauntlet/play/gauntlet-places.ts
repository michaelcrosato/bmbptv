// Where heroes go in the keep: sliding movement, respawn spots away from monsters, continues, entry spots and free
// floor for gifts.
import {cos, dist, sin, type Vec} from '../../../core/core-api.ts';
import type {Enemy, Player, Side, Sim} from '../../../sim/sim-api.ts';
import {GNT_ENTRY_SPOTS, GNT_RESPAWNS} from '../gauntlet.data.ts';
import {gPlayer} from '../gauntlet-state.ts';
import {gntKeepOnContinue} from '../foes/gauntlet-foes-api.ts';
import {gntMove, gntRay, gntSafe} from '../keep/gauntlet-keep-api.ts';

export function gntMovePlayer(s: Sim, p: Player, dx: number, dy: number): boolean {
  gntMove(s, p, dx, dy);
  return true;
}

export function gntMoveEnemy(s: Sim, e: Enemy, dx: number, dy: number): boolean {
  gntMove(s, e, dx, dy);
  return true;
}

// Respawn at the listed spot farthest from its nearest monster (distance counted up to 400).
export function gntRespawn(s: Sim, p: Player): void {
  let best: Vec = {x: 480, y: 420}, bestScore = -1;
  for (const [x, y] of GNT_RESPAWNS) {
    let near = 400;
    for (const e of s.w.enemies) if (!e.dead) near = Math.min(near, dist(e, {x, y}));
    if (near > bestScore) { bestScore = near; best = {x, y}; }
  }
  Object.assign(p, gntSafe(s, best.x, best.y, p.r));
}

// A continue refills vitality and clears monsters close by, but not the generators or the King.
export function gntContinue(s: Sim, p: Player): void {
  const gp = gPlayer(p);
  gp.hp = gp.hpMax;
  Object.assign(p, gntSafe(s, p.x, p.y, p.r));
  for (const e of s.w.enemies) if (!e.dead && !gntKeepOnContinue(e) && dist(e, p) < 160) e.dead = true;
}

export function gntEntryPoint(side: Side): Vec {
  const [x, y] = GNT_ENTRY_SPOTS[side] ?? GNT_ENTRY_SPOTS[2];
  return {x, y};
}

export function gntFreeSpot(s: Sim, x: number, y: number, r: number): Vec { return gntSafe(s, x, y, r); }

export function gntRayWall(s: Sim, x: number, y: number, angle: number, reach: number): number {
  return gntRay(s, x, y, cos(angle), sin(angle), reach, 0);
}
