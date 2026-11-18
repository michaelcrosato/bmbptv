// Damage, defeat and the boss in kit rooms: armour, boss phases in thirds (one hit never skips a phase; each change
// pauses the boss and clears enemy shots), ghosts that weaken instead of dying, drops, summoning the boss, and
// clearing the room when it falls.
import {type LineRef, lineRef} from '../../../core/core-api.ts';
import {
  announce, clearWave, creditEnemy, floatText, rand, rebuildGrid, roomRecord, spark, spawnPickup, tune,
  type Enemy, type Sim,
} from '../../../sim/sim-api.ts';
import type {AnyKitDef, KitEnemy, KitState} from '../kit-types.ts';
import {spawnAt} from './kit-enemies.ts';
import {bossOf, kitEnemy, kitPlayer, kitState} from './kit-state.ts';

const PHASES = 3;
const GOLD_DROP = 0.14, SHIELD_DROP = 0.08;
const BOSS_FADE = 1.1, BOSS_FIRST_ATTACK = 1.8, BOSS_WAVE_DELAY = 3;

// A phase's floor: the boss can't drop below it until the phase changes.
const phaseFloor = (e: Enemy, k: KitEnemy) => e.maxHp * (PHASES - k.phase) / PHASES;

// The room's damage filter (the damageEnemy hook): the damage to apply, or null when the hit does nothing.
export function kitDamage(s: Sim, def: AnyKitDef, e: Enemy, dmg: number, kind: string): number | null {
  const k = kitEnemy(e);
  if (dmg <= 0 || k.pause > 0 || s.w.phase !== 'combat') return null;
  let d = dmg * (def.armor?.(s, e, kind) ?? 1);
  const boss = e.type === def.boss;
  if (boss && k.phase < PHASES) {
    d = Math.min(d, Math.max(0, e.hp - phaseFloor(e, k)));
    if (e.hp - d <= phaseFloor(e, k) + 1e-7) nextPhase(s, e, k, def);
  }
  if (!def.ghosts.includes(e.type)) return d;
  d = Math.min(d, Math.max(0, e.hp - 1)); // ghosts never die from damage
  const weakAt = Math.max(1, e.maxHp * tune(s, def.keys.weakAt));
  if (e.hp - d <= weakAt && (!boss || k.phase === PHASES)) {
    if (k.weak <= 0 && k.held < 0) floatText(s, lineRef('room.kit.tether_now'), e.x, e.y - 30, '#d6fff2', 0.9);
    k.weak = tune(s, def.keys.weakTime);
  }
  return d;
}

function nextPhase(s: Sim, e: Enemy, k: KitEnemy, def: AnyKitDef): void {
  k.phase++;
  k.pause = tune(s, def.keys.phasePause);
  k.windup = 0;
  s.w.shots.length = 0;
  floatText(s, lineRef('room.kit.phase', {phase: k.phase}), e.x, e.y - 55, '#ffd89a', 1.3);
}

// Force a boss into its next phase (Dev Mode), as if a hit had crossed the line.
export function kitNextPhase(s: Sim, def: AnyKitDef): void {
  const e = bossOf(s);
  if (!e) return;
  const k = kitEnemy(e);
  if (k.phase >= PHASES) return;
  e.hp = Math.min(e.hp, phaseFloor(e, k));
  nextPhase(s, e, k, def);
}

// What a defeated enemy does (the enemyDeath hook; the shared code has credited the kill).
export function kitDeath(s: Sim, def: AnyKitDef, e: Enemy, noDrop: boolean, kind: string, owner: number): boolean {
  e.hp = 0;
  spark(s, e.x, e.y, def.color, 15, 140);
  def.onDefeat?.(s, e, kind, owner);
  if (e.type === def.boss) { kitFinish(s, def); return true; }
  if (noDrop) return true;
  const stream = `${def.id}-drops`;
  if (rand(s, stream) < GOLD_DROP) spawnPickup(s, 'gold', e.x, e.y);
  else if (rand(s, stream) < SHIELD_DROP) spawnPickup(s, 'shield', e.x, e.y);
  return true;
}

// Defeat an enemy outright (a capture): credit, then the same death as a kill.
export function kitDefeat(s: Sim, def: AnyKitDef, e: Enemy, owner: number, kind: string): void {
  if (e.dead) return;
  e.dead = true;
  e.killedBy = kind;
  e.creditPid = owner;
  creditEnemy(s, e);
  kitDeath(s, def, e, false, kind, owner);
}

// Summon the boss (once): the final act of the room.
export function kitAwaken(s: Sim, def: AnyKitDef): void {
  const st = kitState(s);
  if (!st || st.stage === 'boss' || st.stage === 'clear') return;
  const e = spawnAt(s, def.boss, def.bossSpot.x, def.bossSpot.y);
  if (!e) return;
  e.spawn = BOSS_FADE;
  e.shootT = BOSS_FIRST_ATTACK;
  crown(s, def, st, e);
}

// A boss that arrived without the summons (Dev Mode's spawn) is summoned in place: its arena, shields or car, its
// banner and the boss stage (legacy: a boss spawn calls xAwaken).
export function adoptBoss(s: Sim, def: AnyKitDef, st: KitState): void {
  const e = s.w.enemies.find(en => !en.dead && en.type === def.boss);
  if (e && st.stage !== 'clear') crown(s, def, st, e);
}

function crown(s: Sim, def: AnyKitDef, st: KitState, e: Enemy): void {
  st.stage = 'boss';
  st.spawnT = BOSS_WAVE_DELAY;
  st.bossId = e.id;
  def.onAwaken?.(s, st, e);
  announce(s, lineRef(`room.${def.id}.boss_name`), def.hint?.(s, st, e) ?? null, '', 2.2,
    lineRef('room.kit.final_act'));
}

// The boss hint: a pause warning while it changes phase or arrives, else the room's hint.
export function kitHint(s: Sim, def: AnyKitDef, st: KitState, e: Enemy): LineRef | null {
  if (kitEnemy(e).pause > 0 || e.spawn > 0) return lineRef('room.kit.phase_change');
  return def.hint?.(s, st, e) ?? null;
}

// The boss fell: save the stats, clear every enemy and every shot in flight (player bullets too), reset the players'
// room abilities, then the shared room clear (bonus, gifts, exits).
export function kitFinish(s: Sim, def: AnyKitDef): void {
  const st = kitState(s), rec = roomRecord(s);
  if (!st || st.stage === 'clear' || rec.cleared) return;
  def.onFinish?.(s, st);
  for (const [k, v] of Object.entries(st.stats)) rec.extra[k] = v;
  rec.extra.bossDead = 1;
  st.stage = 'clear';
  st.bossId = -1;
  const w = s.w;
  for (const e of w.enemies) e.dead = true;
  for (const b of w.bullets) b.dead = true;
  for (const shot of w.shots) shot.dead = true;
  w.enemies.length = 0; w.bullets.length = 0; w.shots.length = 0;
  rebuildGrid(s);
  for (const p of w.players) {
    if (!p.connected) continue;
    kitPlayer(s, def, p).cd = 0;
    def.resetPlayer?.(s, p, false);
  }
  clearWave(s);
}
