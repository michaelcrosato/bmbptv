// Wave pacing for rooms that use the shared waves: the arrivals clock, adaptive pressure (a live-enemy target that
// rises over the room's time, with surges), warned groups at doors, which door each arrival uses, and which enemy
// comes next (the room's mix, a plug-in room's chooser, or Dev Mode's override). Schedule and layout plans come from
// the room editor.
import {DOOR_SPOTS} from '../world/world-new.ts';
import {lineRef, pushCapped, sum, type Vec} from '../../core/core-api.ts';
import type {DoorSide, SpawnPlan} from '../../content/content-api.ts';
import {showCaption} from '../broadcast/broadcast.ts';
import {roomTune, tunedOr} from '../circuit/room-tuning.ts';
import {hostileCount, spawnEnemy} from '../enemies/enemies.ts';
import {livingPlayers} from '../players/players.ts';
import type {Sim} from '../sim-types.ts';
import {floatText} from '../world/fx.ts';
import {LIMITS} from '../world/limits.ts';
import {rand, randInt, tune} from '../world/sim-context.ts';
import type {Encounter, World} from '../world/world-types.ts';
import {WAVE_TIMES} from '../phases/phases.data.ts';
import {SPAWN_TUNING} from './encounter-tuning.ts';
import {arrivalDoors, liveProfile, spawnPlanFor} from './plan-builder.ts';
import {stepSchedule} from './schedule.ts';

const K = SPAWN_TUNING.keys;
const RETRY = 0.2;           // seconds before trying again when the room is at its cap
const REFILL = 0.14;         // a thin room's next group comes this soon (before the frequency multiplier)

export function startEncounter(s: Sim): void {
  const w = s.w, id = w.circuit.current, plan = spawnPlanFor(s, id), layout = plan.mode === 'layout';
  w.encounter = {room: id, t: 0, spawned: 0, released: 0, closed: layout, spawnT: plan.startDelay, cycle: plan.cycle,
    initialCount: 0, door: 0, burst: plan.burst, duration: layout ? 0 : roomTune(s, id, 'seconds', plan.duration),
    warningT: 0, surge: false, target: plan.target[0], pending: [],
    next: plan.mode === 'schedule' ? plan.waves.map(r => r.at) : [], queue: []};
}

// Seconds of arrivals left (the HUD's "INCOMING").
export function incomingSeconds(w: World): number {
  const enc = w.encounter;
  return enc && !enc.closed ? Math.max(0, Math.ceil(enc.duration - enc.t)) : 0;
}

export function stepEncounter(s: Sim): void {
  const enc = s.w.encounter;
  if (!enc || enc.closed || tune(s, K.stop)) return;
  const plan = spawnPlanFor(s, enc.room);
  if (!tune(s, K.freezeClock)) enc.t = Math.min(enc.duration, enc.t + s.dt);
  if (plan.mode === 'schedule') { stepSchedule(s, enc, plan); return; }
  if (enc.t >= enc.duration - 1e-7) { closeArrivals(s, enc); return; }
  const prof = liveProfile(s, enc.room, plan);
  enc.surge = tunedOr(s, K.surge, plan.surge) && (enc.t % 12 >= 8 || enc.duration - enc.t <= 10);
  enc.target = Math.round(prof.low + (prof.high - prof.low) * enc.t / enc.duration) + (enc.surge ? 6 : 0);
  if (enc.pending.length) { releaseGroup(s, enc, plan, prof.cap); return; }
  const live = hostileCount(s), thin = plan.adaptivePace && live < enc.target * 0.55;
  enc.spawnT -= s.dt;
  if (thin) enc.spawnT = Math.min(enc.spawnT, REFILL / Math.max(0.1, tune(s, K.rate)));
  if (enc.spawnT > 0) return;
  if (live >= prof.cap) { enc.spawnT = RETRY; return; }
  warnGroup(s, enc, plan, Math.min(prof.cap - live, prof.burst + (enc.surge ? 2 : 0) + (thin ? 2 : 0)));
  const pace = !plan.adaptivePace ? 1 : live < enc.target ? 0.6 : live > enc.target * 1.3 ? 1.3 : 1;
  enc.spawnT = prof.interval * pace;
}

