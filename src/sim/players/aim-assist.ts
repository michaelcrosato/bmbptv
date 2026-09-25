// Touch aim assist, decided in the simulation so the host, guests and replays agree. The input frame's `auto` flag
// says touch auto-fire is on: with the aim stick held (fire) the aim is pulled toward a target near where the stick
// points; with only the move stick held the player aims at the nearest target and fires if there is one (not while a
// Sneaky player is unseen: moving must not give them away). Rooms say which enemies can be targeted (cloaks, cover,
// line of sight) through canTarget.
import {aimAngle, angleDiff, atan2, distXY, type InputFrame, type Vec} from '../../core/core-api.ts';
import {shootable} from '../combat/hit-tests.ts';
import {activeGun} from '../weapons/weapons.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {Enemy, Player} from '../world/world-types.ts';
import {PLAYER_KEYS} from './players-tuning.ts';

const ANGLE_PENALTY = 800;   // score units per radian off the stick's direction

export interface AimChoice { angle: number; fire: boolean }

// The aim and trigger a player's step uses, after aim assist.
export function assistAim(s: Sim, p: Player, input: InputFrame): AimChoice {
  const raw = aimAngle(input.aim);
  if (!input.auto) return {angle: raw, fire: input.fire};
  if (input.fire) {
    const target = selectTarget(s, p, raw);
    if (!target) return {angle: raw, fire: true};
    const pull = activeGun(p) === 'minigun' ? 1 : tune(s, PLAYER_KEYS.assistPull);
    return {angle: raw + angleDiff(raw, atan2(target.y - p.y, target.x - p.x)) * pull, fire: true};
  }
  const target = selectTarget(s, p, null);
  return target ? {angle: atan2(target.y - p.y, target.x - p.x), fire: !p.hidden} : {angle: raw, fire: false};
}

// The best target for this player: within range and, with an angle, inside the cone around it. The score is the
// distance plus a penalty for being off the stick's direction; ties keep the earliest (enemies, then the boss).
export function selectTarget(s: Sim, p: Player, angle: number | null): Vec | null {
  const range = tune(s, PLAYER_KEYS.assistRange), cone = tune(s, PLAYER_KEYS.assistCone);
  let best: Vec | null = null, bestScore = Infinity;
  const consider = (x: number, y: number) => {
    const d = distXY(p.x, p.y, x, y);
    if (d > range) return;
    const off = angle === null ? 0 : Math.abs(angleDiff(angle, atan2(y - p.y, x - p.x)));
    if (off > cone) return;
    const score = d + off * ANGLE_PENALTY;
    if (score < bestScore) { bestScore = score; best = {x, y}; }
  };
  for (const e of s.w.enemies) if (canAssist(s, p, e)) consider(e.x, e.y);
  const boss = s.w.boss;
  if (boss && !boss.dead) consider(boss.x, boss.y);
  return best;
}

// Only enemies a shot could hurt now (not dead, boardable, still arriving or passed through by the room's rule), and
// that the room lets auto-aim choose.
function canAssist(s: Sim, p: Player, e: Enemy): boolean {
  if (!shootable(s, e)) return false;
  return s.room?.canTarget ? s.room.canTarget(s, p, e) : true;
}
