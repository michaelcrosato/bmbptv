// The pink team: daubers and heavy rollers ink the floor pink as they walk (and walk faster on pink they already
// laid), fire pink shots or sweep a roller, and the Colour Director inks a wake behind it and stomps pink under
// itself each time it attacks: phase 1 sloshes, phase 2 rolls, phase 3 opens a brella fan. It is armoured unless it
// stands on teal ink. Every shot's path is inked in its team's colour; a raised brella blocks what comes at it.
import {angleDiff, atan2, cos, distXY, len, sin} from '../../../core/core-api.ts';
import {
  emit, emitShot, hitPlayer, livingPlayers, tune, type Enemy, type Player, type Shot, type Sim,
} from '../../../sim/sim-api.ts';
import {bossOf, cellAt, kitEnemy, kitPlayer, SHARED_KEYS, visible, type AnyKitDef} from '../../kit/kit-api.ts';
import {INK_GUARD, INK_SPLATS, PAINT_COLORS, PINK_ATTACKS} from '../paint.data.ts';
import {paintWalls} from './paint-rules.ts';
import {
  PAINT_GRID, paintDisk, paintLine, paintState, TEAM, teamAt, type InkPlayer, type PaintState,
} from './paint-state.ts';
import {PAINT_KEYS} from './paint-tuning.ts';

const SURFACES = {walls: paintWalls};
const DIRECTOR = 'xDirector', ROLLER = 'xRoller';
const DIRECTOR_PATH = [0.45, 0.8] as const; // its drift (the KitDef's bossPath), for the wake behind it

// An ink burst the view draws (a deterministic splash of blobs).
export function inkBurst(s: Sim, x: number, y: number, color: string, count: number): void {
  emit(s, {k: 'fx', fx: 'room', name: 'burst', x, y, seed: count, a: 0, b: 0, color});
}

// Each step an active enemy inks the floor. Daubers and rollers paint under themselves and speed up on pink they
// laid before (judged before this step's paint: legacy N4); the Director leaves a wake behind it but never repaints
// the cell it stands on, so teal ink under it holds until it moves off or attacks.
export function pinkTick(s: Sim, e: Enemy): number {
  const st = paintState(s);
  if (!st || st.stage === 'clear') return 1;
  if (e.type === DIRECTOR) { wake(st, e); return 1; }
  const onPink = teamAt(st, e.x, e.y) === TEAM.pink;
  paintDisk(st, e.x, e.y, e.type === ROLLER ? INK_SPLATS.roller : INK_SPLATS.dauber, TEAM.pink);
  return onPink ? tune(s, PAINT_KEYS.pinkSpeed) : 1;
}

function wake(st: PaintState, e: Enemy): void {
  const age = kitEnemy(e).age, dx = cos(age * DIRECTOR_PATH[0]), dy = sin(age * DIRECTOR_PATH[1]), d = len(dx, dy);
  if (d < 0.05) return;
  const back = e.r + INK_SPLATS.directorWakeBack;
  paintDisk(st, e.x - dx / d * back, e.y - dy / d * back, INK_SPLATS.directorWake, TEAM.pink);
}

export function directorArmor(s: Sim, e: Enemy): number {
  const st = paintState(s);
  if (!st || e.type !== DIRECTOR) return 1;
  return teamAt(st, e.x, e.y) === TEAM.teal ? 1 : tune(s, PAINT_KEYS.armor);
}

