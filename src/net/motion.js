import { STEP } from '../core/constants.js';
import { clamp } from '../core/math.js';
import { roomPlugins } from '../rooms/registry.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { WEAPONS } from '../content/weapons.js';
import { coop } from './state.js';
import { arcadeInputBlocked } from '../sim/arcade.js';
import { bonusValue, specializationScale, startingPerksEnabled } from '../sim/perks.js';
import { stepPlayerMovement } from '../sim/player.js';
import { FIRING_PHASES, world } from '../sim/state.js';
import { coopBlankInput } from '../sim/team.js';
/** @typedef {import('./state.js').CoopInput} CoopInput */
/** @typedef {import('./link.js').CoopMessage} CoopMessage */
/** @typedef {import('./session.js').CoopMotionEntity} CoopMotionEntity */
/** @typedef {import('./session.js').CoopMotionSource} CoopMotionSource */
/** @typedef {import('./session.js').CoopPose} CoopPose */
/** @typedef {import('./state.js').CoopPrediction} CoopPrediction */
/** @typedef {import('./session.js').CoopRemoteMotion} CoopRemoteMotion */
// Input commands describe one fixed simulation step, never a client-supplied position or duration.
// Resending the unacknowledged window repairs loss/reordering on the unreliable channel.
export const COOP_INPUT_WINDOW = 120;
/** @param {Player} q */
export function coopMotionKey(q) {
  return [
    coop.runEpoch,
    world.circuit.current,
    world.state.mode,
    world.state.phase === 'transition',
    (world.state.freeze || 0) > 0,
    !!world.state.entrance?.active,
    !!world.state.roomBriefing,
    (world.state.arcadeInputLock || 0) > 0,
    !!world.state.gClassChoice?.active,
    q.connected,
    q.lives > 0,
    q.deadT > 0,
    q.vehicle?.type || 'foot',
  ].join(':');
}
/**
 * @param {Player} q
 * @param {boolean} [force]
 */
export function coopPrepareMotion(q, force = false) {
  if (coop.role !== 'host' || q.pid === 0) return;
  const key = coopMotionKey(q);
  if (!force && q._motionKey === key) return;
  q._motionKey = key;
  q.motionEpoch = (q.motionEpoch || 0) + 1;
  q.motionAck = 0;
  q._motionQueue = new Map();
  q._motionCredit = 0;
  q._motionInput = null;
  q._motionSteps = [];
}
/**
 * @param {CoopInput | null | undefined} v
 * @returns {CoopInput | null}
 */
export function coopCleanInput(v) {
  if (!v || ![v.mx, v.my, v.angle].every(Number.isFinite) || typeof v.firing !== 'boolean') return null;
  const n = {
      mx: clamp(v.mx, -1, 1),
      my: clamp(v.my, -1, 1),
      angle: Math.atan2(Math.sin(v.angle), Math.cos(v.angle)),
      firing: v.firing,
    },
    d = Math.hypot(n.mx, n.my);
  if (d > 1) {
    n.mx /= d;
    n.my /= d;
  }
  return n;
}
/**
 * @param {Player} q
 * @param {CoopMessage} msg
 */
export function coopAcceptMotion(q, msg) {
  coopPrepareMotion(q);
  if (msg.motionEpoch !== q.motionEpoch || !Array.isArray(msg.commands) || msg.commands.length > COOP_INPUT_WINDOW)
    return false;
  const commands = [];
  let previous = 0;
  for (const row of msg.commands) {
    if (
      !Array.isArray(row) ||
      row.length !== 5 ||
      !Number.isInteger(row[0]) ||
      row[0] <= previous ||
      row[0] > q.motionAck + COOP_INPUT_WINDOW
    )
      return false;
    const input = coopCleanInput({ mx: row[1], my: row[2], angle: row[3], firing: row[4] });
    if (!input) return false;
    previous = row[0];
    commands.push({ seq: row[0], ...input });
  }
  for (const command of commands)
    if (command.seq > q.motionAck && !q._motionQueue.has(command.seq)) q._motionQueue.set(command.seq, command);
  if (commands.length) q.input = { ...commands[commands.length - 1] };
  q.inputAt = performance.now();
  return true;
}
/**
 * @param {Player} q
 * @param {number} dt
 */
