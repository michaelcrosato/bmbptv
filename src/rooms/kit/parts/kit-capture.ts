// Captures: ghost types (KitDef.ghosts) never die from damage. Shot down to weakAt of their health they weaken
// (kitDamage); a player tethers a weak ghost with the room action, swings it through other enemies, and holds it
// over a ready trap to capture it. Counters kept in the room's stats: captures, trapMask (traps used, one bit each)
// and swingBest (most enemies one tethered ghost has hit; one still arriving or a boss mid-pause doesn't count).
import {cos, distXY, lineRef, sin} from '../../../core/core-api.ts';
import {
  damageEnemy, floatText, isAlive, notice, sound, spark, tune, type Enemy, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import type {AnyKitDef, CapturePlayer, KitState, Trap} from '../kit-types.ts';
import {kitDefeat} from '../engine/kit-boss.ts';
import {bump, kitEnemy, kitPlayer, SPAWN_IMMUNE} from '../engine/kit-state.ts';

// Distances in world units, times in seconds.
export const CAPTURE_RULES = {
  reach: 200,        // tether range
  hold: 68,          // the ghost floats this far along the holder's aim
  follow: 7,         // how quickly it follows (per second)
  snap: 210,         // the tether breaks beyond this
  swingSpeed: 22,    // a ghost moving faster than this is a weapon
  swingDamage: 4, swingGrace: 0.75,
  trapRadius: 33, trapHold: 0.5, recharge: 2.5,
  swingIds: 150,
} as const;

const captureOf = (s: Sim, def: AnyKitDef, p: Player) => kitPlayer<CapturePlayer>(s, def, p);

// The nearest weak, free ghost within reach, or null.
export function tetherTarget(s: Sim, p: Player): Enemy | null {
  let best: Enemy | null = null, bestD: number = CAPTURE_RULES.reach;
  for (const e of s.w.enemies) {
    const k = kitEnemy(e);
    if (e.dead || k.weak <= 0 || k.held >= 0) continue;
    const d = distXY(e.x, e.y, p.x, p.y);
    if (d < bestD) { best = e; bestD = d; }
  }
  return best;
}

// The tether action: release a held ghost (cooldown 0), else grab the nearest weak one. Returns the cooldown, or
// null when nothing happened.
export function tetherAction(s: Sim, def: AnyKitDef, p: Player, ready: boolean, cooldown: number): number | null {
  const q = captureOf(s, def, p);
  if (q.tether >= 0) { releaseTether(s, def, p); return 0; }
  if (!ready) return null;
  const e = tetherTarget(s, p);
  if (!e) { notice(s, lineRef('room.kit.weaken_spirit'), p.pid); return null; }
  kitEnemy(e).held = p.pid;
  q.tether = e.id;
  q.swing = [];
  return cooldown;
}

export function releaseTether(s: Sim, def: AnyKitDef, p: Player): void {
  const q = captureOf(s, def, p);
  const e = s.w.enemies.find(en => en.id === q.tether);
  if (e) { kitEnemy(e).held = -1; kitEnemy(e).capture = 0; }
  q.tether = -1;
}

// Each step: traps recharge, stale tethers drop, held ghosts follow their holder, swing into enemies and are
// captured on ready traps.
export function stepCaptures(s: Sim, def: AnyKitDef, st: KitState, traps: Trap[]): void {
  for (const t of traps) t.t = Math.max(0, t.t - s.dt);
  for (const p of s.w.players) {
    const q = captureOf(s, def, p);
    if (q.tether >= 0 && !s.w.enemies.some(e => !e.dead && e.id === q.tether && kitEnemy(e).held === p.pid)) {
      q.tether = -1;
    }
  }
  for (const e of [...s.w.enemies]) {
    if (st.stage === 'clear') return;
    if (!e.dead && kitEnemy(e).held >= 0) stepHeld(s, def, st, traps, e);
  }
}

function stepHeld(s: Sim, def: AnyKitDef, st: KitState, traps: Trap[], e: Enemy): void {
  const k = kitEnemy(e), holder = s.w.players[k.held];
  if (!holder || !isAlive(holder) || captureOf(s, def, holder).tether !== e.id) {
    if (holder && captureOf(s, def, holder).tether === e.id) captureOf(s, def, holder).tether = -1;
    k.held = -1; k.capture = 0;
    return;
  }
  const R = CAPTURE_RULES, f = Math.min(1, s.dt * R.follow), x0 = e.x, y0 = e.y;
  e.x += (holder.x + cos(holder.aim) * R.hold - e.x) * f;
  e.y += (holder.y + sin(holder.aim) * R.hold - e.y) * f;
  k.weak = tune(s, def.keys.weakTime); // it stays weak while held
  if (distXY(holder.x, holder.y, e.x, e.y) > R.snap) { releaseTether(s, def, holder); return; }
  if (distXY(x0, y0, e.x, e.y) > s.dt * R.swingSpeed) swing(s, def, st, e, holder);
  const i = traps.findIndex(t => t.t <= 0 && distXY(t.x, t.y, e.x, e.y) < R.trapRadius);
  k.capture = i >= 0 ? k.capture + s.dt : 0;
  if (i >= 0 && k.capture > R.trapHold) capture(s, def, st, traps, e, i, holder);
}

function swing(s: Sim, def: AnyKitDef, st: KitState, e: Enemy, holder: Player): void {
  const R = CAPTURE_RULES, q = captureOf(s, def, holder);
  for (const other of [...s.w.enemies]) {
    const ko = kitEnemy(other);
    if (other === e || other.dead || ko.held >= 0 || ko.hitCD > 0) continue;
    if (distXY(e.x, e.y, other.x, other.y) >= e.r + other.r + 8) continue;
    ko.hitCD = R.swingGrace;
    const lands = other.spawn <= SPAWN_IMMUNE && ko.pause <= 0; // arrivals and a pausing boss shrug it off
    damageEnemy(s, other, R.swingDamage, {kind: 'swing', owner: holder.pid});
    if (lands && !q.swing.includes(other.id) && q.swing.length < R.swingIds) q.swing.push(other.id);
    st.stats.swingBest = Math.max(st.stats.swingBest ?? 0, q.swing.length);
    spark(s, other.x, other.y, '#bdffdf', 8, 120);
  }
}

function capture(s: Sim, def: AnyKitDef, st: KitState, traps: Trap[], e: Enemy, i: number, holder: Player): void {
  const trap = traps[i] as Trap;
  captureOf(s, def, holder).tether = -1;
  trap.t = CAPTURE_RULES.recharge;
  trap.used++;
  st.stats.trapMask = (st.stats.trapMask ?? 0) | (1 << i);
  bump(st, 'captures');
  floatText(s, lineRef('room.kit.spirit_captured'), trap.x, trap.y - 25, '#a8f6d8', 1.2);
  sound(s, 'power');
  kitDefeat(s, def, e, holder.pid, 'capture');
}
