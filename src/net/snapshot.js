import { $ } from '../core/dom.js';
import { X_SPECS } from '../rooms/experiment/data.js';
import { xSnapshotValid } from '../rooms/experiment/net.js';
import { G_SPECS } from '../rooms/gauntlet/data.js';
import { GEO_SPECS } from '../rooms/geometry/data.js';
import { updateGeometryVisual } from '../rooms/geometry/render.js';
import { H_GUNS, H_SPECS } from '../rooms/halo/data.js';
import { activeRoom, roomPlugins } from '../rooms/registry.js';
import { R_SPECS } from '../rooms/robotron/data.js';
import { T_SPECS } from '../rooms/tilt/data.js';
import { BOOSTS } from '../content/boosts.js';
import { doors } from '../content/doors.js';
import { WEAPONS } from '../content/weapons.js';
import { audio } from '../audio/audio.js';
import { recordObserveClient, records } from '../game/280-records.js';
import { inputVector } from '../game/550-menu-input.js';
import { clearInputs } from '../input/keys.js';
import { coopBroadcast, coopByteLength, coopLinkClose, coopNotice, coopSafeName, coopSend } from './link.js';
import {
  coopCaptureMotion,
  coopInterpolateMotion,
  coopPrepareMotion,
  coopReconcileMotion,
  coopRememberMotion,
} from './motion.js';
import { coopEndUI, coopWait } from './session.js';
import { coop } from './state.js';
import { makeFloor, paintRoomFloor } from '../render/floor.js';
import { adaptivePrepare } from '../sim/adaptive.js';
import { arcadeInputBlocked } from '../sim/arcade.js';
import { TACTICAL_ROLL_COOLDOWN, TACTICAL_ROLL_SECONDS } from '../sim/perks.js';
import { ROOMS } from '../sim/rooms.js';
import { SECRETS } from '../sim/secrets.js';
import { setMode, world } from '../sim/state.js';
import { coopBlankInput, coopLocal, coopPersonal } from '../sim/team.js';
import { setOverlay } from '../ui/overlays.js';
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
/**
 * A host snapshot (coopSnapshot) as a guest receives it: parsed JSON that coopReceiveStateLocal checks before use,
 * so its lists hold untrusted values (any) until then.
 * @typedef {{ epoch: number, seq: number, sentAt: number, serverMode: Mode, world: Record<string, any>, circuit: Circuit,
 *   room: string, players: any[], gifts: any[], doors?: any[], music: number, [key: string]: any }} CoopStateMessage
 */
/**
 * Whether a player's weapons, gifts and bonuses from a host snapshot are ones the game can produce.
 * @param {any} q untrusted data from the network: any value
 * @returns {boolean}
 */
