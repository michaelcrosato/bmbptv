import { $, canvas } from '../core/dom.js';
import { X_SPECS } from '../rooms/experiment/data.js';
import { G_SPECS } from '../rooms/gauntlet/data.js';
import { GEO_SPECS } from '../rooms/geometry/data.js';
import { H_SPECS } from '../rooms/halo/data.js';
import { R_SPECS } from '../rooms/robotron/data.js';
import { T_SPECS } from '../rooms/tilt/data.js';
import { doors } from '../content/doors.js';
import { STORAGE, clamp, coop } from './010-core.js';
import { setMode, world } from './018-state.js';
import { audio } from './020-audio.js';
import { cleanStartingPerk } from './040-weapons-perks.js';
import { enterImmersive, finishPerkSelection, resetRun, setOverlay, startGameLocal } from './080-camera-combat-a.js';
import { arcadePositionContestants } from './110-secrets-arcade-stage.js';
import { updateHUD } from './230-render-hud.js';
import { coopBlankInput, coopHealthScale, coopPersonal } from './240-coop-base.js';
import {
  coopBroadcast,
  coopByteLength,
  coopCode,
  coopConnectHost,
  coopEvent,
  coopLinkClose,
  coopLobbyUI,
  coopRandom,
  coopReadOptions,
  coopSafeName,
  coopSend,
  coopSocket,
  coopStatus,
} from './250-coop-net-1.js';
import { coopPrepareMotion, coopResetPrediction } from './255-coop-motion.js';
import { recordCheckpoint, recordRunProgress, records } from './280-records.js';
import { dv } from './415-dev-tools-b.js';
/** @typedef {{ x: number, y: number, at: number, key: string }} CoopPose A remote entity's position in one host snapshot. */
/** @typedef {{ phase: string, samples: CoopPose[] }} CoopTrack One entity's recent poses (interpolated between). */
/**
 * The guest's buffer of remote motion (coop._remoteMotion): the display clock and one track per entity.
 * @typedef {{ time: number, latest: number, arrived: number, elapsed: number, tracks: Map<string, CoopTrack> }} CoopRemoteMotion
 */
