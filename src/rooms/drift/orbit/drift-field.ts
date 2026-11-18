// Star Drift's field: wrecks that drift and bounce off the arena edge (a fast one somebody pushed or shot rams the
// first enemy it touches), a fresh wreck when few are left, salvage that drifts, slows, is picked up by touch (three
// at most) and delivered at the receiver, and the Collector's three orbiting shields: while any stands it is
// armoured, and in its last phase it also fires a ring and pulls everyone toward it.
import {clamp, cos, distXY, exp, keepWhere, len, type LineRef, lineRef, sin, TAU} from '../../../core/core-api.ts';
import {
  addScore, BOUNDS, damageEnemy, emitShot, explodeFx, floatText, healthScale, livingPlayers, sound, spark, tune,
  type Enemy, type Player, type RoomMarker, type Sim,
} from '../../../sim/sim-api.ts';
import {
  bossOf, bump, deliverCargo, kitEnemy, kitId, kitPlayer, SHARED_KEYS, type AnyKitDef, type Prop,
} from '../../kit/kit-api.ts';
import {DRIFT_COLORS, DRIFT_LAYOUT} from '../drift.data.ts';
import {
  addRock, breakRock, driftState, liveRocks, liveShields, type DriftPlayer, type DriftState, type Rock, type Shield,
} from './drift-state.ts';
import {DRIFT_KEYS} from './drift-tuning.ts';

const L = DRIFT_LAYOUT, RAM_GRACE = 0.5, RAM_BOUNCE = -0.7, SALVAGE_DRAG = 0.5, SALVAGE_GRAB = 26, FEW = 3;
const RING = {count: 12, speed: 110, turn: 0.2, cap: 190};

export function driftProps(s: Sim): readonly Prop[] {
  const st = driftState(s);
  return st ? [...liveRocks(st), ...liveShields(st)] : [];
}

export function driftStep(s: Sim, def: AnyKitDef, st: DriftState): void {
  for (const rock of st.rocks) stepRock(s, rock);
  keepWhere(st.rocks, r => !r.dead);
  if (st.stage === 'clear') return;
  refill(s, st);
  const boss = bossOf(s);
  for (const q of st.shields) {
    if (!boss || q.dead) continue;
    q.angle += s.dt * L.satellites.spin;
    q.x = boss.x + cos(q.angle) * L.satellites.rx;
    q.y = boss.y + sin(q.angle) * L.satellites.ry;
  }
  keepWhere(st.shields, q => !q.dead);
  stepSalvage(s, def, st);
}

function stepRock(s: Sim, rock: Rock): void {
  if (rock.dead) return;
  rock.hitT = Math.max(0, rock.hitT - s.dt);
  rock.x += rock.vx * s.dt;
  rock.y += rock.vy * s.dt;
  if (rock.x < BOUNDS.l + rock.r || rock.x > BOUNDS.r - rock.r) {
    rock.vx = -rock.vx;
    rock.x = clamp(rock.x, BOUNDS.l + rock.r, BOUNDS.r - rock.r);
  }
  if (rock.y < BOUNDS.t + rock.r || rock.y > BOUNDS.b - rock.r) {
    rock.vy = -rock.vy;
    rock.y = clamp(rock.y, BOUNDS.t + rock.r, BOUNDS.b - rock.r);
  }
  if (rock.owner < 0 || rock.hitT > 0 || len(rock.vx, rock.vy) <= tune(s, DRIFT_KEYS.rockSpeed)) return;
  const e = s.w.enemies.find(en => !en.dead && en.spawn <= 0 && distXY(en.x, en.y, rock.x, rock.y) < en.r + rock.r);
  if (!e) return;
  damageEnemy(s, e, tune(s, DRIFT_KEYS.rockDamage), {kind: 'wreckage', owner: rock.owner});
  rock.hitT = RAM_GRACE;
  rock.vx *= RAM_BOUNCE;
  rock.vy *= RAM_BOUNCE;
}

// When few wrecks are left, a new one drifts in from an edge every `refill` seconds (new: the field never runs dry).
function refill(s: Sim, st: DriftState): void {
  const every = tune(s, DRIFT_KEYS.refill);
  if (every <= 0 || liveRocks(st).length >= FEW) { st.refillT = every; return; }
  st.refillT -= s.dt;
  if (st.refillT > 0) return;
  st.refillT = every;
  const n = kitId(st), left = n % 2 === 0, y = 90 + (n * 97) % 380;
  addRock(st, left ? BOUNDS.l + 40 : BOUNDS.r - 40, y, left ? 30 : -30, (n % 3 - 1) * 18, 2, -1);
  floatText(s, lineRef('room.drift.wreck'), left ? 120 : 840, y - 34, DRIFT_COLORS.accent, 1);
}

