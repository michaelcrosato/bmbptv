// The players' ink weapons. Every gun a player picks up fires as its ink counterpart here (the room's fire hook):
// Splattershot, Splat Dualies, Slosher and Splat Brella fire ink shots (the kit sweeps them and inks their paths),
// the Splat Charger charges while fire is held and fires a piercing ink line on release, and the Splat Roller and
// Inkbrush swing a short cone that inks seven lanes (the roller also inks a lane ahead while held). Hits are always
// judged on the floor as it was before the weapon's own ink lands (legacy N3).
import {angleDiff, atan2, clamp, cos, distXY, type InputFrame, lineRef, type LineRef,
  sin} from '../../../core/core-api.ts';
import {
  addBullet, bonusFactor, caption, damageEnemy, emit, floatText, inputBlocked, pickupSpecialWeapon, playerPower,
  randRange, rayWallDistance, roomRecord, say, sound, spark, type Pickup, type Player, type Sim, type SpecialWeaponId,
  type WeaponId,
} from '../../../sim/sim-api.ts';
import {kitPlayer, raySurface, rayToCircle, SPAWN_IMMUNE, visible, type AnyKitDef} from '../../kit/kit-api.ts';
import {
  INK_CHARGER, INK_GUARD, INK_MUZZLE, INK_ROLL_TRAIL, INK_SHOTS, INK_SWINGS, INK_WEAPONS, PAINT_COLORS,
} from '../paint.data.ts';
import {inkBurst} from './paint-pink.ts';
import {paintWalls} from './paint-rules.ts';
import {paintDisk, paintLine, paintState, TEAM, type InkPlayer} from './paint-state.ts';

type InkWeapon = (typeof INK_WEAPONS)[keyof typeof INK_WEAPONS];
interface ShotModel {
  angles: readonly number[]; sides: readonly number[]; r: number; life: number; speed: number; jitter: number;
}
const SURFACES = {walls: paintWalls};
const inker = (s: Sim, def: AnyKitDef, p: Player) => kitPlayer<InkPlayer>(s, def, p);

export const inkWeapon = (type: string): InkWeapon =>
  Object.hasOwn(INK_WEAPONS, type) ? INK_WEAPONS[type as keyof typeof INK_WEAPONS] : INK_WEAPONS.blaster;

// Ink flows only in combat, after the countdown, before the clear.
function canInk(s: Sim): boolean {
  const st = paintState(s);
  return !!st && s.w.phase === 'combat' && st.ready <= 0 && st.stage !== 'clear';
}

// The fire hook: always taken over here. The charger only charges (it fires on release, in inkTick), except under
// touch auto-fire, where it fires by itself at full charge.
export function inkFire(s: Sim, def: AnyKitDef, p: Player, angle: number): boolean {
  const q = inker(s, def, p);
  if (!canInk(s) || q.dash > 0) return true;
  const w = inkWeapon(p.weapon);
  if (w.kind !== 'charger') { fireInk(s, p, w, angle); return true; }
  if (p.input.fire) return true;
  q.charge = Math.min(INK_CHARGER.full, q.charge + s.dt);
  if (q.charge >= INK_CHARGER.full) { fireCharger(s, p, angle, q.charge); q.charge = 0; }
  return true;
}

// Before moving: the guard fades; the charger charges while fire is held and fires once released and ready (a
// release during the gun's reload waits instead of losing the charge: legacy N15); a held roller inks a lane.
export function inkTick(s: Sim, def: AnyKitDef, p: Player, input: InputFrame): void {
  const q = inker(s, def, p);
  q.guard = Math.max(0, q.guard - s.dt);
  const live = canInk(s) && q.dash <= 0 && p.rollT <= 0 && !inputBlocked(s);
  const w = inkWeapon(p.weapon);
  if (w.kind === 'charger' && live) {
    if (input.fire) { q.charge = Math.min(INK_CHARGER.full, q.charge + s.dt); q.release = false; }
    else if (q.charge > 0 && q.held) q.release = true;
    if (q.release && p.fireT <= 0) { fireCharger(s, p, p.aim, q.charge); q.charge = 0; q.release = false; }
  } else if (w.kind !== 'charger' || !canInk(s)) {
    q.charge = 0; q.release = false;
  }
  q.held = input.fire;
  const st = paintState(s);
  if (st && live && input.fire && w.kind === 'roller') {
    const R = INK_ROLL_TRAIL;
    paintDisk(st, p.x + cos(p.aim) * R.ahead, p.y + sin(p.aim) * R.ahead, R.r, TEAM.teal);
  }
}

// One trigger of a non-charger ink weapon.
function fireInk(s: Sim, p: Player, w: InkWeapon, a: number): void {
  p.aim = a;
  p.fireT = w.rate / bonusFactor(s, p, 'rate');
  const dmg = w.damage * playerPower(s, p);
  if (w.kind === 'roller' || w.kind === 'brush') swing(s, p, w.kind, a, dmg);
  else if (w.kind !== 'charger') {
    const m: ShotModel = INK_SHOTS[w.kind], jitter = m.jitter ? randRange(s, 'paint-ink', -m.jitter, m.jitter) : 0;
    m.angles.forEach((off, i) => inkShot(s, p, w.kind, a, a + off + jitter, m.sides[i] ?? 0, m, dmg));
    if (w.kind === 'brella') (p.room as InkPlayer).guard = INK_GUARD.time;
  }
  trigger(s, p, w.kind === 'roller' ? 'ink.roller' : 'ink');
}

