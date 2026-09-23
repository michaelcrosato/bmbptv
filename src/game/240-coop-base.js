/* ONLINE CO-OP / VERSION 5
   The host owns physics, damage, pickups, room state, and score.
   Guests send bounded input only. No position or damage command is accepted.
   Control messages are reliable. Frequent state and input updates use a separate
   unordered data channel, so a lost update does not hold up later updates. */
const COOP_LIFE_CLAIM_SECONDS = 30;
function coopLifeWait(q = world.p) {
  return Math.max(0, COOP_LIFE_CLAIM_SECONDS - (Number.isFinite(q.outSince) ? world.state.t - q.outSince : 0));
}
function coopLifeDonor(q = world.p) {
  let donor = null;
  for (const other of coop.players)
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
function canClaimLife(q = world.p) {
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
function coopClaimLife(serial, pl = world.p) {
  if (serial === undefined) serial = pl.outSerial;
  if (!canClaimLife(pl) || !Number.isInteger(serial) || serial !== pl.outSerial) return false;
  if (coop.role === 'client')
    return coopSend(coop.hostLink, { t: 'action', seq: ++coop.actionSeq, action: 'claimLife', outSerial: serial });
  if (coop.role !== 'host') return false;
  const donor = coopLifeDonor(pl);
  coopWith(donor, () => {
    donor.lives--;
  });
  pl.lives = 1;
  pl.outSince = null;
  pl.deadT = 0.85;
  pl.invuln = 4;
  pl.vehicle = null;
  pl.r = 10;
  const text =
    'P' + (pl.pid + 1) + ' CLAIMED A SPARE LIFE FROM P' + (donor.pid + 1) + ' / ' + coopLife(donor) + ' LEFT';
  coopNotice(text, 5);
  coopEvent('notice', { text });
  audio.play('power');
  updateHUD(true, pl);
  return true;
}
function coopReviveHUD(pl = world.p) {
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
const coopPersonal = ['lives', 'nukes', 'nukeCD', 'perk', 'pullCD', 'pullT', 'pullReadyT'];
const coopBlankInput = () => ({ mx: 0, my: 0, angle: 0, firing: false });
function coopHealthScale() {
  return coop.running ? Math.max(1, coop.players.filter((q) => q.connected).length) : dv('test.healthScale');
}
function coopLife(q) {
  return q.lives;
}
function coopAnyAlive() {
  return coop.running ? coop.players.some((q) => q.connected && coopLife(q) > 0) : world.p.lives > 0;
}
function coopLiving(pl = world.p) {
  return coop.running ? coop.players.filter((q) => q.connected && coopLife(q) > 0 && q.deadT <= 0) : [pl];
}
function coopSwitch(q) {
  if (!q || q === world.p) return;
  world.p = q;
}
function coopWith(q, fn) {
  const previous = world.p;
  coopSwitch(q);
  try {
    return fn();
  } finally {
    coopSwitch(previous);
  }
}
function coopLocal() {
  return coop.players.find((q) => q.pid === coop.myId) || world.p;
}
function coopNearest(from, boarding = false) {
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
function coopAreaHit(from, r, groundOnly = false, addRadius = false, pl = world.p) {
  for (const q of coopLiving(pl))
    if ((!groundOnly || q.vehicle?.type !== 'helicopter') && dist(q, from) < r + (addRadius ? q.r : 0))
      coopWith(q, () => hitPlayer(undefined, q));
}
function coopInputFor(q) {
  if (q._motionInput) return { ...q._motionInput };
  if (q.lives <= 0 || !q.connected || performance.now() - (q.inputAt || 0) > 350)
    return { ...coopBlankInput(), angle: q.aim };
  return { ...(q.input || coopBlankInput()) };
}