export function coopInventoryValid(q) {
  if (!q || typeof q !== 'object') return false;
  if (q.weapon !== undefined && !Object.hasOwn(WEAPONS, q.weapon)) return false;
  const slots = q.weaponSlots,
    validSlots =
      slots === undefined ||
      (Array.isArray(slots) &&
        slots.length <= 3 &&
        new Set(slots.map((slot) => slot?.type)).size === slots.length &&
        slots.every(
          (slot) =>
            slot &&
            Object.hasOwn(WEAPONS, slot.type) &&
            slot.type !== 'blaster' &&
            ['t', 'max', 'fireT'].every((key) => Number.isFinite(slot[key]) && slot[key] >= 0),
        ));
  const guns = q.hGuns,
    validGuns =
      !guns ||
      (Array.isArray(guns) &&
        guns.length >= 1 &&
        guns.length <= 3 &&
        guns.every(
          (gun) =>
            gun &&
            Object.hasOwn(H_GUNS, gun.id) &&
            Number.isFinite(gun.ammo) &&
            gun.ammo >= 0 &&
            (gun.level === undefined || (Number.isInteger(gun.level) && gun.level >= 1 && gun.level <= 3)),
        ) &&
        Number.isInteger(q.hSlot) &&
        q.hSlot >= 0 &&
        q.hSlot < guns.length);
  const validRoll =
    ['rollCD', 'rollT', 'rollAim'].every((k) => q[k] === undefined || Number.isFinite(q[k])) &&
    (q.rollCD === undefined || (q.rollCD >= 0 && q.rollCD <= TACTICAL_ROLL_COOLDOWN)) &&
    (q.rollT === undefined || (q.rollT >= 0 && q.rollT <= TACTICAL_ROLL_SECONDS));
  const validOriginal = ['inkOriginal', 'hOriginal', 'themeOriginal'].every((key) => {
    const original = q[key];
    return (
      !original ||
      (typeof original === 'object' &&
        !original.inkOriginal &&
        !original.hOriginal &&
        !original.themeOriginal &&
        Object.hasOwn(WEAPONS, original.weapon) &&
        coopInventoryValid(original))
    );
  });
  const validGifts =
    q.giftBonus === undefined ||
    (q.giftBonus &&
      typeof q.giftBonus === 'object' &&
      !Array.isArray(q.giftBonus) &&
      Object.entries(q.giftBonus).every(
        ([key, value]) => Object.hasOwn(BOOSTS, key) && Number.isInteger(value) && value >= 0 && value <= 1000,
      ));
  const validBonuses =
    q.bonuses === undefined ||
    (q.bonuses &&
      typeof q.bonuses === 'object' &&
      !Array.isArray(q.bonuses) &&
      Object.entries(q.bonuses).every(
        ([key, value]) =>
          Object.hasOwn(BOOSTS, key) &&
          Number.isFinite(value) &&
          value >= 0 &&
          value <= (key === 'luck' ? 100 : 100000),
      ));
  const validCount =
    q.bonusCount === undefined || (Number.isInteger(q.bonusCount) && q.bonusCount >= 0 && q.bonusCount <= 100000);
  return (
    validBonuses &&
    validCount &&
    validGifts &&
    validRoll &&
    validOriginal &&
    validSlots &&
    validGuns &&
    (q.weaponLevel === undefined || (Number.isInteger(q.weaponLevel) && q.weaponLevel >= 1 && q.weaponLevel <= 3))
  );
}
// Guests must accept every world the host can legitimately produce: boss reinforcements spawn while
// hostileCount()<200 and claimable corpses stay in the array, so the enemy cap sits above that.
export const COOP_LIMITS = {
  enemies: 240,
  bullets: 800,
  enemyBullets: 220,
  pickups: 350,
  gifts: 12,
  rides: 12,
  flames: 160,
  lines: 24,
  explosions: 60,
  floaters: 40,
  hazards: 40,
  particles: 150,
  decals: 140,
};
// What a guest takes from each host snapshot: world field -> snapshot key. The run state (msg.world) and the
// circuit are host-owned as a whole, except the per-player fields in coopPersonal, which come from the guest's own
// player. Every list here except boss has a guest limit in COOP_LIMITS (tests/unit/coop-limits.test.js).
export const COOP_HOST_OWNED = Object.freeze({
  enemies: 'enemies',
  boss: 'boss',
  bullets: 'bullets',
  enemyBullets: 'enemyBullets',
  pickups: 'pickups',
  sponsorGifts: 'gifts',
  abandonedRides: 'rides',
  flames: 'flames',
  shotLines: 'lines',
  explosions: 'explosions',
  floaters: 'floaters',
  hazards: 'hazards',
  particles: 'particles',
  decals: 'decals',
});
// The run state from a snapshot, without the host player's per-player fields (the guest keeps its own).
/**
 * @param {Record<string, any>} wire
 * @returns {RunState}
 */
