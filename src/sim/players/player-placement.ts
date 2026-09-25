// Where players stand: entering a room through a door (the team spread along the wall, downed players revived), the
// safest spot (continues near the boss), and team slots for continues.
import {dist, type Vec} from '../../core/core-api.ts';
import {footRadius} from '../perks/perk-body.ts';
import {resetWeaponInventory} from '../weapons/weapons.ts';
import type {Sim} from '../world/sim-context.ts';
import {BOUNDS} from '../world/world-new.ts';
import type {Player, Side} from '../world/world-types.ts';
import {clampToRoom} from './movement.ts';
import {connectedPlayers} from './player-queries.ts';
import {grantInvulnerability} from './protection.ts';

const RESPAWN_SPOTS: readonly Vec[] = [{x: 480, y: 380}, {x: 220, y: 290}, {x: 740, y: 290}, {x: 480, y: 170},
  {x: 480, y: 435}];
const SAFE_CAP = 400;                 // distances beyond this all count as equally safe
const ENTRY_SPOTS: readonly Vec[] = [{x: 480, y: 113}, {x: 851, y: 280}, {x: 480, y: 445}, {x: 109, y: 280}];
const FULL_SCREEN_INSET = 35;         // full-screen rooms put the entry this far inside the walls
const ENTRY_GAP = 32;                 // teammates stand this far apart along the door's wall
const ENTRY_GRACE = 2.5;

// The respawn spot farthest from every enemy and the boss's edge; the first wins a tie.
export function safestSpot(s: Sim): Vec {
  let best = RESPAWN_SPOTS[0] as Vec, rating = -1;
  for (const spot of RESPAWN_SPOTS) {
    let near = SAFE_CAP;
    for (const e of s.w.enemies) if (!e.dead) near = Math.min(near, dist(spot, e));
    const boss = s.w.boss;
    if (boss && !boss.dead) near = Math.min(near, dist(spot, boss) - boss.r);
    if (near > rating) { rating = near; best = spot; }
  }
  return {x: best.x, y: best.y};
}

// The spot just inside a door (the room may choose its own).
export function entrySpot(s: Sim, side: Side): Vec {
  const own = s.room?.entryPoint?.(side);
  if (own) return own;
  if (s.room?.flags.fullScreen) {
    const inset = [{x: 480, y: BOUNDS.t + FULL_SCREEN_INSET}, {x: BOUNDS.r - FULL_SCREEN_INSET, y: 280},
      {x: 480, y: BOUNDS.b - FULL_SCREEN_INSET}, {x: BOUNDS.l + FULL_SCREEN_INSET, y: 280}];
    return inset[side] as Vec;
  }
  return {...(ENTRY_SPOTS[side] as Vec)};
}

// Every connected player at a room's entry, spread along the wall. Downed players come back with half their Health
// and gold-star protection (the team revive at the next room). Away
// players (co-op) wait past the end of the row, not revived: one who comes back plays on from this room's door, not
// from where it stood in the last room (which may be inside a wall or a boss here).
export function placePlayersAtEntry(s: Sim, side: Side): void {
  const spot = entrySpot(s, side), group = connectedPlayers(s);
  group.forEach((p, i) => {
    if (p.hp <= 0) reviveAtEntry(s, p);
    alongWall(p, spot, side, (i - (group.length - 1) / 2) * ENTRY_GAP);
    if (p.vehicle) { p.vehicle.vx = 0; p.vehicle.vy = 0; }
    p.invuln = Math.max(p.invuln, ENTRY_GRACE);
  });
  s.w.players.filter(p => !p.connected)
    .forEach((p, k) => alongWall(p, spot, side, ((group.length + 1) / 2 + k) * ENTRY_GAP));
  s.w.circuit.entry = side;
  s.w.circuit.doorLock = 1;
}

function alongWall(p: Player, spot: Vec, side: Side, off: number): void {
  p.x = spot.x + (side % 2 === 0 ? off : 0);
  p.y = spot.y + (side % 2 === 0 ? 0 : off);
  clampToRoom(p);
}

function reviveAtEntry(s: Sim, p: Player): void {
  p.hp = Math.max(1, Math.ceil(p.maxHp / 2));
  p.reviveT = 0;
  p.deadT = 0;
  p.outSince = -1;
  p.vehicle = null;
  p.r = footRadius(s, p);
  resetWeaponInventory(s, p);
  grantInvulnerability(s, p);
}

// Slot `index` of `count` players standing in a row centred on (x, y), `gap` apart.
export function teamSlot(x: number, y: number, index: number, count: number, gap: number): Vec {
  return {x: x + (index - (count - 1) / 2) * gap, y};
}