export function coopTakeMotion(q, dt) {
  coopPrepareMotion(q);
  q._motionCredit = Math.min(0.1, (q._motionCredit || 0) + dt);
  q._motionSteps = [];
  // A small, bounded catch-up spends only time previously missed while waiting for packets.
  const count = q._motionQueue.size > 6 ? 3 : 1;
  for (let i = 0; i < count && q._motionCredit + 1e-8 >= STEP; i++) {
    const seq = q.motionAck + q._motionSteps.length + 1,
      command = q._motionQueue.get(seq);
    if (!command) break;
    q._motionQueue.delete(seq);
    q._motionSteps.push(command);
    q._motionCredit -= STEP;
  }
  q._motionInput = q._motionSteps.at(-1) || { ...coopBlankInput(), angle: q.aim };
}
/**
 * @param {number} dt
 * @param {CoopInput} v
 * @param {Player} [pl]
 */
export function coopMoveHost(dt, v, pl = world.p) {
  const steps = pl._motionSteps;
  if (!steps) return stepPlayerMovement(dt, v, undefined, pl);
  let distance = 0;
  for (let i = 0; i < steps.length; i++) {
    // updatePerkTimers already advanced the first step; catch-up advances the rest.
    if (i && startingPerksEnabled()) pl.rollT = Math.max(0, (pl.rollT || 0) - STEP);
    distance += stepPlayerMovement(STEP, steps[i], undefined, pl);
  }
  if (!steps.length) {
    // An accepted roll keeps moving even if a later input packet has not arrived.
    if (pl.rollT > 0) {
      pl._motionCredit = Math.max(0, pl._motionCredit - dt);
      return stepPlayerMovement(dt, v, undefined, pl);
    }
    pl.moving = false;
  }
  return distance;
}
/**
 * @param {number | null} [epoch]
 * @param {number} [ack]
 */
export function coopResetPrediction(epoch = null, ack = 0) {
  coop.prediction = { epoch, seq: ack, ack, pending: [], accumulator: 0, previous: null };
  coop.visualError = { x: 0, y: 0 };
}
/**
 * @param {Player} q
 * @returns {Point}
 */
export function coopRenderPosition(q) {
  if (coop.running && coop.role === 'client' && !coop.rendering && q?.pid === coop.myId) {
    const e = coop.visualError || { x: 0, y: 0 },
      prediction = coop.prediction,
      previous = prediction?.epoch === q.motionEpoch && /** @type {CoopPrediction} */ (prediction).previous;
    const blend = clamp((prediction?.accumulator || 0) / STEP, 0, 1);
    return {
      x: (previous ? previous.x + (q.x - previous.x) * blend : q.x) + e.x,
      y: (previous ? previous.y + (q.y - previous.y) * blend : q.y) + e.y,
    };
  }
  return { x: q.x, y: q.y };
}
/**
 * @param {number} dt
 * @param {CoopInput} [input]
 */
export function coopCaptureMotion(dt, input) {
  const prediction = coop.prediction;
  if (!prediction || prediction.epoch !== world.p.motionEpoch) return;
  prediction.accumulator = Math.min(0.2, prediction.accumulator + dt);
  const v = coopCleanInput(input) || coopBlankInput();
  while (prediction.accumulator + 1e-8 >= STEP) {
    prediction.accumulator -= STEP;
    if (prediction.pending.length >= COOP_INPUT_WINDOW) {
      prediction.accumulator = 0;
      break;
    }
    const command = { seq: ++prediction.seq, ...v };
    prediction.pending.push(command);
    prediction.previous = { x: world.p.x, y: world.p.y };
    coopPredict(STEP, command);
  }
}
/**
 * @param {Player} q
 * @param {Player | null | undefined} old
 * @param {boolean} reset
 */
