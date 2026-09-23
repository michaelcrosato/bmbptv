import { C } from '../core/constants.js';
import { $, ctx } from '../core/dom.js';
import { xSnapshotValid } from '../rooms/experiment/x-rooms-4.js';
import { gBurst, gUpdateFX, isGauntlet } from '../rooms/gauntlet/gauntlet-1.js';
import { GEO_SPECS } from '../rooms/geometry/data.js';
import { GEO_COLORS, geoBurst, isGeoRoom, updateGeometryVisual } from '../rooms/geometry/geometry-1.js';
import { H_GUNS } from '../rooms/halo/data.js';
import { isHalo } from '../rooms/halo/halo-1.js';
import { hSound } from '../rooms/halo/halo-3.js';
import { hBurst, hFX } from '../rooms/halo/halo-4.js';
import { isRobotron, rBurst, rFX, rRing } from '../rooms/robotron/robotron-1.js';
import { T_BUMPERS } from '../rooms/tilt/data.js';
import { isTilt, tBurst, tFXStep, tLocal } from '../rooms/tilt/tilt-1.js';
import { BOOSTS } from '../content/boosts.js';
import { doors } from '../content/doors.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { WEAPONS } from '../content/weapons.js';
import { COOP_COLORS, clamp, coop, money, timeString } from './010-core.js';
import { FIRING_PHASES, setMode, world } from './018-state.js';
import { audio } from './020-audio.js';
import { makeFloor, pxText, ring } from './030-font-sprites-prizes.js';
import {
  TACTICAL_ROLL_COOLDOWN,
  TACTICAL_ROLL_SECONDS,
  bonusValue,
  specializationScale,
  startingPerksEnabled,
} from './040-weapons-perks.js';
import { clearInputs, setOverlay } from './080-camera-combat-a.js';
import { arcadeInputBlocked } from './110-secrets-arcade-stage.js';
import { ROOMS } from './160-rooms-blueprints-1.js';
import { SECRETS } from './165-rooms-blueprints-b.js';
import { doorReached, portalList } from './170-rooms-blueprints-2.js';
import { paintRoomFloor } from './180-circuit-travel.js';
import { stepPlayerMovement } from './200-player-enemies.js';
import { drawUnit } from './210-update.js';
import { hudHTML, hudHidden } from './230-render-hud.js';
import { coopBlankInput, coopLife, coopLiving, coopLocal, coopPersonal, coopReviveHUD } from './240-coop-base.js';
import {
  coopBroadcast,
  coopCaptureMotion,
  coopLinkClose,
  coopNotice,
  coopPredictionWorld,
  coopReconcileMotion,
  coopRoster,
  coopSafeName,
  coopSend,
  coopStatus,
} from './250-coop-net-1.js';
import {
  COOP_FIELDS,
  coopDisconnect,
  coopInterpolateMotion,
  coopRememberMotion,
  coopRowFields,
  coopSnapshot,
  coopUnpackRows,
} from './260-coop-net-2.js';
import { recordObserveClient, records } from './280-records.js';
import { adaptivePrepare } from './460-adaptive-geometry.js';
import { inputVector } from './550-menu-input.js';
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
export function coopRunState(wire) {
  const run = {};
  for (const k of Object.keys(wire)) if (!coopPersonal.includes(k)) run[k] = wire[k];
  return run;
}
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
      msg[key].some((row) => !Array.isArray(row) || row.length > coopRowFields(fields, row[1]).length || row.length < 4)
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
  for (const [field, key] of Object.entries(COOP_HOST_OWNED)) world[field] = msg[key];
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
export function coopReceiveEvents(events) {
  for (const e of events) {
    if (!e || !Number.isInteger(e.id) || e.id <= coop.lastEvent) continue;
    coop.lastEvent = e.id;
    if (coop.localMenu || world.state.mode === 'netwait') continue;
    if (
      e.type === 'geoBurst' &&
      isGeoRoom() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      Number.isFinite(e.radius) &&
      GEO_SPECS[e.shape]
    )
      geoBurst(
        e.x,
        e.y,
        GEO_COLORS[e.shape],
        clamp(e.radius, 10, 100),
        e.shape,
        Number.isFinite(e.angle) ? e.angle : 0,
        e.seed >>> 0,
        false,
      );
    else if (
      e.type === 'hSound' &&
      isHalo() &&
      [...Object.keys(H_GUNS), 'overcharge', 'melee', 'reload'].includes(e.sound)
    )
      hSound(e.sound, false);
    else if (e.type === 'rEMP' && isRobotron() && Number.isFinite(e.x) && Number.isFinite(e.y))
      rRing(e.x, e.y, '#9efffb', 1000, 0.75, false);
    else if (
      e.type === 'rRing' &&
      isRobotron() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    )
      rRing(e.x, e.y, e.color, clamp(e.radius || 80, 1, 1000), clamp(e.life || 0.4, 0.05, 3), false);
    else if (
      e.type === 'hBurst' &&
      isHalo() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    )
      hBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    else if (
      e.type === 'rBurst' &&
      isRobotron() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    )
      rBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    else if (
      e.type === 'tBurst' &&
      isTilt() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    ) {
      tBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
      const bumper = T_BUMPERS.findIndex((s) => Math.abs(s.x - e.x) < 2 && Math.abs(s.y - e.y) < 2);
      if (bumper >= 0) tLocal.bumperFlash[bumper] = 0.2;
    } else if (
      e.type === 'gBurst' &&
      isGauntlet() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    )
      gBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    else if (e.type === 'voice' && typeof e.name === 'string') audio.say(e.name, !!e.force);
    else if (e.type === 'sound' && typeof e.name === 'string') audio.play(e.name);
    else if (e.type === 'stopVoice') audio.stopVoice();
    else if (e.type === 'notice' && typeof e.text === 'string') coopNotice(e.text.slice(0, 150), 4);
  }
}
export function coopEndUI() {
  $('endEyebrow').textContent = world.state.win ? 'BROADCAST COMPLETE' : 'TEAM DOWN';
  $('endHeading').textContent = world.state.win ? 'YOU BROKE THE BANK.' : 'OFF THE AIR.';
  $('endScore').textContent = money(world.state.score);
  $('endKills').textContent = world.state.kills;
  $('endPrizes').textContent = world.state.prizes;
  $('endTime').textContent = timeString(world.state.t);
  $('endRankLabel').textContent = 'ONLINE TEAM';
  $('endRank').textContent = coop.players.filter((q) => q.connected).length + ' PLAYERS';
  $('continueBtn').style.display = !world.state.win && world.state.continues > 0 ? 'flex' : 'none';
  $('continueBtn').disabled = true;
  $('continueBtn').textContent = 'WAITING FOR HOST / ' + world.state.continues + ' CREDITS';
  $('againBtn').disabled = true;
  $('againBtn').textContent = 'HOST CONTROLS THE NEXT SHOW';
  $('endNote').textContent = 'The host can continue or return the team to the lobby.';
  setOverlay('endOverlay');
  let leave = $('coopEndLeave');
  if (!leave) {
    leave = document.createElement('button');
    leave.id = 'coopEndLeave';
    leave.className = 'secondary coop-menu-link';
    leave.textContent = 'LEAVE ONLINE GAME';
    leave.onclick = () => coopDisconnect(true);
    $('endNote').after(leave);
  }
  leave.hidden = false;
}
export function coopWait(title, text) {
  $('coopWaitTitle').textContent = title;
  $('coopWaitText').textContent = text;
  $('coopWait').hidden = false;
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
      if (isHalo()) hFX(dt);
      if (isRobotron()) rFX(dt);
      if (isTilt()) tFXStep(dt);
      if (isGauntlet()) gUpdateFX(dt);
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
export function coopAction(action) {
  if (coop.role === 'client' && coop.running && world.state.mode === 'play')
    return coopSend(coop.hostLink, { t: 'action', seq: ++coop.actionSeq, action });
  return false;
}
export function coopDrawPlayer(q) {
  const oldColor = C.cyan;
  C.cyan = COOP_COLORS[q.pid] || oldColor;
  ctx.save();
  try {
    drawUnit(q, 'player', q);
  } finally {
    ctx.restore();
    C.cyan = oldColor;
  }
  const color = COOP_COLORS[q.pid],
    x = Math.round(q.x),
    y = Math.round(q.y),
    label = 'P' + (q.pid + 1) + (q.pid === coop.myId ? ' / YOU' : '');
  ring(x, y + 12, 20, color, 1.5);
  pxText(label, x, y - (q.vehicle ? 51 : 43), 1, color, 'center');
}
export function coopUpdateTeam() {
  coopReviveHUD();
  if (!coop.running) {
    hudHidden('coopTeam', true);
    return;
  }
  hudHidden('coopTeam', false);
  hudHTML(
    'coopTeam',
    coop.players
      .filter((q) => q.connected)
      .map(
        (q) =>
          '<span style="--player-color:' +
          COOP_COLORS[q.pid] +
          '"><b>P' +
          (q.pid + 1) +
          '</b> ' +
          (coopLife(q) > 0 ? coopLife(q) + '♥' : 'OUT') +
          '</span>',
      )
      .join(''),
  );
  let text = '';
  if (coop.role === 'host' && coop.players.filter((q) => q.connected).length === 1)
    text = 'FRIENDS DISCONNECTED / 1× ENEMY HP';
  if (world.state.mode === 'play' && coopLife(coopLocal()) <= 0) text = '';
  if (world.state.mode === 'play' && portalList().length) {
    const living = coopLiving(world.p),
      ready = living.filter((q) => coopAtDoor(q) !== null);
    if (ready.length) text = ready.length + '/' + living.length + ' AT EXIT / ALL SURVIVORS USE THE SAME DOOR';
  }
  if (coop.notice && performance.now() < coop.noticeUntil) text = coop.notice;
  $('coopNotice').hidden = !text;
  $('coopNotice').textContent = text;
}
export function coopAtDoor(q) {
  const port = portalList().find((port) => doorReached(port.side, q));
  return port ? port.side : null;
}
export function coopReturnLobby() {
  if (coop.role !== 'host') return;
  coop.running = false;
  coop.players = coop.players.filter((q) => q.connected).map((q) => ({ ...q, ready: q.pid === 0 }));
  setMode('lobby');
  clearInputs();
  audio.stopVoice();
  audio.music(false);
  setOverlay('coopOverlay');
  $('coopWait').hidden = true;
  coopRoster();
  coopStatus('The show is back in the lobby. Ready up for a new run.');
}
