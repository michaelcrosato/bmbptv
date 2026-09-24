// Damage and credit: hurting enemies and the boss, what defeated enemies drop, splash damage, kill credit, score,
// the kill chain and its multiplier, and extra lives from score.
// OWNER: wave-1 agent "enemies-combat". The bodies below are the walking skeleton.
import {dist} from '../../core/core-api.ts';
import {decal, floatText, sound, spark} from '../world/fx.ts';
import type {Sim} from '../world/sim-context.ts';
import {EXTRA_LIFE_SCORE} from '../world/world-new.ts';
import type {DamageOpts} from '../sim-types.ts';
import type {Enemy} from '../world/world-types.ts';


export function damageEnemy(s: Sim, e: Enemy, dmg: number, opts: DamageOpts = {}): void {
  const kind = opts.kind ?? 'normal', owner = opts.owner ?? 0;
  if (e.dead || e.claimable || e.spawn > 0.34) return;
  const filtered = s.room?.damageEnemy ? s.room.damageEnemy(s, e, dmg, kind, owner) : dmg;
  if (filtered === null) return;
  e.hp -= filtered;
  e.hit = 0.08;
  sound(s, 'hit');
  if (e.hp > 0) return;
  e.dead = true;
  e.killedBy = kind;
  e.creditPid = owner;
  creditEnemy(s, e);
  if (s.room?.enemyDeath?.(s, e, !!opts.noDrop, kind, owner)) return;
  spark(s, e.x, e.y, '#a4b68b', 8, 130);
  decal(s, e.x, e.y, 0);
}

// The House (or any room's big boss) takes damage through its room.
export function damageBoss(s: Sim, dmg: number, owner: number): void {
  if (!Number.isFinite(dmg) || dmg <= 0) return;
  s.room?.damageBoss?.(s, dmg, owner);
}

// Count a kill (or a boarded vehicle) once: score, chain, records and host quips.
export function creditEnemy(s: Sim, e: Enemy): void {
  if (e.credited) return;
  e.credited = true;
  const t = s.w.team;
  t.kills++;
  t.chain++;
  t.chainT = 2.2;
  t.mult = Math.min(5, 1 + Math.floor(t.chain / 10));
  const p = s.w.players[e.creditPid];
  if (p) { p.stats.kills++; p.stats.bestChain = Math.max(p.stats.bestChain, t.chain); }
  addScore(s, e.value * t.mult, e.creditPid);
}

export function addScore(s: Sim, n: number, pid = 0): void {
  if (s.w.config.kind === 'demo') return;
  const t = s.w.team, amount = Math.round(n);
  t.score += amount;
  const p = s.w.players[pid];
  if (p) p.stats.cash += amount;
  while (t.score >= t.extraAt) {
    t.extraAt += EXTRA_LIFE_SCORE;
    for (const q of s.w.players) if (q.connected) q.lives++;
    const first = s.w.players[0];
    if (first) floatText(s, 'EXTRA LIFE', first.x, first.y - 38, '#ff678d', 2);
    sound(s, 'power');
  }
}

// Area damage around (x, y) from a player's blast.
export function splash(s: Sim, x: number, y: number, r: number, dmg: number, owner: number): void {
  if (s.room?.splash?.(s, x, y, r, dmg, owner)) return;
  const at = {x, y};
  for (const e of s.w.enemies) if (!e.dead && dist(e, at) < r + e.r) damageEnemy(s, e, dmg, {owner});
  const boss = s.w.boss;
  if (boss && !boss.dead && dist(boss, at) < r + boss.r) damageBoss(s, dmg, owner);
}