function inkShot(s: Sim, p: Player, kind: string, aim: number, angle: number, side: number,
  m: ShotModel, damage: number): void {
  const c = cos(aim), sn = sin(aim);
  addBullet(s, {owner: p.pid, x: p.x + c * INK_MUZZLE - sn * side, y: p.y + sn * INK_MUZZLE + c * side,
    vx: cos(angle) * m.speed, vy: sin(angle) * m.speed, angle, type: `ink-${kind}`, weapon: p.weapon as WeaponId,
    t: m.life, r: m.r, damage});
}

// Roller and brush: every enemy in the cone and in sight is hit, then seven lanes of ink up to the first crate.
function swing(s: Sim, p: Player, kind: 'roller' | 'brush', a: number, dmg: number): void {
  const st = paintState(s), S = INK_SWINGS[kind];
  let hit = false;
  for (const e of [...s.w.enemies]) {
    if (e.dead || e.spawn > SPAWN_IMMUNE || distXY(p.x, p.y, e.x, e.y) >= S.reach + e.r) continue;
    if (!visible(s, SURFACES, p, e) || Math.abs(angleDiff(a, atan2(e.y - p.y, e.x - p.x))) >= S.spread + 0.12) {
      continue;
    }
    damageEnemy(s, e, dmg, {kind: 'ink', owner: p.pid});
    hit = true;
  }
  if (hit) countHit(s, p);
  for (let i = -3; i <= 3 && st; i++) {
    const ang = a + i * S.spread / 3, dx = cos(ang), dy = sin(ang);
    const t = raySurface(s, SURFACES, p.x, p.y, dx, dy, S.reach, 2).t;
    paintLine(st, p.x, p.y, p.x + dx * t, p.y + dy * t, S.paint, TEAM.teal);
  }
  inkBurst(s, p.x + cos(a) * S.reach, p.y + sin(a) * S.reach, PAINT_COLORS.swingBurst, S.burst);
}

// The charger: a line as long as the charge, stopped by crates, that hits every enemy on it; then its ink.
function fireCharger(s: Sim, p: Player, a: number, held: number): void {
  const C = INK_CHARGER, st = paintState(s), w = INK_WEAPONS.laser, charge = clamp(held / C.full, 0, 1);
  p.aim = a;
  p.fireT = w.rate / bonusFactor(s, p, 'rate');
  const dx = cos(a), dy = sin(a), dmg = (C.base + C.bonus * charge) * playerPower(s, p);
  const reach = Math.min(C.reach + C.reachBonus * charge, rayWallDistance(p.x, p.y, dx, dy));
  const t = raySurface(s, SURFACES, p.x, p.y, dx, dy, Math.max(0, reach), C.pad).t;
  const ex = p.x + dx * t, ey = p.y + dy * t;
  let hits = 0;
  for (const e of [...s.w.enemies]) {
    if (e.dead || e.spawn > SPAWN_IMMUNE) continue;
    const at = rayToCircle(p.x, p.y, dx, dy, e.x, e.y, e.r + C.hitPad);
    if (at === null || at > t) continue;
    damageEnemy(s, e, dmg, {kind: 'ink', owner: p.pid});
    hits++;
    inkBurst(s, e.x, e.y, PAINT_COLORS.tealBurst, 10);
  }
  if (hits) countHit(s, p);
  if (st) { paintLine(st, p.x, p.y, ex, ey, C.line, TEAM.teal); paintDisk(st, ex, ey, C.end, TEAM.teal); }
  emit(s, {k: 'fx', fx: 'room', name: 'charger', x: p.x, y: p.y, seed: 0, a: ex, b: ey, color: C.lineColor});
  trigger(s, p, 'ink.charger');
}

function trigger(s: Sim, p: Player, sfx: string): void {
  p.stats.shots++;
  s.w.team.shots++;
  sound(s, sfx);
}

// One hit per trigger, however many enemies it reaches (accuracy never tops 100%).
function countHit(s: Sim, p: Player): void {
  s.w.team.hits++;
  p.stats.hits++;
}

// The HUD's weapon text: the ink name, the seconds left on a picked-up weapon (legacy N16 hid them), and the charge.
export function inkLabel(s: Sim, def: AnyKitDef, p: Player): LineRef {
  const w = inkWeapon(p.weapon), q = inker(s, def, p);
  let label = inkName(p.weapon);
  if (p.weapon !== 'blaster' && p.weaponT > 0) {
    label = lineRef('room.paint.ink_time', {gun: label, seconds: Math.ceil(p.weaponT)});
  }
  if (w.kind === 'charger') {
    label = lineRef('room.paint.ink_charge', {gun: label, percent: Math.round(q.charge / INK_CHARGER.full * 100)});
  }
  return label;
}

// Picking up a gun here takes it under its ink name (the shared inventory rules set its time).
export function inkCollect(s: Sim, p: Player, item: Pickup): boolean {
  if (!Object.hasOwn(INK_WEAPONS, item.type) || item.type === 'blaster') return false;
  item.collected = true;
  pickupSpecialWeapon(s, p, item.type as SpecialWeaponId);
  const w = inkWeapon(item.type);
  caption(s, lineRef('room.paint.ink_caption', {gun: inkName(item.type),
    seconds: Math.round(p.weaponMax * 10) / 10}), 4);
  floatText(s, inkName(item.type), item.x, item.y - 14, w.color, 1);
  spark(s, item.x, item.y, w.color, 8, 90);
  sound(s, 'power');
  say(s, 'powerup', true);
  p.stats.pickups++;
  roomRecord(s).prizes++;
  return true;
}

// An ink weapon's name, as a line (room.paint.ink.<gun>).
export const inkName = (gun: string): LineRef =>
  lineRef(`room.paint.ink.${Object.hasOwn(INK_WEAPONS, gun) ? gun : 'blaster'}`);
