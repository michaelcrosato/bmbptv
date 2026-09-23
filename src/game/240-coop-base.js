import { $ } from '../core/dom.js';
import { coop, dist, money } from './010-core.js';
import { world } from './018-state.js';
import { audio } from './020-audio.js';
import { hudHidden, hudText, updateHUD } from './230-render-hud.js';
import { coopEvent, coopNotice, coopSend } from './250-coop-net-1.js';
import { hitPlayer } from './290-coop-sim.js';
import { dv } from './415-dev-tools-b.js';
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
export function coopReviveHUD() {
  const q = coopLocal(),
    visible = coop.running && world.state.mode === 'play' && q.connected && (coopLife(q) <= 0 || q.deadT > 0);
  hudHidden('coopRevive', !visible);
  if (!visible) return;
  const returning = coopLife(q) > 0,
    wait = coopLifeWait(q),
    donor = coopLifeDonor(q),
    button = $('coopClaimLife');
  hudText(
    'coopReviveTitle',
    returning ? 'RETURNING IN ' + Math.max(0.1, Math.ceil(q.deadT * 10) / 10).toFixed(1) + 's' : 'OUT OF LIVES',
  );
  hudText(
    'coopReviveInfo',
    returning
      ? 'You get 6 seconds of protection when you return.'
      : 'You revive when the team enters the next room or reaches ' +
          money(world.state.extraAt) +
          ' for an extra life.',
  );
  hudText(
    'coopReviveTimer',
    returning
      ? ''
      : wait > 1e-7
        ? 'Spare-life claim unlocks in ' + Math.ceil(wait) + 's of play. A teammate must have 2 or more lives.'
        : donor
          ? 'P' + (donor.pid + 1) + ' has ' + coopLife(donor) + ' lives. Claim one; they always keep at least one.'
          : 'Waiting for a living teammate with 2 or more lives.',
  );
  button.hidden = returning;
  button.disabled = !canClaimLife(q);
  hudText(
    'coopClaimLife',
    donor && wait <= 1e-7 ? 'CLAIM P' + (donor.pid + 1) + "'S SPARE LIFE · SPACE" : 'CLAIM A SPARE LIFE · SPACE',
  );
}
// Per-player run resources (on each player object). The snapshot still carries the host's copy inside the run state
// (coopWireState), where they lived before each player owned them, so the co-op protocol is unchanged.
export const coopPersonal = ['lives', 'nukes', 'nukeCD', 'perk', 'pullCD', 'pullT', 'pullReadyT'];
/** @returns {import('./010-core.js').CoopInput} */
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
 * @returns {import('./010-core.js').CoopInput}
 */
export function coopInputFor(q) {
  if (q._motionInput) return { ...q._motionInput };
  if (q.lives <= 0 || !q.connected || performance.now() - (q.inputAt || 0) > 350)
    return { ...coopBlankInput(), angle: q.aim };
  return { ...(q.input || coopBlankInput()) };
}
