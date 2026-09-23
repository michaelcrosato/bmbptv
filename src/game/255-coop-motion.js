import { STEP } from '../core/constants.js';
import { tLocal } from '../rooms/tilt/render.js';
import { clamp, coop } from './010-core.js';
import { world } from './018-state.js';
import { startingPerksEnabled } from './040-weapons-perks.js';
import { arcadeInputBlocked } from './110-secrets-arcade-stage.js';
import { stepPlayerMovement } from './200-player-enemies.js';
import { coopBlankInput } from './240-coop-base.js';
import { coopAuthoritativePosition } from './260-coop-net-2.js';
import { coopPredict } from './265-coop-net-b.js';
/** @typedef {import('./010-core.js').CoopInput} CoopInput */
/** @typedef {import('./010-core.js').CoopPrediction} CoopPrediction */
/** @typedef {Record<string, any>} CoopMessage A parsed packet: a JSON object whose fields are checked where they are read. */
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
  tLocal.coreStep = -1;
  try {
    return fn();
  } finally {
    for (const [q, x, y] of saved) {
      q.x = x;
      q.y = y;
    }
  }
}