// Salvage drifts and slows; a player with room (three pieces at most) picks it up by touch once it may be grabbed;
// cargo is delivered at the receiver.
function stepSalvage(s: Sim, def: AnyKitDef, st: DriftState): void {
  const A = L.salvageArea, drag = exp(-s.dt * SALVAGE_DRAG);
  for (const q of st.salvage) {
    q.x = clamp(q.x + q.vx * s.dt, A.l, A.r);
    q.y = clamp(q.y + q.vy * s.dt, A.t, A.b);
    q.vx *= drag;
    q.vy *= drag;
    q.wait = Math.max(0, q.wait - s.dt);
  }
  const hold = (p: Player) => kitPlayer<DriftPlayer>(s, def, p), living = livingPlayers(s);
  for (const q of st.salvage) {
    const p = q.wait > 0 ? undefined :
      living.find(o => hold(o).cargo < L.caps.cargo && distXY(o.x, o.y, q.x, q.y) < SALVAGE_GRAB);
    if (!p) continue;
    q.taken = true;
    hold(p).cargo++;
    sound(s, 'cash', p.pid);
  }
  keepWhere(st.salvage, q => !q.taken);
  const R = L.receiver;
  for (const {p, n} of deliverCargo(s, def, R.x, R.y, tune(s, DRIFT_KEYS.receiverReach))) {
    bump(st, 'delivered', n);
    addScore(s, n * tune(s, DRIFT_KEYS.salvageValue), p.pid);
    floatText(s, lineRef('room.drift.delivered', {n}), R.x, R.y - 30, DRIFT_COLORS.salvage, 1);
  }
}

// A shot, flame or ray reached a wreck (it is pushed along and cracks) or a shield.
export function driftHitProp(s: Sim, prop: Prop, dmg: number, owner: number, dx: number, dy: number): void {
  const st = driftState(s), thing = prop as Rock | Shield;
  if (!st || thing.dead) return;
  thing.hp -= dmg;
  if (thing.kind === 'shield') {
    if (thing.hp > 0) return;
    thing.dead = true;
    explodeFx(s, thing.x, thing.y, 27, DRIFT_COLORS.satellite, true);
    return;
  }
  thing.vx += dx * 28;
  thing.vy += dy * 28;
  if (owner >= 0) thing.owner = owner;
  spark(s, thing.x - dx * thing.r, thing.y - dy * thing.r, DRIFT_COLORS.rock, 3, 60);
  if (thing.hp <= 0) breakRock(s, st, thing);
}

// A player's blast hits every wreck and shield it reaches.
export function driftSplash(s: Sim, x: number, y: number, r: number, dmg: number, owner: number): void {
  for (const prop of driftProps(s)) {
    if (distXY(prop.x, prop.y, x, y) < r + prop.r) driftHitProp(s, prop, dmg, owner, 0, 0);
  }
}

// The Collector falls: loose salvage can no longer be delivered, so it drifts away with the field (the wrecks stay).
export function driftFinish(_s: Sim, st: DriftState): void { st.salvage.length = 0; }

// The Collector arrives with three shields.
export function driftAwaken(s: Sim, st: DriftState, boss: Enemy): void {
  const S = L.satellites;
  for (let i = 0; i < S.count; i++) {
    st.shields.push({kind: 'shield', id: kitId(st), x: boss.x, y: boss.y, r: S.r, hp: S.hp * healthScale(s),
      angle: i * TAU / S.count, dead: false});
  }
}

export function collectorArmor(s: Sim, e: Enemy): number {
  const st = driftState(s);
  return e.type === 'xCollector' && st && liveShields(st).length ? tune(s, DRIFT_KEYS.armor) : 1;
}

// In its last phase the Collector adds a slow ring of shots to every volley.
export function collectorAttack(s: Sim, e: Enemy): boolean {
  const k = kitEnemy(e);
  if (e.type !== 'xCollector' || k.phase < 3) return false;
  const v = RING.speed * tune(s, SHARED_KEYS.bulletSpeed) * tune(s, {key: `enemy.${e.type}.bulletSpeed`, def: 1});
  for (let i = 0; i < RING.count && s.w.shots.length <= RING.cap; i++) {
    const a = k.age * RING.turn + i * TAU / RING.count;
    emitShot(s, e.x, e.y, cos(a) * v, sin(a) * v, 'normal', e.type);
  }
  return false;
}

// The pull toward the Collector in its last phase, once it is active (not during its phase-change pause: legacy N17).
export function collectorPull(s: Sim): Enemy | null {
  const boss = bossOf(s);
  if (!boss || boss.spawn > 0) return null;
  const k = kitEnemy(boss);
  return k.phase >= 3 && k.pause <= 0 ? boss : null;
}

export function driftHint(s: Sim, e: Enemy): LineRef {
  const st = driftState(s);
  if (st && liveShields(st).length) return lineRef('room.drift.hint_shields');
  return lineRef(kitEnemy(e).phase >= 3 ? 'room.drift.hint_pull' : 'room.drift.hint_core');
}

// An enemy a wreck knocked out counts toward the secret.
export function driftOnDefeat(s: Sim, _e: Enemy, kind: string): void {
  const st = driftState(s);
  if (st && kind === 'wreckage') bump(st, 'rockKills');
}

// While carrying: where to take it (otherwise the room's standing prompt).
export function driftPrompt(p: Player): LineRef | null {
  const n = (p.room as DriftPlayer | null)?.cargo ?? 0;
  if (n >= L.caps.cargo) return lineRef('room.drift.prompt_full');
  return n > 0 ? lineRef('room.drift.prompt_carrying', {n, max: L.caps.cargo}) : null;
}

export function driftMarkers(s: Sim, st: DriftState): RoomMarker[] {
  const carrying = s.w.players.some(p => ((p.room as DriftPlayer | null)?.cargo ?? 0) > 0);
  const out: RoomMarker[] = carrying ? [{x: L.receiver.x, y: L.receiver.y, label: lineRef('room.drift.marker.receiver'),
    color: '#f3bf7e'}] : [];
  const salvage = lineRef('room.drift.marker.salvage');
  for (const q of st.salvage.slice(0, 8)) out.push({x: q.x, y: q.y, label: salvage, color: DRIFT_COLORS.salvage});
  return out;
}
