// The perk actions besides the Bingo pocket: I am Samus' invincible roll and Heretic's chain lightning.
import {atan2, dist, len, lineRef, moveVector, type Vec} from '../../core/core-api.ts';
import {damageBoss, damageEnemy} from '../combat/combat.ts';
import {shootable} from '../combat/hit-tests.ts';
import {isAlive, tellPlayer} from '../players/player-queries.ts';
import {healthScale} from '../team/team.ts';
import {playerPower} from '../weapons/weapons.ts';
import {emit, tune, type Sim} from '../world/sim-context.ts';
import {floatText, sound} from '../world/fx.ts';
import type {Enemy, Player} from '../world/world-types.ts';
import {PERK_KEYS} from './perks-tuning.ts';
import {ROLL_PHASES, ZAP_PHASES} from './perks.data.ts';

const ROLL_STICK = 0.1;
const ZAP_COLOR = '#9fd8ff';

// The roll: along the movement stick, or the aim when standing still. Movement does the rest (sim/players).
export function startRoll(s: Sim, p: Player): boolean {
  if (p.vehicle || p.rollCD > 0 || p.rollT > 0 || !isAlive(p) || !ROLL_PHASES.includes(s.w.phase)) return false;
  const v = moveVector(p.input);
  p.rollAim = len(v.x, v.y) > ROLL_STICK ? atan2(v.y, v.x) : p.aim;
  p.rollT = tune(s, PERK_KEYS.rollTime);
  p.rollCD = tune(s, PERK_KEYS.rollCooldown);
  sound(s, 'click', p.pid);
  return true;
}

// The nearest enemy that can be struck within `reach` of a point, not struck yet this cast.
function nextTarget(s: Sim, from: Vec, reach: number, struck: readonly number[]): Enemy | null {
  let best: Enemy | null = null, bestD = reach;
  for (const e of s.w.enemies) {
    if (!shootable(s, e, struck)) continue;
    const d = dist(e, from) - e.r;
    if (d <= bestD) { best = e; bestD = d; }
  }
  return best;
}

// Heretic: lightning leaps from the player to the nearest enemy in reach, then on to the nearest one not yet struck
// near it, up to the tuned count. Each takes damage (times the damage bonus; it scales with the team as a Bingo's
// does) and stands stunned. The House takes a strike when it is in reach, without the stun. Nothing in reach: the
// lightning waits (no cooldown).
export function castLightning(s: Sim, p: Player): boolean {
  if (p.zapCD > 0 || !isAlive(p) || !ZAP_PHASES.includes(s.w.phase)) return false;
  const damage = tune(s, PERK_KEYS.zapDamage) * playerPower(s, p), stun = tune(s, PERK_KEYS.zapStun);
  const struck: number[] = [], boss = bossInReach(s, p);
  let from: Vec = {x: p.x, y: p.y}, reach = tune(s, PERK_KEYS.zapRange);
  for (let n = 0; n < tune(s, PERK_KEYS.zapTargets); n++) {
    const e = nextTarget(s, from, reach, struck);
    if (!e) break;
    emit(s, {k: 'fx', fx: 'bolt', x: from.x, y: from.y, ex: e.x, ey: e.y, color: ZAP_COLOR});
    struck.push(e.id);
    e.stunT = Math.max(e.stunT, stun);
    damageEnemy(s, e, damage * healthScale(s), {owner: p.pid});
    from = {x: e.x, y: e.y};
    reach = tune(s, PERK_KEYS.zapJump);
  }
  if (boss) {
    emit(s, {k: 'fx', fx: 'bolt', x: p.x, y: p.y, ex: boss.x, ey: boss.y, color: ZAP_COLOR});
    damageBoss(s, damage, p.pid);
  }
  if (!struck.length && !boss) { tellPlayer(s, p, lineRef('perk.fx.zap_nothing'), 1.5); return false; }
  p.zapCD = tune(s, PERK_KEYS.zapCooldown);
  sound(s, 'laser');
  floatText(s, lineRef('perk.fx.zap'), p.x, p.y - 34, ZAP_COLOR, 1.1);
  return true;
}

function bossInReach(s: Sim, p: Player): Vec | null {
  const b = s.w.boss;
  if (!b || b.dead || s.w.phase !== 'boss' || b.transitionT > 0) return null;
  return dist(b, p) - b.r <= tune(s, PERK_KEYS.zapRange) ? b : null;
}