export function coopRunState(wire) {
  const run = /** @type {RunState} */ ({});
  for (const k of Object.keys(wire)) if (!coopPersonal.includes(k)) run[k] = wire[k];
  return run;
}
/** @param {CoopStateMessage} msg */
export function coopReceiveStateLocal(msg) {
  if (
    msg.epoch !== coop.runEpoch ||
    !Number.isInteger(msg.seq) ||
    msg.seq <= coop.lastSnapshot ||
    !msg.world ||
    !msg.circuit ||
    !Array.isArray(msg.players) ||
    msg.players.length < 1 ||
    msg.players.length > 4
  )
    return;
  if (!Number.isFinite(msg.sentAt) || (coop._remoteMotion && msg.sentAt < coop._remoteMotion.latest)) return;
  if (
    !(ROOMS[msg.circuit.current] || SECRETS[msg.circuit.current]) ||
    msg.players.some((q) => !coopInventoryValid(q) || !Number.isInteger(q.pid) || q.pid < 0 || q.pid > 3) ||
    !xSnapshotValid(msg)
  )
    return;
  const limits = COOP_LIMITS;
  for (const [key, max] of Object.entries(limits)) if (!Array.isArray(msg[key]) || msg[key].length > max) return;
  if (
    msg.gifts.some(
      (gift) =>
        !gift ||
        !Object.hasOwn(BOOSTS, gift.type) ||
        !Number.isInteger(gift.tier) ||
        gift.tier < 1 ||
        gift.tier > 5 ||
        !msg.players.some((q) => q.pid === gift.owner) ||
        !Number.isInteger(gift.index) ||
        gift.index < 0 ||
        gift.index > 2 ||
        !['x', 'y', 'bob', 'lock'].every((k) => Number.isFinite(gift[k])),
    ) ||
    new Set(msg.gifts.map((gift) => gift.owner + ':' + gift.index)).size !== msg.gifts.length
  )
    return;
  for (const [key, fields] of Object.entries(COOP_FIELDS)) {
    if (
      msg[key].some(
        (/** @type {unknown} */ row) =>
          !Array.isArray(row) || row.length > coopRowFields(fields, row[1]).length || row.length < 4,
      )
    )
      return;
    msg[key] = coopUnpackRows(msg[key], fields);
  }
  const mine = msg.players.find((q) => q.pid === coop.myId);
  if (!mine || !Number.isFinite(mine.x) || !Number.isFinite(mine.y) || !Object.hasOwn(WEAPONS, mine.weapon)) return;
  if (
    coop.myId > 0 &&
    (!Number.isInteger(mine.motionEpoch) ||
      mine.motionEpoch < 1 ||
      !Number.isInteger(mine.motionAck) ||
      mine.motionAck < 0 ||
      mine.motionAck > 2147483647)
  )
    return;
  const changed =
      world.circuit.current !== msg.circuit.current ||
      (world.state.phase === 'transition' && msg.world.phase !== 'transition'),
    oldPlayers = coop.players;
  const oldLocal = coopLocal(),
    resetMotion = changed || coop.remoteMode !== msg.serverMode || oldLocal?.motionEpoch !== mine.motionEpoch;
  coopRememberMotion(msg, changed || coop.remoteMode !== msg.serverMode);
  coop.lastSnapshot = msg.seq;
  coop.lastPacket = performance.now();
  coop.stats.snapshots++;
  coop.remoteMode = msg.serverMode;
  const oldMode = world.state.mode;
  world.state = coopRunState(msg.world);
  world.circuit = msg.circuit;
  world.room = msg.room;
  adaptivePrepare(world.room);
  coop.players = msg.players.map((q) => {
    q.name = coopSafeName(q.name);
    const old = oldPlayers.find((a) => a.pid === q.pid);
    if (q.record === undefined && old?.record) q.record = old.record;
    return q;
  });
  world.p = coopLocal();
  for (const [field, key] of Object.entries(COOP_HOST_OWNED))
    /** @type {Record<string, any>} */ (world)[field] = msg[key];
  msg.doors?.forEach((d, i) => {
    if (doors[i]) {
      doors[i].open = d[0];
      doors[i].timer = d[1];
      doors[i].warn = d[2];
    }
  });
  coopReconcileMotion(world.p, oldLocal, resetMotion);
  coopInterpolateMotion(0);
  if (changed) {
    makeFloor(world.room);
    paintRoomFloor();
    clearInputs();
    coop.lastLocalInput = coopBlankInput();
  }
  if (msg.serverMode === 'end' && !(coop.localMenu === 'records' && records.returnMode === 'end'))
    coop.localMenu = null;
  if (coop.localMenu) {
    setMode(coop.localMenu);
  } else if (msg.serverMode === 'play') {
    setMode('play');
    if (oldMode !== 'play') {
      setOverlay(null);
      $('coopWait').hidden = true;
    }
  } else if (msg.serverMode === 'end') {
    setMode('end');
    if (oldMode !== 'end') coopEndUI();
  } else {
    setMode('netwait');
    if (oldMode !== 'netwait') setOverlay(null);
    coopWait('HOST PAUSED', 'The host opened a menu or map. Your team is safe until the host returns.');
  }
  if (coop.localMenu || world.state.mode === 'play' || world.state.mode === 'end') $('coopWait').hidden = true;
  recordObserveClient();
  if (
    !coop.localMenu &&
    world.state.mode === 'play' &&
    Number.isFinite(msg.music) &&
    Math.abs(audio.track.currentTime - msg.music) > 2
  )
    try {
      audio.track.currentTime = msg.music;
    } catch {}
}
/** @param {any[]} events untrusted host events (parsed JSON, each checked before use) */
export function coopReceiveEvents(events) {
  for (const e of events) {
    if (!e || !Number.isInteger(e.id) || e.id <= coop.lastEvent) continue;
    coop.lastEvent = e.id;
    if (coop.localMenu || world.state.mode === 'netwait') continue;
    // Room events (bursts, rings, sounds) are checked and played by the room itself.
    if (activeRoom()?.netEvent?.(e)) continue;
    if (e.type === 'voice' && typeof e.name === 'string') audio.say(e.name, !!e.force);
    else if (e.type === 'sound' && typeof e.name === 'string') audio.play(e.name);
    else if (e.type === 'stopVoice') audio.stopVoice();
    else if (e.type === 'notice' && typeof e.text === 'string') coopNotice(e.text.slice(0, 150), 4);
  }
}
export function coopWireTick() {
  if (coop.role === 'solo') return;
  const now = performance.now();
  if (coop.ws?.readyState === 1 && now - coop.lastPing > 4500) {
    coop.ws.send(JSON.stringify({ type: 'HEARTBEAT' }));
    coop.lastPing = now;
  }
  if (coop.role === 'host') {
    for (const link of [...coop.links.values()]) if (link.accepted && now - link.lastHeard > 12000) coopLinkClose(link);
    if (coop.running) {
      const packet = coopSnapshot();
      coopBroadcast(packet, true, coop.packetBytes);
      if (coop.packetBytes > 65000) {
        coop.stats.oversize = (coop.stats.oversize || 0) + 1;
        coopNotice('TOO MUCH ON SCREEN / FRIENDS ARE NOT GETTING UPDATES', 1);
      }
      if (coop.events.length) coopBroadcast({ t: 'events', events: coop.events.splice(0, 128) });
    }
  } else if (coop.hostLink?.accepted) {
    if (now - (coop.lastProbe || 0) > 1000) {
      coop.lastProbe = now;
      coopSend(coop.hostLink, { t: 'ping', at: now });
    }
    if (coop.running) {
      const prediction = coop.prediction;
      coopSend(
        coop.hostLink,
        {
          t: 'input',
          seq: ++coop.inputSeq,
          motionEpoch: prediction?.epoch,
          commands: (prediction?.pending || []).map((q) => [q.seq, q.mx, q.my, q.angle, q.firing]),
        },
        true,
      );
    }
  }
}
/**
 * @param {number} dt
 * @param {number} [elapsed] wall time since the last frame
 */