/** @typedef {{ q: Thing, key: string, phase: string }} CoopMotionEntity */
/** @typedef {{ players?: Player[], enemies?: Enemy[], pickups?: Thing[], boss?: Boss | null }} CoopMotionSource */
/** @param {string} role 'host' or 'client' */
export async function coopStartConnection(role) {
  coopDisconnect(false);
  const session = coop.session;
  try {
    const options = coopReadOptions();
    if (!window.RTCPeerConnection && !options.relay)
      throw Error('This browser needs private relay mode for online play. Solo play is still available.');
    const code = role === 'host' ? coopRandom(8) : coopCode($('coopCode').value);
    if (code.length !== 8) throw Error('Enter the eight-character room code from the host.');
    coop.options = options;
    coop.role = role;
    coop.code = code;
    coop.myId = role === 'host' ? 0 : -1;
    coop.closing = false;
    coop.signalToken = coopRandom(24);
    coop.peerId = role === 'host' ? 'bmbp5-' + code : 'bmbp5-guest-' + coopRandom(16);
    try {
      const key = STORAGE.coopSession + code;
      coop.token = sessionStorage.getItem(key) || coopRandom(24);
      sessionStorage.setItem(key, coop.token);
      localStorage.setItem(STORAGE.coopName, coopSafeName($('coopName').value));
    } catch {
      coop.token = coopRandom(24);
    }
    coopStatus('Connecting to the room service…');
    $('coopHost').disabled = true;
    $('coopJoin').disabled = true;
    await coopSocket(coop.peerId);
    if (coop.session !== session || coop.role !== role) return;
    if (role === 'host') {
      coop.players = [
        // WHY: a lobby entry stands in for a player (no position yet) until coopMakePlayers() builds the players.
        /** @type {Player} */ (
          /** @type {unknown} */ ({
            pid: 0,
            name: coopSafeName($('coopName').value),
            token: coop.token,
            connected: true,
            ready: true,
            perk: 'A',
            lives: 3,
            nukes: 0,
            nukeCD: 0,
          })
        ),
      ];
      coopLobbyUI();
      coopStatus('Share this code with up to three friends.');
    } else {
      coopStatus('Finding the host…');
      await coopConnectHost();
    }
  } catch (err) {
    if (coop.session !== session) return;
    coopDisconnect(false);
    coopStatus(/** @type {Error} */ (err).message, true);
    coopLobbyUI();
  } finally {
    if (coop.session === session) {
      $('coopHost').disabled = false;
      $('coopJoin').disabled = false;
    }
  }
}
export function coopFarewell() {
  if (coop.role === 'host') coopBroadcast({ t: 'shutdown' });
  else if (coop.hostLink) coopSend(coop.hostLink, { t: 'bye' });
}
export function coopDisconnect(toTitle = true) {
  recordCheckpoint();
  records.run = null;
  coopResetPrediction();
  coopResetRemoteMotion();
  coop.closing = true;
  coop.session++;
  // WHY: the casts only because the DOM typings reject null, which clearTimeout accepts.
  clearTimeout(/** @type {number | undefined} */ (coop.reconnectTimer));
  clearTimeout(/** @type {number | undefined} */ (coop.signalReconnectTimer));
  coop.reconnectTimer = coop.signalReconnectTimer = null;
  coop.hostRetry = coop.signalRetry = 0;
  coopFarewell();
  for (const link of [...coop.links.values()]) coopLinkClose(link, true);
  coop.cancelSocket?.();
  if (coop.ws) {
    coop.ws.onclose = null;
    try {
      coop.ws.close();
    } catch {}
    coop.ws = null;
  }
  coop.role = 'solo';
  coop.running = false;
  coop.myId = 0;
  coop.signalReady = false;
  coop.players = [];
  coop.pendingICE.clear();
  coop.events = [];
  coop.hostLink = null;
  coop.localMenu = null;
  coop.seenEpoch = -1;
  coop.notice = '';
  coop.testInput = null;
  $('coopHost').disabled = false;
  $('coopJoin').disabled = false;
  $('coopWait').hidden = true;
  $('coopTeam').hidden = true;
  $('coopNotice').hidden = true;
  $('coopLeaveGame').hidden = true;
  $('continueBtn').disabled = false;
  $('againBtn').disabled = false;
  $('restartBtn').hidden = false;
  $('pauseHeading').textContent = 'BROADCAST PAUSED';
  if ($('coopEndLeave')) $('coopEndLeave').hidden = true;
  audio.stopVoice();
  audio.music(false);
  if (toTitle) {
    resetRun(true);
    setOverlay('titleOverlay');
    $('startBtn').focus({ preventScroll: true });
    updateHUD(true);
  }
  coop.closing = false;
}
export function coopBack() {
  coopDisconnect(true);
}
/** @param {Player[]} old the lobby roster */
export function coopMakePlayers(old) {
  world.state.recordMode = 'coop';
  /** @type {Player} */
  const template = { ...world.p, vehicle: null };
  // WHY: keeps the per-player fields where the explicit values below put them (snapshot byte order).
  for (const k of coopPersonal) delete template[k];
  coop.players = old
    .filter((q) => q.connected)
    .map((q) => ({
      ...template,
      weaponSlots: [],
      giftBonus: {},
      bonuses: {},
      bonusCount: 0,
      themeOriginal: null,
      record: recordRunProgress(),
      lifeMs: 0,
      pid: q.pid,
      name: q.name,
      token: q.token,
      peer: q.peer,
      connected: true,
      ready: true,
      perk: cleanStartingPerk(q.perk),
      lives: 3,
      nukes: cleanStartingPerk(q.perk) === 'A' ? dv('ability.wipeCapacity') : 0,
      nukeCD: 0,
      pullCD: 0,
      pullT: 0,
      pullReadyT: 0,
      invuln: 4,
      deadT: 0,
      outSince: null,
      outSerial: 0,
      input: coopBlankInput(),
      inputAt: 0,
      vehicle: null,
    }));
  world.p = coop.players.find((q) => q.pid === coop.myId) || coop.players[0];
  world.state.teamSeats = coop.players.length;
  coop.health = coopHealthScale();
}
export function coopStartMatch() {
  if (
    coop.role !== 'host' ||
    coop.players.filter((q) => q.connected).length < 2 ||
    coop.players.some((q) => q.connected && !q.ready)
  )
    return;
  const roster = coop.players.slice();
  coop.starting = true;
  coop.running = false;
  startGameLocal();
  if (world.state.mode === 'perk')
    finishPerkSelection(cleanStartingPerk(roster.find((q) => q.pid === coop.myId)?.perk));
  coop.running = true;
  coop.starting = false;
  coop.runEpoch++;
  coop.frameSeq = 0;
  coop.teamWipeT = 0;
  coop.events = [];
  coop.eventSerial = 0;
  coopMakePlayers(roster);
  arcadePositionContestants(0);
  coop.notice = '';
  for (const link of coop.links.values()) {
    link.seq = -1;
    link.action = -1;
  }
  coopBroadcast({ t: 'start', epoch: coop.runEpoch });
  coopBroadcast(coopSnapshot(true));
  coopEvent('voice', { name: 'intro', force: true });
  $('coopLeaveGame').hidden = false;
  updateHUD(true);
}
/** @param {number} epoch */
export function coopBeginClient(epoch) {
  if (coop.role !== 'client') return;
  coopResetPrediction();
  coopResetRemoteMotion();
  if (coop.seenEpoch !== epoch) {
    coop.running = false;
    resetRun(false);
    world.p.perk = 'A';
    audio.resetVoice();
    audio.resetMusic();
    coop.inputSeq = 0;
    coop.actionSeq = 0;
    coop.lastEvent = 0;
    coop.lastSnapshot = 0;
    coop.seenEpoch = epoch;
  }
  coop.players = coop.players.map((q) => ({
    ...world.p,
    ...q,
    // prettier-ignore
    x: 480 + (/** @type {number} */ (q.pid) - 1.5) * 38,
    y: 350,
    vehicle: null,
    perk: cleanStartingPerk(q.perk),
    lives: q.lives ?? 3,
    nukes: cleanStartingPerk(q.perk) === 'A' ? 1 : 0,
    nukeCD: 0,
    pullCD: 0,
    pullT: 0,
    pullReadyT: 0,
    deadT: 0,
  }));
  world.p = coop.players.find((q) => q.pid === coop.myId) || world.p;
  coop.running = true;
  coop.runEpoch = epoch;
  coop.localMenu = null;
  coop.remoteMode = 'play';
  coop.lastPacket = performance.now();
  setMode('play');
  setOverlay(null);
  $('coopWait').hidden = true;
  $('coopLeaveGame').hidden = false;
  audio.init();
  enterImmersive();
  canvas.focus({ preventScroll: true });
}
/**
 * @param {Record<string, any>} q
 * @param {string[]} [omit]
 * @returns {Record<string, any>}
 */
