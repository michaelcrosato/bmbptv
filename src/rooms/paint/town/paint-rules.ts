// Paint the Town's rules: the presses (ink one teal and stand on it to claim it), murals that reveal once their
// stencil is inked, the best share of the floor, Squid Roll (a dash that starts in teal ink and inks its path),
// faster movement on your own ink, the town's two ink crates, and the HUD. The pink team is in paint-pink.ts, the
// players' ink weapons in ink-guns.ts.
import {clamp, cos, distXY, lineRef, sin, type LineRef, type Vec} from '../../../core/core-api.ts';
import {
  addScore, floatText, livingPlayers, notice, spawnPickup, sound, tune, type Enemy, type Player,
  type RoomMarker, type Sim,
} from '../../../sim/sim-api.ts';
import {bossOf, bump, kitPlayer, type AnyKitDef, type Box} from '../../kit/kit-api.ts';
import {INK_DROPS, INK_SPLATS, PAINT_COLORS, PAINT_LAYOUT} from '../paint.data.ts';
import {
  muralPainted, paintDisk, paintState, saveTown, TEAM, teamAt, tealShare, type InkPlayer, type PaintState,
  type Press,
} from './paint-state.ts';
import {PAINT_KEYS} from './paint-tuning.ts';

const CRATES: readonly Box[] = PAINT_LAYOUT.crates.map(([x, y, w, h]) => ({x, y, w, h}));
const PROMPT_REACH = 56;
const inker = (s: Sim, def: AnyKitDef, p: Player) => kitPlayer<InkPlayer>(s, def, p);

export const paintWalls = (): readonly Box[] => CRATES;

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
    floatText(s, lineRef('room.paint.mural', {n: i + 1}), m.x, m.y - 26, PAINT_COLORS.mural, 1);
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
  floatText(s, lineRef('room.paint.claimed'), press.x, press.y - 30, PAINT_COLORS.claimed, 1.1);
  addScore(s, tune(s, PAINT_KEYS.pressValue), pid);
  sound(s, 'power');
}

export const pressesDone = (st: PaintState) => st.presses.filter(p => p.done).length;

// SQUID ROLL: from your own teal ink, a quick dash toward your aim that inks its path; brief hit protection.
export function paintAction(s: Sim, def: AnyKitDef, p: Player, ready: boolean): number | null {
  const st = paintState(s), q = inker(s, def, p);
  if (!st || !ready || q.dash > 0) return null;
  if (teamAt(st, p.x, p.y) !== TEAM.teal) { notice(s, lineRef('room.paint.no_ink'), p.pid); return null; }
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

// A hit, a continue and the room clear end a roll, a charge and the guard. A contestant still in the fight (hit,
// continued) gets a fresh pool of teal ink underfoot, so Squid Roll works at once.
export function paintReset(s: Sim, def: AnyKitDef, p: Player, died: boolean): void {
  const q = inker(s, def, p), st = paintState(s);
  q.dash = 0; q.charge = 0; q.release = false; q.held = false; q.guard = 0;
  if (!st || st.stage === 'clear' || s.w.phase !== 'combat' || (died && p.hp <= 0)) return;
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

// Sponsor gifts wait below the crates.
export const paintGiftSpot = (_s: Sim, x: number): Vec => ({x, y: PAINT_LAYOUT.giftY});

export function directorExposed(s: Sim, e: Enemy | null = bossOf(s)): boolean {
  const st = paintState(s);
  return !!st && !!e && teamAt(st, e.x, e.y) === TEAM.teal;
}

export const paintHint = (s: Sim, e: Enemy) =>
  lineRef(directorExposed(s, e) ? 'room.paint.hint_exposed' : 'room.paint.hint');

export function paintObjective(st: PaintState): LineRef {
  return lineRef('room.paint.objective', {n: pressesDone(st), percent: Math.round(tealShare(st) * 100)});
}

// Near an unclaimed press: what it needs. Otherwise the room's standing prompt.
export function paintPrompt(s: Sim, st: PaintState, p: Player): LineRef | null {
  const press = st.presses.find(q => !q.done && distXY(p.x, p.y, q.x, q.y) < PROMPT_REACH);
  if (!press) return null;
  if (teamAt(st, press.x, press.y) !== TEAM.teal) return lineRef('room.paint.prompt_ink');
  const left = (1 - press.progress) * tune(s, PAINT_KEYS.pressTime);
  return lineRef('room.paint.prompt_hold', {seconds: Math.round(left * 10) / 10});
}

export function paintFields(s: Sim, st: PaintState, p: Player): [LineRef, LineRef][] {
  const percent = (v: number) => lineRef('rooms.hud.percent', {percent: Math.round(v * 100)});
  const out: [LineRef, LineRef][] = [
    [lineRef('room.paint.field.murals'), lineRef('rooms.hud.of', {n: st.stats.murals ?? 0, max: 5})],
    [lineRef('room.paint.field.best'), percent(st.stats.paintBest ?? 0)]];
  const boss = bossOf(s), q = st.presses.find(r => !r.done && distXY(p.x, p.y, r.x, r.y) < PROMPT_REACH);
  if (q) out.push([lineRef('room.paint.field.press'), percent(q.progress)]);
  if (boss) {
    out.push([lineRef('room.paint.field.director'),
      lineRef(directorExposed(s, boss) ? 'room.paint.exposed' : 'room.paint.armored')]);
  }
  return out;
}

export function paintMarkers(_s: Sim, st: PaintState): RoomMarker[] {
  return st.presses.flatMap((q, i) => (q.done ? [] : [{x: q.x, y: q.y, label: lineRef('room.paint.marker.press',
    {n: i + 1}), color: '#ffdb39'}]));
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
