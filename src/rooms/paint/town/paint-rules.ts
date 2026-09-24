// Paint the Town's rules: the presses (ink one teal and stand on it to claim it), murals that reveal once their
// stencil is inked, the best share of the floor, Squid Roll (a dash that starts in teal ink and inks its path),
// faster movement on your own ink, the town's two ink crates, and the HUD. The pink team is in paint-pink.ts, the
// players' ink weapons in ink-guns.ts.
import {clamp, cos, distXY, sin, type Vec} from '../../../core/core-api.ts';
import {
  addScore, floatText, livingPlayers, notice, spawnPickup, sound, tune, type Enemy, type Player,
  type RoomMarker, type Sim,
} from '../../../sim/sim-api.ts';
import {bossOf, bump, kitPlayer, nearestSafe, positionSafe, type AnyKitDef, type Box} from '../../kit/kit-api.ts';
import {INK_DROPS, INK_SPLATS, PAINT_COLORS, PAINT_LAYOUT, PAINT_TEXT} from '../paint.data.ts';
import {
  muralPainted, paintDisk, paintState, saveTown, TEAM, teamAt, tealShare, type InkPlayer, type PaintState,
  type Press,
} from './paint-state.ts';
import {PAINT_KEYS} from './paint-tuning.ts';

const CRATES: readonly Box[] = PAINT_LAYOUT.crates.map(([x, y, w, h]) => ({x, y, w, h}));
const PROMPT_REACH = 56, SAFE_PICKUP = 12;
const inker = (s: Sim, def: AnyKitDef, p: Player) => kitPlayer<InkPlayer>(s, def, p);

export const paintWalls = (): readonly Box[] => CRATES;
const SURFACES = {walls: paintWalls};

// On first entry: the Splat Roller and Splat Charger wait on the floor, and everyone starts in a pool of teal ink so
// Squid Roll works at once.
export function paintEnter(s: Sim, st: PaintState): void {
  for (const [type, x, y] of PAINT_LAYOUT.extraGuns) spawnPickup(s, type, x, y, 45);
  for (const p of s.w.players) if (p.connected) paintDisk(st, p.x, p.y, INK_SPLATS.enter, TEAM.teal);
}

export function paintStep(s: Sim, st: PaintState): void {
  for (const press of st.presses) if (!press.done) stepPress(s, st, press);
  for (const [i, m] of st.murals.entries()) {
    if (m.done || !muralPainted(st, m)) continue;
    m.done = true;
    bump(st, 'murals');
    floatText(s, `${PAINT_TEXT.mural}${i + 1}${PAINT_TEXT.revealed}`, m.x, m.y - 26, PAINT_COLORS.mural, 1);
    addScore(s, tune(s, PAINT_KEYS.muralValue), -1);
    sound(s, 'cash');
  }
  st.stats.paintBest = Math.max(st.stats.paintBest ?? 0, tealShare(st));
}

// A press fills while it is teal and someone stands on it, and slowly drains otherwise.
function stepPress(s: Sim, st: PaintState, press: Press): void {
  const reach = tune(s, PAINT_KEYS.pressReach);
  const holder = livingPlayers(s).find(p => distXY(p.x, p.y, press.x, press.y) < reach);
  const rate = 1 / tune(s, PAINT_KEYS.pressTime);
  const filling = !!holder && teamAt(st, press.x, press.y) === TEAM.teal;
  press.progress = clamp(press.progress + (filling ? rate : -rate * tune(s, PAINT_KEYS.pressDecay)) * s.dt, 0, 1);
  if (press.progress >= 1) claim(s, st, press, holder?.pid ?? -1);
}

function claim(s: Sim, st: PaintState, press: Press, pid: number): void {
  press.done = true;
  press.progress = 1;
  bump(st, 'presses');
  floatText(s, PAINT_TEXT.claimed, press.x, press.y - 30, PAINT_COLORS.claimed, 1.1);
  addScore(s, tune(s, PAINT_KEYS.pressValue), pid);
  sound(s, 'power');
}

export const pressesDone = (st: PaintState) => st.presses.filter(p => p.done).length;

// SQUID ROLL: from your own teal ink, a quick dash toward your aim that inks its path; brief hit protection.
export function paintAction(s: Sim, def: AnyKitDef, p: Player, ready: boolean): number | null {
  const st = paintState(s), q = inker(s, def, p);
  if (!st || !ready || q.dash > 0) return null;
  if (teamAt(st, p.x, p.y) !== TEAM.teal) { notice(s, PAINT_TEXT.noInk, p.pid); return null; }
  q.dash = tune(s, PAINT_KEYS.dashTime);
  q.dashAim = p.aim;
  q.charge = 0; q.release = false;
  p.invuln = Math.max(p.invuln, q.dash + 0.03);
  paintDisk(st, p.x, p.y, INK_SPLATS.dashStart, TEAM.teal);
  return tune(s, PAINT_KEYS.dashCooldown);
}

// While rolling, the dash replaces walking (crates still stop it).
export function paintMotion(s: Sim, def: AnyKitDef, p: Player): Vec | null {
  const q = inker(s, def, p);
  if (q.dash <= 0) return null;
  q.dash = Math.max(0, q.dash - s.dt);
  const step = tune(s, PAINT_KEYS.dashSpeed) * s.dt;
  return {x: cos(q.dashAim) * step, y: sin(q.dashAim) * step};
}