// Time is up: no more arrivals (a warned group that has not appeared is called off). The team still clears the rest.
function closeArrivals(s: Sim, enc: Encounter): void {
  enc.t = enc.duration;
  enc.closed = true;
  enc.pending.length = 0;
  showCaption(s, lineRef('wave.no_more'), 4);
  floatText(s, lineRef('wave.last_enemies'), WAVE_TIMES.lastEnemiesAt.x, WAVE_TIMES.lastEnemiesAt.y);
}

// Light the doors of the next group; it appears when the warning runs out.
function warnGroup(s: Sim, enc: Encounter, plan: SpawnPlan, amount: number): void {
  const warning = tunedOr(s, K.warning, plan.warning);
  for (let i = 0; i < amount; i++) {
    const side = encounterDoor(s, plan, enc.spawned - enc.initialCount + i);
    if (!pushCapped(enc.pending, side, LIMITS.pending)) break;
    const d = s.w.doors[side];
    d.warn = Math.max(d.warn, warning + 0.1);
    d.timer = Math.max(d.timer, warning + 0.4);
  }
  enc.warningT = warning;
}

// The warned group arrives. Arrivals that would pass the cap wait for room instead of vanishing.
function releaseGroup(s: Sim, enc: Encounter, plan: SpawnPlan, cap: number): void {
  enc.warningT -= s.dt;
  if (enc.warningT > 0) return;
  let live = hostileCount(s), n = 0;
  while (n < enc.pending.length && live < cap) {
    spawnEnemy(s, chooseRoomEnemy(s, plan, enc.spawned - enc.initialCount), enc.pending[n]);
    enc.spawned++; enc.released++; live++; n++;
  }
  enc.pending.splice(0, n);
  if (enc.pending.length) enc.warningT = RETRY;
}

// Which door arrival `index` uses: the pattern in turn (`doorBatch` arrivals per door), or a random pattern door.
// A door with a player right beside it hands the arrival to a pattern door well away from every player.
export function encounterDoor(s: Sim, plan: SpawnPlan, index: number): DoorSide {
  const pattern = arrivalDoors(s, s.w.circuit.current, plan);
  const n = pattern.length;
  if (!n) return 0;
  let side = pattern[plan.doorMode === 'random' ? randInt(s, 'encounter', 0, n - 1) :
    Math.floor(index / Math.max(1, plan.doorBatch)) % n] as DoorSide;
  const living = livingPlayers(s);
  if (plan.avoidPlayer && n > 1 && nearAny(living, DOOR_SPOTS[side], 92)) {
    const other = pattern.filter(d => !nearAny(living, DOOR_SPOTS[d], 150));
    if (other.length) side = other[index % other.length] as DoorSide;
  }
  return side;
}

function nearAny(players: readonly Vec[], at: Vec, r: number): boolean {
  return players.some(p => (p.x - at.x) * (p.x - at.x) + (p.y - at.y) * (p.y - at.y) < r * r);
}

// The next arrival's type: Dev Mode's override, else a plug-in room's own chooser, else the room's mix.
export function chooseRoomEnemy(s: Sim, plan: SpawnPlan, index: number): string {
  let forced = tune(s, K.override);
  if (forced === 'room') forced = roomTune(s, s.w.circuit.current, 'mix', 'room');
  if (forced !== 'room') return forced;
  if (s.room?.chooseEnemy) return s.room.chooseEnemy(s, index);
  return mixEnemy(plan, index, () => rand(s, 'encounter'));
}

// Slot `index % cycle`: a fixed override (vehicles, brutes, mines) wins; otherwise a weighted pick among the mix rows
// that have started by this slot. A random number is drawn only when there is a real choice.
export function mixEnemy(plan: SpawnPlan, index: number, draw: () => number): string {
  const slot = index % Math.max(1, plan.cycle);
  const fixed = plan.overrides.find(r => slot >= r.at && (r.every ? (slot - r.at) % r.every === 0 : slot === r.at));
  if (fixed) return fixed.type;
  const pool = plan.mix.filter(r => r.weight > 0 && slot >= r.from);
  if (pool.length <= 1) return pool[0]?.type ?? 'grunt';
  const total = sum(pool, r => r.weight), n = draw();
  let threshold = 0;
  for (const r of pool) {
    threshold += r.weight;
    if (n * total < threshold) return r.type;
  }
  return pool[pool.length - 1]?.type ?? 'grunt';
}
