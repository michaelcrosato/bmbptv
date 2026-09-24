// Cover-corner path finding for enemies and Marines (legacy hRoute, 5837): straight at the target when the way is
// clear, else Dijkstra over the corners of the cover blocks. Routes are cached in the room state for 0.65 s per
// walker as plain x, y arrays (legacy kept them in a Map outside the game state).
import {dist, distXY, pushRolling, type Vec} from '../../../core/core-api.ts';
import {RING_COVER} from '../ringfall.data.ts';
import {RING_CAPS, type RingRoom} from '../ringfall-state.ts';
import {ringBlocked, ringInCover, ringSafe, type RingBody} from './ring-geometry.ts';

// The next point to head for on the way from `from` to `target`. `id` names the walker's cache entry.
export function ringRoute(r: RingRoom, id: number, from: RingBody, target: Vec): Vec {
  if (!ringBlocked(from, target, from.r + 3)) return target;
  const old = r.paths.find(p => p.id === id);
  if (old && old.until > r.time && distXY(old.tx, old.ty, target.x, target.y) < 35) {
    while (old.pts.length >= 2 && distXY(from.x, from.y, old.pts[0] as number, old.pts[1] as number) < 12) {
      old.pts.splice(0, 2);
    }
    if (old.pts.length >= 2) return {x: old.pts[0] as number, y: old.pts[1] as number};
  }
  const path = shortest(nodesFor(from, target), from.r);
  const entry = {id, tx: target.x, ty: target.y, until: r.time + 0.65, pts: path.flatMap(v => [v.x, v.y])};
  if (old) Object.assign(old, entry); else pushRolling(r.paths, entry, RING_CAPS.paths);
  return path[0] ?? target;
}

// Forget a walker's cached route (it died or left).
export function ringForgetRoute(r: RingRoom, id: number): void {
  const i = r.paths.findIndex(p => p.id === id);
  if (i >= 0) r.paths.splice(i, 1);
}

// Node 0 is the start, node 1 the (safe) target, then every reachable cover corner inside the play area.
function nodesFor(from: RingBody, target: Vec): Vec[] {
  const nodes: Vec[] = [{x: from.x, y: from.y}, ringSafe(target.x, target.y, from.r + 4)];
  for (const b of RING_COVER) {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const q = {x: b.x + sx * (b.w / 2 + from.r + 5), y: b.y + sy * (b.h / 2 + from.r + 5)};
        if (q.x > 75 && q.x < 885 && q.y > 85 && q.y < 475 && !ringInCover(q.x, q.y, from.r + 1)) nodes.push(q);
      }
    }
  }
  return nodes;
}

// Dijkstra from node 0 to node 1; the path excludes the start. Ties keep the lowest index, so it is deterministic.
function shortest(nodes: Vec[], r: number): Vec[] {
  const n = nodes.length, costs: number[] = [], parent: number[] = [], used: boolean[] = [];
  for (let i = 0; i < n; i++) { costs.push(i === 0 ? 0 : Infinity); parent.push(-1); used.push(false); }
  for (let pass = 0; pass < n; pass++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!used[i] && (u < 0 || (costs[i] as number) < (costs[u] as number))) u = i;
    if (u < 0 || costs[u] === Infinity || u === 1) break;
    used[u] = true;
    const from = nodes[u] as Vec;
    for (let v = 1; v < n; v++) {
      const to = nodes[v] as Vec;
      if (used[v] || ringBlocked(from, to, r + 2)) continue;
      const d = (costs[u] as number) + dist(from, to);
      if (d < (costs[v] as number)) { costs[v] = d; parent[v] = u; }
    }
  }
  const path: Vec[] = [];
  for (let k = 1; parent[k] !== undefined && (parent[k] as number) >= 0; k = parent[k] as number) {
    path.unshift(nodes[k] as Vec);
  }
  return path;
}