// A roll inks the floor it crosses (combat only: nothing is painted once the room is clear, legacy V2).
export function paintAfterMove(s: Sim, def: AnyKitDef, p: Player): void {
  const st = paintState(s), q = inker(s, def, p);
  if (st && q.dash > 0 && s.w.phase === 'combat' && st.stage !== 'clear') {
    paintDisk(st, p.x, p.y, INK_SPLATS.dash, TEAM.teal);
  }
}

export function paintSpeed(s: Sim, p: Player): number {
  const st = paintState(s);
  return st && teamAt(st, p.x, p.y) === TEAM.teal ? tune(s, PAINT_KEYS.onInk) : 1;
}

// Death, respawn, continue and the room clear end a roll, a charge and the guard. A contestant back in the fight
// (respawn, continue) lands in a fresh pool of teal ink, so Squid Roll works at once.
export function paintReset(s: Sim, def: AnyKitDef, p: Player, died: boolean): void {
  const q = inker(s, def, p), st = paintState(s);
  q.dash = 0; q.charge = 0; q.release = false; q.held = false; q.guard = 0;
  if (died || !st || st.stage === 'clear' || s.w.phase !== 'combat') return;
  paintDisk(st, p.x, p.y, INK_SPLATS.respawn, TEAM.teal);
}

// A player's blast inks the floor it covers.
export function paintSplash(s: Sim, x: number, y: number, r: number): void {
  const st = paintState(s);
  if (st && st.stage !== 'clear') paintDisk(st, x, y, r, TEAM.teal);
}

// The Director falls: the best share (including this moment), then the town is saved for a return visit.
export function paintFinish(s: Sim, st: PaintState): void {
  st.stats.paintBest = Math.max(st.stats.paintBest ?? 0, tealShare(st));
  saveTown(s, st);
}

// Supplies take turns through every ink weapon (legacy N1).
export function paintSupply(s: Sim): string | null {
  const st = paintState(s);
  if (!st) return null;
  return INK_DROPS[st.drops++ % INK_DROPS.length] ?? null;
}

// Nothing lands inside a crate, where it could never be collected (legacy V1): it moves to the nearest clear spot.
export function paintSpawnPickup(s: Sim, type: string, x: number, y: number, ttl: number): boolean {
  if (positionSafe(s, SURFACES, x, y, SAFE_PICKUP)) return false;
  const spot = nearestSafe(s, SURFACES, x, y, SAFE_PICKUP);
  if (!positionSafe(s, SURFACES, spot.x, spot.y, SAFE_PICKUP)) return false;
  spawnPickup(s, type, spot.x, spot.y, ttl);
  return true;
}

// Sponsor gifts wait below the crates.
export const paintGiftSpot = (_s: Sim, x: number): Vec => ({x, y: PAINT_LAYOUT.giftY});

export function directorExposed(s: Sim, e: Enemy | null = bossOf(s)): boolean {
  const st = paintState(s);
  return !!st && !!e && teamAt(st, e.x, e.y) === TEAM.teal;
}

export const paintHint = (s: Sim, e: Enemy) => (directorExposed(s, e) ? PAINT_TEXT.exposed : PAINT_TEXT.hint);

export function paintObjective(st: PaintState): string {
  return `PRESSES ${pressesDone(st)}/3 / ${Math.round(tealShare(st) * 100)}% PAINTED`;
}

// Near an unclaimed press: what it needs. Otherwise the room's standing prompt.
export function paintPrompt(s: Sim, st: PaintState, p: Player): string | null {
  const press = st.presses.find(q => !q.done && distXY(p.x, p.y, q.x, q.y) < PROMPT_REACH);
  if (!press) return null;
  if (teamAt(st, press.x, press.y) !== TEAM.teal) return PAINT_TEXT.inkPress;
  const left = (1 - press.progress) * tune(s, PAINT_KEYS.pressTime);
  return `${PAINT_TEXT.hold}${left.toFixed(1)}s`;
}

export function paintFields(s: Sim, st: PaintState, p: Player): [string, string][] {
  const out: [string, string][] = [['MURALS', `${st.stats.murals ?? 0}/5`],
    ['BEST', `${Math.round((st.stats.paintBest ?? 0) * 100)}%`]];
  const boss = bossOf(s), q = st.presses.find(r => !r.done && distXY(p.x, p.y, r.x, r.y) < PROMPT_REACH);
  if (q) out.push(['PRESS', `${Math.round(q.progress * 100)}%`]);
  if (boss) out.push(['DIRECTOR', directorExposed(s, boss) ? 'EXPOSED' : 'ARMOURED']);
  return out;
}

export function paintMarkers(_s: Sim, st: PaintState): RoomMarker[] {
  return st.presses.flatMap((q, i) => (q.done ? [] : [{x: q.x, y: q.y, label: `PRESS ${i + 1}`, color: '#ffdb39'}]));
}

// Dev Mode: ink the whole floor teal; claim every press.
export function inkEverything(s: Sim): void {
  const st = paintState(s);
  if (st && st.stage !== 'clear') st.paint.fill(TEAM.teal);
}
export function claimPresses(s: Sim): void {
  const st = paintState(s);
  if (!st) return;
  for (const press of st.presses) if (!press.done) claim(s, st, press, -1);
}
