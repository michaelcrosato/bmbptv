import { C } from '../core/constants.js';
import { dist, irnd } from '../core/math.js';
import { activeRoom } from '../rooms/registry.js';
import { doors } from '../content/doors.js';
import { dv } from '../game/415-dev-tools-b.js';
import { devProfile } from '../game/420-dev-tools-2.js';
import { chooseRoomEnemy, roomDef, roomScheduleStep, roomSpawnPlan } from './circuit.js';
import { floatText } from './effects.js';
import { clearWave, spawnEnemy } from './enemies.js';
import { supply } from './pickups.js';
import { world } from './state.js';
import { coopAnyAlive, coopLiving } from './team.js';
import { randomGun } from './weapons.js';
/**
 * A room's enemy arrivals (world.state.encounter, set by startEncounter). A scheduled room (room editor) also keeps
 * each wave row's next time (next) and the batches still to come through the doors (queue).
 * @typedef {object} Encounter
 * @property {string} id
 * @property {number} elapsed
 * @property {number} duration
 * @property {{ side: number }[]} pending
 * @property {number} warningT
 * @property {boolean} closed
 * @property {boolean} surge
 * @property {number} target
 * @property {(number | null)[]} [next]
 * @property {ScheduledBatch[]} [queue]
 * @property {number} [initialCount]
 */
/** One scheduled wave row's group, waiting for room under the enemy cap. @typedef {{ row: number, at: number, left: number, spawned: number }} ScheduledBatch */
/** @param {string} id */
export function startEncounter(id) {
  const profile = devProfile(id),
    plan = roomSpawnPlan(id);
  world.state.encounter = {
    id,
    elapsed: 0,
    duration: profile.seconds,
    pending: [],
    warningT: 0,
    closed: false,
    surge: false,
    target: profile.target[0],
  };
  if (plan?.mode === 'layout') {
    world.state.encounter.duration = 0;
    world.state.encounter.closed = true;
  }
  if (plan?.mode === 'schedule') {
    world.state.encounter.next = plan.waves.map((w) => w.at);
    world.state.encounter.queue = [];
  }
  world.state.spawnT = plan?.startDelay ?? 0.12;
}
export function incomingSeconds() {
  const wave = world.state.encounter;
  return wave ? Math.max(0, Math.ceil(wave.duration - wave.elapsed)) : 0;
}
export function hostileCount() {
  return world.enemies.reduce((n, e) => n + (!e.dead && !e.claimable ? 1 : 0), 0);
}
/** @param {number} index */
export function encounterDoor(index) {
  const pattern = roomDef().pattern || [0, 1, 2, 3],
    plan = roomSpawnPlan();
  let side =
    pattern[
      plan?.doorMode === 'random'
        ? irnd(0, pattern.length - 1)
        : Math.floor(index / (plan?.doorBatch || 1)) % pattern.length
    ];
  // Keep the room's door pattern. Use another allowed door when any living player camps this one.
  const players = coopLiving();
  if (plan?.avoidPlayer !== false && pattern.length > 1 && players.some((q) => dist(q, doors[side]) < 92)) {
    const other = pattern.filter((s) => players.every((q) => dist(q, doors[s]) >= 150));
    if (other.length) side = other[index % other.length];
  }
  return side;
}
/** @param {number} dt */
export function updateEncounter(dt) {
  const wave = world.state.encounter;
  if (!wave || wave.closed) return;
  if (dv('spawn.stop')) return;
  const profile = devProfile(wave.id),
    plan = roomSpawnPlan(wave.id);
  if (!dv('spawn.freezeClock')) wave.elapsed = Math.min(wave.duration, wave.elapsed + dt);
  if (plan?.mode === 'schedule') {
    roomScheduleStep(wave, plan);
    return;
  }
  // Do not carry a delayed spawn past the deadline. Surviving enemies still must be killed.
  if (wave.elapsed >= wave.duration - 1e-7) {
    wave.elapsed = wave.duration;
    wave.closed = true;
    wave.pending = [];
    world.state.caption = 'No more arrivals. Clear the remaining enemies, then use a door.';
    world.state.captionT = 4;
    floatText('LAST ENEMIES', 480, 210, C.gold, 1);
    return;
  }
  const progress = wave.elapsed / wave.duration;
  wave.surge = dv('spawn.surge', plan?.surge ?? true) && (wave.elapsed % 12 >= 8 || wave.duration - wave.elapsed <= 10);
  wave.target =
    Math.round(profile.target[0] + (profile.target[1] - profile.target[0]) * progress) + (wave.surge ? 6 : 0);
  let live = hostileCount();
  if (wave.pending.length) {
    wave.warningT -= dt;
    if (wave.warningT > 0) return;
    const batch = wave.pending;
    wave.pending = [];
    for (const item of batch) {
      if (live >= profile.cap) break;
      spawnEnemy(chooseRoomEnemy(wave.id, world.state.spawned - (wave.initialCount || 0)), item.side);
      world.state.spawned++;
      live++;
    }
    return;
  }
  world.state.spawnT -= dt;
  // Refill a depleted room promptly. Never exceed the room's active-enemy cap.
  if (plan?.adaptivePace !== false && live < wave.target * 0.55)
    world.state.spawnT = Math.min(world.state.spawnT, 0.14 / dv('spawn.rate'));
  if (world.state.spawnT > 0) return;
  if (live >= profile.cap) {
    world.state.spawnT = 0.2;
    return;
  }
  const amount = Math.min(
    profile.cap - live,
    profile.burst + (wave.surge ? 2 : 0) + (plan?.adaptivePace !== false && live < wave.target * 0.55 ? 2 : 0),
  );
  for (let i = 0; i < amount; i++) {
    const side = encounterDoor(world.state.spawned - (wave.initialCount || 0) + i);
    wave.pending.push({ side });
    // Door warning comes before every group, not after the enemies appear.
    doors[side].warn = Math.max(doors[side].warn, dv('spawn.warning', plan?.warning ?? 0.5) + 0.1);
    doors[side].timer = Math.max(doors[side].timer, dv('spawn.warning', plan?.warning ?? 0.5) + 0.4);
  }
  wave.warningT = dv('spawn.warning', plan?.warning ?? 0.5);
  const pace = plan?.adaptivePace === false ? 1 : live < wave.target ? 0.6 : live > wave.target * 1.3 ? 1.3 : 1;
  world.state.spawnT = profile.interval * pace;
}
// A normal room's fight: the encounter's spawns, supply drops, and the room clear.
/** @param {number} dt */
export function combatStep(dt) {
  if (activeRoom()?.ownCombat) return;
  const cfg = roomDef(),
    plan = roomSpawnPlan();
  updateEncounter(dt);
  if (dv('spawn.supplies', plan?.supplies ?? true)) world.state.supplyT -= dt;
  if (world.state.supplyT <= 0 && dv('spawn.supplies', plan?.supplies ?? true)) {
    const gun = world.state.waveDrop ? randomGun() : cfg.gun || 'rapid';
    supply(gun);
    world.state.waveDrop = true;
    world.state.supplyT = dv('room.' + world.circuit.current + '.supply', plan?.supplyInterval ?? 11.5);
  }
  if (world.state.encounter?.closed && hostileCount() === 0 && coopAnyAlive()) clearWave();
}