export function coopReconcileMotion(q, old, reset) {
  const prediction = coop.prediction,
    ack = q.motionAck;
  if (
    reset ||
    !prediction ||
    prediction.epoch !== q.motionEpoch ||
    !Number.isInteger(ack) ||
    ack < prediction.ack ||
    ack > prediction.seq
  ) {
    coopResetPrediction(q.motionEpoch, Number.isInteger(ack) ? ack : 0);
    return;
  }
  const shown = old ? coopRenderPosition(old) : q,
    previous = prediction.previous;
  prediction.pending = prediction.pending.filter((command) => command.seq > ack);
  prediction.ack = ack;
  if (q.lives > 0 && q.deadT <= 0 && !arcadeInputBlocked())
    for (const command of prediction.pending) {
      prediction.previous = { x: q.x, y: q.y };
      coopPredict(STEP, command, true);
    }
  if (!prediction.pending.length)
    prediction.previous = previous && old ? { x: previous.x + q.x - old.x, y: previous.y + q.y - old.y } : null;
  coop.visualError = { x: 0, y: 0 };
  const corrected = coopRenderPosition(q),
    dx = shown.x - corrected.x,
    dy = shown.y - corrected.y;
  coop.visualError = Math.hypot(dx, dy) < 160 ? { x: dx, y: dy } : { x: 0, y: 0 };
}
/**
 * @template T
 * @param {() => T} fn
 * @returns {T}
 */
export function coopPredictionWorld(fn) {
  /** @type {[Enemy | Boss, number, number][]} */
  const saved = [];
  for (const q of world.boss ? [...world.enemies, world.boss] : world.enemies) {
    const pose = coopAuthoritativePosition(q);
    if (pose !== q) {
      saved.push([q, q.x, q.y]);
      q.x = pose.x;
      q.y = pose.y;
    }
  }
  for (const r of roomPlugins()) r.beginPrediction?.();
  try {
    return fn();
  } finally {
    for (const [q, x, y] of saved) {
      q.x = x;
      q.y = y;
    }
  }
}
// Remote presentation follows a short host-time buffer. Gameplay queries can
// still read the latest authoritative pose while x/y are used for drawing.
/**
 * @param {Thing} q a player, enemy, pickup or boss
 * @returns {Point}
 */
export function coopAuthoritativePosition(q) {
  return q?.pid === coop.myId ? q : q?._coopMotionPose || q;
}
export function coopResetRemoteMotion() {
  for (const list of [coop.players, world.enemies, world.pickups, world.boss ? [world.boss] : []])
    for (const q of list) {
      const pose = q._coopMotionPose;
      if (pose) {
        q.x = pose.x;
        q.y = pose.y;
        delete q._coopMotionPose;
      }
    }
  coop._remoteMotion = null;
}
/**
 * @param {CoopMotionSource} world a host snapshot, or the guest's own lists
 * @returns {CoopMotionEntity[]}
 */
export function coopMotionEntities(world) {
  /** @type {CoopMotionEntity[]} */
  const result = [];
  /**
   * @param {Thing} q
   * @param {string} kind
   * @param {number | string | undefined} id
   * @param {string} phase
   */
  const add = (q, kind, id, phase) => {
    if (
      !q ||
      !Number.isFinite(q.x) ||
      !Number.isFinite(q.y) ||
      !(Number.isFinite(id) || (typeof id === 'string' && id.length < 100))
    )
      return;
    result.push({ q, key: kind + ':' + id, phase });
  };
  for (const q of world.players || [])
    if (q.pid !== coop.myId)
      add(
        q,
        'player',
        q.pid,
        [q.connected !== false, q.lives > 0, q.deadT > 0, q.vehicle?.type || '', q.rollT > 0].join('/'),
      );
  for (const q of world.enemies || []) add(q, 'enemy', q.id, q.type + '/' + !!q.dead + '/' + !!q.claimable);
  for (const q of world.pickups || []) add(q, 'pickup', q.id, q.type);
  if (world.boss)
    add(
      world.boss,
      'boss',
      world.boss.id ?? 'house',
      (world.boss.type || 'house') + '/' + !!world.boss.dead + '/' + world.boss.phase,
    );
  return result;
}
/**
 * @param {Record<string, any>} msg a host snapshot
 * @param {boolean} [reset]
 * @returns {boolean}
 */