export function coopFrame(dt, elapsed = dt) {
  if (!coop.running) return;
  if (coop.role === 'client') {
    const now = performance.now();
    if (coop.lastPacket && now - coop.lastPacket > 3500 && world.state.mode === 'play') {
      clearInputs();
      setMode('netwait');
      coopWait(
        'WAITING FOR THE HOST',
        now - (coop.rejectedAt ?? -Infinity) < 3500
          ? 'The host is sending game updates this game cannot use (' +
              coop.stats.rejected +
              ' so far). Controls return when the screen calms down.'
          : 'No recent game update. Controls will return when the connection recovers.',
      );
    }
    // Snapshot timestamps follow wall time, independently of the physics frame cap.
    coopInterpolateMotion(elapsed);
    if (world.state.mode === 'play') {
      coop.lastLocalInput = document.hidden ? coopBlankInput() : coop.testInput || inputVector();
      if (
        world.p.lives > 0 &&
        world.p.deadT <= 0 &&
        world.state.phase !== 'transition' &&
        !(world.state.freeze > 0) &&
        !arcadeInputBlocked()
      )
        coopCaptureMotion(dt, coop.lastLocalInput);
      if (coop.visualError) {
        const decay = Math.exp(-dt * 14);
        coop.visualError.x *= decay;
        coop.visualError.y *= decay;
      }
      for (const b of [...world.bullets, ...world.enemyBullets]) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      for (const b of world.flames) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.t = Math.max(0, b.t - dt);
      }
      for (const e of world.explosions) e.t = Math.min(e.max, e.t + dt);
      for (const q of world.shotLines) q.t = Math.max(0, q.t - dt);
      updateGeometryVisual(dt);
      activeRoom()?.fx?.(dt);
    } else {
      coop.lastLocalInput = coopBlankInput();
      if (
        coop.localMenu &&
        coop.remoteMode === 'play' &&
        world.p.lives > 0 &&
        world.p.deadT <= 0 &&
        !(world.state.freeze > 0)
      )
        coopCaptureMotion(dt, coop.lastLocalInput);
    }
  }
}
/** @param {CoopStateMessage} msg */
export function coopReceiveState(msg) {
  const previous = coop.lastSnapshot;
  coopReceiveStateLocal(msg);
  if (coop.lastSnapshot === previous) {
    // WHY: counters are created on first use; adding keys to the coop literal would change every golden replay.
    if (msg.epoch === coop.runEpoch && msg.seq > previous) {
      coop.stats.rejected = (coop.stats.rejected || 0) + 1;
      coop.rejectedAt = performance.now();
    }
    return;
  }
  const room = activeRoom();
  for (const r of roomPlugins()) r.afterSnapshot?.(r === room);
}