export function coopPackObject(q, omit = []) {
  /** @type {Record<string, any>} */
  const result = {};
  for (const [key, value] of Object.entries(q)) {
    if (key.startsWith('_') || omit.includes(key) || value instanceof Set || typeof value === 'function') continue;
    if (typeof value === 'number') result[key] = Math.round(value * 1000) / 1000;
    else result[key] = value;
  }
  return result;
}
export const COOP_FIELDS = {
  enemies:
    'id type x y hp maxHp speed r value walk hit shootT tell aim heading dead spawn seed mineT burnT burnTick burnDmg claimRolled claimable claimT credited ramT lock hpScale baseHp gvx gvy geoAge geoDash geoTurn geoActive geoEat geoOwner geoTail gAge gPhase gPause gKind gKey gSource gAction gWindup gVX gVY gSummon tAge tPhase tOpen tPause tCarry tTell tAttack tOwner rAge rStun rDX rDY rMade rSpawnT rTarget rHuman hShield hShieldMax hRegenT hStun hAge hFear hReveal hNails hNailT hAction hTimer hRecover hAim hDashX hDashY hPhase hPhaseT hEnraged hPartner hDodgeCD hLeader hBurst hBurstT hGrenadeT hEvade xAge xPhase xPause xWeak xHeld xCapture xHitCD xCar xOpen xWindup xVX xVY'.split(
      ' ',
    ),
  bullets: 'x y vx vy angle type t r gHero hKind hWeapon hThrown weaponKind weaponLevel tBounces inkKind'.split(' '),
  enemyBullets: 'x y vx vy type t r rAge rBounces rSpeed hKind hSpeed inkKind'.split(' '),
  pickups: 'id type x y t max bob collected'.split(' '),
  flames: 'x y vx vy t max size seed'.split(' '),
  particles: 'x y vx vy t max c size gravity'.split(' '),
};
// The type stays at index 1; each enemy carries common fields plus its own room's fields.
export const coopEnemyCommon = COOP_FIELDS.enemies.slice(0, COOP_FIELDS.enemies.indexOf('gvx'));
export const COOP_ENEMY_FIELDS = Object.fromEntries(
  /** @type {[string, string, string | null][]} */ ([
    ['geometry', 'gvx', 'gAge'],
    ['gauntlet', 'gAge', 'tAge'],
    ['tilt', 'tAge', 'rAge'],
    ['robotron', 'rAge', 'hShield'],
    ['halo', 'hShield', 'xAge'],
    ['experiment', 'xAge', null],
  ]).map(([room, first, last]) => [
    room,
    [
      ...coopEnemyCommon,
      ...COOP_FIELDS.enemies.slice(
        COOP_FIELDS.enemies.indexOf(first),
        last ? COOP_FIELDS.enemies.indexOf(last) : undefined,
      ),
    ],
  ]),
);
/**
 * The fields a row carries: an enemy row sends the common fields plus its own room's.
 * @param {string[]} fields
 * @param {string} type
 * @returns {string[]}
 */