export function coopRememberMotion(msg, reset = false) {
  if (!Number.isFinite(msg?.sentAt)) return false;
  const now = performance.now(),
    at = msg.sentAt;
  if (reset) coopResetRemoteMotion();
  /** @type {CoopRemoteMotion | null | undefined} */
  let motion = coop._remoteMotion;
  // Reordered packets cannot pull the display clock backwards. A long outage
  // discards old interpolation segments instead of showing a delayed catch-up.
  if (motion && at < motion.latest) return false;
  // Pose-clock gaps and render backlog can grow while usable snapshots keep arriving.
  // Discard history only after actual arrival silence; live bursts retain the active segment.
  if (!motion || now - motion.arrived > 750) {
    const time = motion ? Math.max(motion.time, at - 100) : at - 100;
    motion = coop._remoteMotion = { time, latest: at, arrived: now, elapsed: 0, tracks: new Map() };
  }
  motion.latest = at;
  motion.arrived = now;
  motion.elapsed = 0;
  const present = new Set();
  for (const { q, key, phase } of coopMotionEntities(msg)) {
    present.add(key);
    let track = motion.tracks.get(key);
    const previous = track?.samples.at(-1);
    const jump = previous && Math.hypot(q.x - previous.x, q.y - previous.y) > Math.max(90, (at - previous.at) * 0.8);
    if (!track || track.phase !== phase || jump) track = { phase, samples: [] };
    const pose = { x: q.x, y: q.y, at, key };
    q._coopMotionPose = pose;
    if (track.samples.at(-1)?.at === at) track.samples.pop();
    track.samples.push(pose);
    // Preserve both endpoints of the visible segment while bounding future samples.
    while (track.samples.length > 2 && track.samples[1].at <= motion.time) track.samples.shift();
    while (track.samples.length > 8) track.samples.splice(2, 1);
    motion.tracks.set(key, track);
  }
  for (const key of motion.tracks.keys()) if (!present.has(key)) motion.tracks.delete(key);
  return true;
}
/** @param {number} dt */
export function coopInterpolateMotion(dt) {
  /** @type {CoopRemoteMotion | null | undefined} */
  const motion = coop._remoteMotion;
  if (!motion || coop.role !== 'client' || !coop.running) return;
  const elapsed = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25) * 1000;
  motion.elapsed += elapsed;
  const target = motion.latest + Math.min(100, motion.elapsed) - 100;
  const rate = clamp(1 + (target - motion.time - elapsed) / 500, 0.9, 1.15);
  motion.time = Math.min(motion.latest, motion.time + elapsed * rate);
  for (const { q, key } of coopMotionEntities({
    players: coop.players,
    enemies: world.enemies,
    pickups: world.pickups,
    boss: world.boss,
  })) {
    const samples = motion.tracks.get(key)?.samples,
      raw = q._coopMotionPose;
    if (!samples?.length || !raw || raw.at !== /** @type {CoopPose} */ (samples.at(-1)).at) continue;
    let before = samples[0],
      after = before;
    for (let i = 1; i < samples.length; i++) {
      after = samples[i];
      if (after.at >= motion.time) break;
      before = after;
    }
    const blend = after.at > before.at ? clamp((motion.time - before.at) / (after.at - before.at), 0, 1) : 0;
    q.x = before.x + (after.x - before.x) * blend;
    q.y = before.y + (after.y - before.y) * blend;
  }
}
/**
 * @param {number} dt
 * @param {CoopInput} v
 * @param {boolean} [replay]
 * @returns {number} the distance moved
 */
export function coopPredict(dt, v, replay = false) {
  if (arcadeInputBlocked()) return 0;
  // The host advances roll time in updatePerkTimers before moving the player.
  if (startingPerksEnabled()) world.p.rollT = Math.max(0, (world.p.rollT || 0) - dt);
  const distance = coopPredictionWorld(() => stepPlayerMovement(dt, v, { worldEffects: false }));
  if (replay) return distance;
  world.p.fireT = Math.max(0, world.p.fireT - dt);
  if (v.firing && !(world.p.rollT > 0) && world.p.fireT <= 0 && FIRING_PHASES.includes(world.state.phase)) {
    const gun = world.p.vehicle ? VEHICLE_STATS[world.p.vehicle.type].gun : world.p.weapon;
    world.p.fireT = WEAPONS[gun].rate / (1 + bonusValue('rate')) / specializationScale(gun);
    if (world.p.vehicle) world.p.vehicle.flash = 0.05;
  }
  return distance;
}