// An attack (the kit's attack hook, after the windup): always handled here, so the kit's plain fan never fires.
export function pinkAttack(s: Sim, e: Enemy): boolean {
  const st = paintState(s);
  if (!st) return true;
  const boss = e.type === DIRECTOR, phase = kitEnemy(e).phase;
  if (boss) paintDisk(st, e.x, e.y, INK_SPLATS.directorStomp, TEAM.pink); // the Director re-inks its floor
  if (e.type === ROLLER || (boss && phase === 2)) { rollerSweep(s, st, e); return true; }
  const kind = !boss ? 'shooter' : phase === 1 ? 'slosher' : 'brella';
  const [count, step, speed, r, life] = !boss ? PINK_ATTACKS.dauber : phase === 1 ? PINK_ATTACKS.slosh
    : PINK_ATTACKS.brella;
  const v = speed * tune(s, SHARED_KEYS.bulletSpeed) * tune(s, {key: `enemy.${e.type}.bulletSpeed`, def: 1});
  for (let i = 0; i < count; i++) {
    const a = e.heading + (i - (count - 1) / 2) * step, before = s.w.shots.length;
    emitShot(s, e.x, e.y, cos(a) * v, sin(a) * v, `paint-${kind}`, e.type);
    const shot = s.w.shots.length > before ? s.w.shots[s.w.shots.length - 1] : undefined;
    if (shot) { shot.r = r; shot.t = life; }
  }
  return true;
}

// A roller sweep: seven lanes of pink ink (each only if nothing blocks it), then everyone in the cone in front is
// hit unless a brella faces the roller.
function rollerSweep(s: Sim, st: PaintState, e: Enemy): void {
  const S = PINK_ATTACKS.sweep, a = e.heading;
  for (let i = -S.rays; i <= S.rays; i++) {
    const ang = a + i * S.step, ex = e.x + cos(ang) * S.paint, ey = e.y + sin(ang) * S.paint;
    if (visible(s, SURFACES, e, {x: ex, y: ey})) paintLine(st, e.x, e.y, ex, ey, INK_SPLATS.sweep, TEAM.pink);
  }
  for (const p of livingPlayers(s)) {
    if (distXY(p.x, p.y, e.x, e.y) >= S.reach || !visible(s, SURFACES, e, p)) continue;
    if (Math.abs(angleDiff(a, atan2(p.y - e.y, p.x - e.x))) >= S.cone) continue;
    if (!guarded(p, e.x, e.y)) hitPlayer(s, p);
  }
  inkBurst(s, e.x + cos(a) * S.burst, e.y + sin(a) * S.burst, PAINT_COLORS.pinkBurst, 14);
}

// The brella's guard: raised for a moment after each brella shot, it blocks what comes from within 1 rad of the aim.
function guarded(p: Player, fromX: number, fromY: number): boolean {
  const q = p.room as InkPlayer | null;
  if (!q || q.guard <= 0) return false;
  return Math.abs(angleDiff(p.aim, atan2(fromY - p.y, fromX - p.x))) < INK_GUARD.cone;
}

// The kit's guard hook: a pink shot reached a player. Blocked or not, it splashes.
export function paintGuard(s: Sim, def: AnyKitDef, p: Player, shot: Shot, fromX: number, fromY: number): boolean {
  kitPlayer(s, def, p);
  const blocked = guarded(p, fromX, fromY);
  inkBurst(s, shot.x, shot.y, blocked ? PAINT_COLORS.blocked : PAINT_COLORS.splat, 6);
  return blocked;
}

// Shot paths are inked after any hit is judged (the kit's trail hook): teal for the players, pink for the enemies,
// with a splat where a shot lands. The Director's body shields the floor it stands on from the players' shots, so
// shooting it never exposes it by itself (legacy N3: every hit inked its own way in); rolls, swings, the charger's
// line, blasts and ink laid before it walked in still do.
export function paintTrail(s: Sim, x0: number, y0: number, x1: number, y1: number, hostile: boolean,
  hit: boolean): void {
  const st = paintState(s);
  if (!st) return;
  const team = hostile ? TEAM.pink : TEAM.teal, I = INK_SPLATS;
  const chief = hostile ? null : bossOf(s), under = chief ? cellAt(PAINT_GRID, chief.x, chief.y) : -1;
  const was = under >= 0 ? st.paint[under] : undefined;
  paintLine(st, x0, y0, x1, y1, hostile ? (hit ? I.enemyHitPath : I.enemyPath) : I.shotPath, team);
  if (hit) paintDisk(st, x1, y1, hostile ? I.enemyHit : I.shotHit, team);
  if (was !== undefined) st.paint[under] = was;
}

export function pinkDefeat(s: Sim, e: Enemy): void { inkBurst(s, e.x, e.y, PAINT_COLORS.deathBurst, 20); }
