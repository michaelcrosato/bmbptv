import { dist } from '../core/math.js';
import { audio } from '../audio/audio.js';
import { dv } from '../game/415-dev-tools-b.js';
import { hitPlayer } from '../net/dispatch.js';
import { coopEvent, coopNotice, coopSend } from '../net/link.js';
import { coop } from '../net/state.js';
import { updateHUD } from '../render/hud.js';
import { world } from './state.js';
/** @typedef {import('../net/state.js').CoopInput} CoopInput */
/* ONLINE CO-OP / VERSION 5
   The host owns physics, damage, pickups, room state, and score.
   Guests send bounded input only. No position or damage command is accepted.
   Control messages are reliable. Frequent state and input updates use a separate
   unordered data channel, so a lost update does not hold up later updates. */
/** @typedef {Player & { pid: number }} CoopPlayer A player in a co-op session (coop.players): always has a seat number. */
export const COOP_LIFE_CLAIM_SECONDS = 30;
export function coopLifeWait(q = world.p) {
  return Math.max(0, COOP_LIFE_CLAIM_SECONDS - (Number.isFinite(q.outSince) ? world.state.t - q.outSince : 0));
}
/**
 * The teammate a spare life would come from: the one with the most lives (lowest seat on a tie), if anyone has 2+.
 * @param {Player} [q]
 * @returns {CoopPlayer | null}
 */
export function coopLifeDonor(q = world.p) {
  let donor = null;
  for (const other of /** @type {CoopPlayer[]} */ (coop.players))
    if (
      other !== q &&
      other.connected &&
      other.deadT <= 0 &&
      coopLife(other) > 1 &&
      (!donor || coopLife(other) > coopLife(donor) || (coopLife(other) === coopLife(donor) && other.pid < donor.pid))
    )
      donor = other;
  return donor;
}
export function canClaimLife(q = world.p) {
  return (
    coop.running &&
    world.state.mode === 'play' &&
    world.state.phase !== 'transition' &&
    q.connected &&
    coopLife(q) <= 0 &&
    Number.isFinite(q.outSince) &&
    coopLifeWait(q) <= 1e-7 &&
    !!coopLifeDonor(q)
  );
}
/**
 * @param {number} [serial] the out-of-lives count the claim is for (default: the player's current one)
 * @param {Player} [pl]
 */
export function coopClaimLife(serial, pl = world.p) {
  if (serial === undefined) serial = pl.outSerial;
  if (!canClaimLife(pl) || !Number.isInteger(serial) || serial !== pl.outSerial) return false;
  if (coop.role === 'client')
    return coopSend(coop.hostLink, { t: 'action', seq: ++coop.actionSeq, action: 'claimLife', outSerial: serial });
  if (coop.role !== 'host') return false;
  // WHY: canClaimLife above has just found a donor.
  const donor = /** @type {CoopPlayer} */ (coopLifeDonor(pl));
  donor.lives--;
  pl.lives = 1;
  pl.outSince = null;
  pl.deadT = 0.85;
  pl.invuln = 4;
  pl.vehicle = null;
  pl.r = 10;
  // prettier-ignore
  const text =
    'P' + (/** @type {number} */ (pl.pid) + 1) + ' CLAIMED A SPARE LIFE FROM P' + (donor.pid + 1) + ' / ' + coopLife(donor) + ' LEFT';
  coopNotice(text, 5);
  coopEvent('notice', { text });
  audio.play('power');
  updateHUD(true);
  return true;
}
// Per-player run resources (on each player object). The snapshot still carries the host's copy inside the run state
// (coopWireState), where they lived before each player owned them, so the co-op protocol is unchanged.
export const coopPersonal = ['lives', 'nukes', 'nukeCD', 'perk', 'pullCD', 'pullT', 'pullReadyT'];
/** @returns {CoopInput} */
export const coopBlankInput = () => ({ mx: 0, my: 0, angle: 0, firing: false });
export function coopHealthScale() {
  return coop.running ? Math.max(1, coop.players.filter((q) => q.connected).length) : dv('test.healthScale');
}
/** @param {Player} q */
export function coopLife(q) {
  return q.lives;
}
export function coopAnyAlive() {
  return coop.running ? coop.players.some((q) => q.connected && coopLife(q) > 0) : world.p.lives > 0;
}
export function coopLiving(pl = world.p) {
  return coop.running ? coop.players.filter((q) => q.connected && coopLife(q) > 0 && q.deadT <= 0) : [pl];
}
export function coopLocal() {
  return coop.players.find((q) => q.pid === coop.myId) || world.p;
}
/**
 * The nearest living player to a point (the local player when nobody qualifies).
 * @param {Point} from
 * @param {boolean} [boarding] only players on foot
 * @returns {Player}
 */
export function coopNearest(from, boarding = false) {
  const candidates = coopLiving().filter((q) => !boarding || !q.vehicle);
  let result = null,
    d = Infinity;
  for (const q of candidates) {
    const v = dist(q, from);
    if (v < d) {
      d = v;
      result = q;
    }
  }
  return result || coopLocal();
}
/**
 * @param {Point} from
 * @param {number} r
 * @param {boolean} [groundOnly]
 * @param {boolean} [addRadius]
 * @param {Player} [pl]
 */
export function coopAreaHit(from, r, groundOnly = false, addRadius = false, pl = world.p) {
  for (const q of coopLiving(pl))
    if ((!groundOnly || q.vehicle?.type !== 'helicopter') && dist(q, from) < r + (addRadius ? q.r : 0))
      hitPlayer(undefined, q);
}
/**
 * @param {Player} q
 * @returns {CoopInput}
 */
export function coopInputFor(q) {
  if (q._motionInput) return { ...q._motionInput };
  if (q.lives <= 0 || !q.connected || performance.now() - (q.inputAt || 0) > 350)
    return { ...coopBlankInput(), angle: q.aim };
  return { ...(q.input || coopBlankInput()) };
}