export function coopRowFields(fields, type) {
  if (fields !== COOP_FIELDS.enemies) return fields;
  if (Object.hasOwn(X_SPECS, type)) return COOP_ENEMY_FIELDS.experiment;
  if (Object.hasOwn(GEO_SPECS, type)) return COOP_ENEMY_FIELDS.geometry;
  if (Object.hasOwn(G_SPECS, type)) return COOP_ENEMY_FIELDS.gauntlet;
  if (Object.hasOwn(T_SPECS, type)) return COOP_ENEMY_FIELDS.tilt;
  if (Object.hasOwn(R_SPECS, type)) return COOP_ENEMY_FIELDS.robotron;
  if (Object.hasOwn(H_SPECS, type)) return COOP_ENEMY_FIELDS.halo;
  return coopEnemyCommon;
}
/**
 * @param {Thing[]} rows
 * @param {string[]} fields
 * @returns {any[][]} one array of field values per row (numbers, strings, flags, nested data)
 */
export function coopPackRows(rows, fields) {
  return rows.map((q) => {
    const row = coopRowFields(fields, q.type).map((k) =>
      typeof q[k] === 'number' ? Math.round(q[k] * 100) / 100 : (q[k] ?? null),
    );
    while (row.length && row[row.length - 1] === null) row.pop();
    return row;
  });
}
/**
 * @param {any[][]} rows packed rows from a host snapshot
 * @param {string[]} fields
 * @returns {Record<string, any>[]}
 */
export function coopUnpackRows(rows, fields) {
  return rows.map((row) => {
    const keys = coopRowFields(fields, row[1]),
      q = /** @type {Record<string, any>} */ ({});
    for (let i = 0; i < row.length; i++) q[keys[i]] = row[i];
    return q;
  });
}
// The run state as the protocol carries it: with the sending player's per-player fields right after extraAt,
// where the run state held them before each player owned them (so snapshots are byte-identical to before).
/** @returns {Record<string, any>} */
export function coopWireState() {
  /** @type {Record<string, any>} */
  const out = {};
  for (const [k, v] of Object.entries(world.state)) {
    out[k] = v;
    if (k === 'extraAt') for (const f of coopPersonal) out[f] = world.p[f];
  }
  return out;
}
/**
 * The host's snapshot of the whole game for the guests, as the JSON string it sends.
 * @param {boolean} [full] include every player's record
 * @returns {string}
 */
export function coopSnapshot(full = false) {
  for (const q of coop.players) coopPrepareMotion(q);
  const omit = ['token', 'peer', 'input', 'inputAt', 'forfeited'];
  const records = full || world.state.mode !== 'play' || coop.frameSeq % 10 === 0 ? omit : [...omit, 'record'];
  // sentAt timestamps the completed pose, not a potentially delayed send callback.
  const msg = {
    t: 'state',
    seq: ++coop.frameSeq,
    epoch: coop.runEpoch,
    sentAt: coop._poseAt ?? performance.now(),
    serverMode: world.state.mode,
    world: coopPackObject(coopWireState(), ['exitIdle']),
    players: coop.players.map((q) => coopPackObject(q, records)),
    circuit: world.circuit,
    room: world.room,
    doors: doors.map((d) => [d.open, d.timer, d.warn]),
    enemies: coopPackRows(world.enemies, COOP_FIELDS.enemies),
    boss: world.boss,
    bullets: coopPackRows(world.bullets, COOP_FIELDS.bullets),
    enemyBullets: coopPackRows(world.enemyBullets, COOP_FIELDS.enemyBullets),
    pickups: coopPackRows(world.pickups, COOP_FIELDS.pickups),
    gifts: world.sponsorGifts,
    rides: world.abandonedRides,
    flames: coopPackRows(world.flames.slice(-80), COOP_FIELDS.flames),
    lines: world.shotLines,
    explosions: world.explosions.slice(-35),
    floaters: world.floaters.slice(-22),
    hazards: world.hazards,
    particles: coopPackRows(world.particles.slice(-85), COOP_FIELDS.particles),
    decals: world.decals.slice(-65),
    music: audio.track.currentTime || 0,
  };
  // Keep each unreliable SCTP message well below the 64 KiB receive limit.
  let str = JSON.stringify(msg),
    bytes = coopByteLength(str);
  if (bytes > 57000) {
    msg.particles = [];
    msg.flames = msg.flames.slice(-35);
    msg.decals = [];
    msg.floaters = msg.floaters.slice(-12);
    str = JSON.stringify(msg);
    bytes = coopByteLength(str);
  }
  if (bytes > 62000) {
    msg.particles = [];
    msg.flames = [];
    msg.decals = [];
    msg.floaters = [];
    str = JSON.stringify(msg);
    bytes = coopByteLength(str);
  }
  coop.packetBytes = bytes;
  return str;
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
