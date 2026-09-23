import { $, canvas } from '../core/dom.js';
import { clamp, escapeHTML, money, timeString } from '../core/math.js';
import { STORAGE } from '../core/storage.js';
import { xAction } from '../rooms/experiment/room.js';
import { gPotion } from '../rooms/gauntlet/player.js';
import { gChoiceAccept } from '../rooms/gauntlet/room.js';
import { hAction } from '../rooms/halo/room.js';
import { rEMP } from '../rooms/robotron/room.js';
import { tMagnet } from '../rooms/tilt/player.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { audio } from '../audio/audio.js';
import { recordCheckpoint, recordRunProgress, records } from '../game/280-records.js';
import { dv } from '../game/415-dev-tools-b.js';
import { routeLobbySync } from '../game/480-view-route.js';
import { menuLobbySync } from '../game/530-contestant-pass-1.js';
import { clearInputs } from '../input/keys.js';
import {
  coopBroadcast,
  coopCode,
  coopConnectHost,
  coopEvent,
  coopLinkClose,
  coopNotice,
  coopRandom,
  coopReadOptions,
  coopRetryHost,
  coopSafeName,
  coopSend,
  coopSocket,
  coopStatus,
} from './link.js';
import { coopAcceptMotion, coopPrepareMotion, coopResetPrediction, coopResetRemoteMotion } from './motion.js';
import { coopReceiveEvents, coopReceiveState, coopSnapshot, coopWireTick } from './snapshot.js';
import { COOP_BUILD, COOP_COLORS, coop } from './state.js';
import { coopReviveHUD, hudHTML, hudHidden, updateHUD } from '../render/hud.js';
import { arcadePositionContestants } from '../sim/arcade.js';
import { doorReached, portalList } from '../sim/doors.js';
import { cleanStartingPerk, useNukeLocal, usePerkAction } from '../sim/perks.js';
import { resetRun, startGameLocal } from '../sim/run.js';
import { setMode, world } from '../sim/state.js';
import {
  coopBlankInput,
  coopClaimLife,
  coopHealthScale,
  coopLife,
  coopLiving,
  coopLocal,
  coopPersonal,
} from '../sim/team.js';
import { leaveVehicleLocal } from '../sim/vehicles.js';
import { setOverlay } from '../ui/overlays.js';
import { finishPerkSelection } from '../ui/perk-choice.js';
import { arcadeDismissRules } from '../ui/rules-card.js';
import { enterImmersive } from '../ui/viewport.js';
/** @typedef {import('./state.js').CoopLink} CoopLink */
/** @typedef {import('./link.js').CoopMessage} CoopMessage */
/** @typedef {import('./snapshot.js').CoopStateMessage} CoopStateMessage */
/**
 * @param {CoopLink} link
 * @param {string} text
 */
export function coopReject(link, text) {
  coopSend(link, { t: 'reject', text });
  setTimeout(() => coopLinkClose(link, true), 150);
}
/**
 * @param {CoopLink} link
 * @param {CoopMessage} msg
 */
export function coopHello(link, msg) {
  if (coop.role !== 'host') return;
  if (link.accepted) {
    // A relay session can resume before the host's link timeout expires.
    // The relay server verifies the sender; the game also requires its session token.
    const existing = coop.players.find((q) => q.pid === link.pid && q.peer === link.remote);
    if (coop.options?.relay && existing && msg.token === existing.token && msg.build === COOP_BUILD) {
      coopSend(link, { t: 'welcome', build: COOP_BUILD, pid: existing.pid, code: coop.code, running: coop.running });
      if (coop.running) {
        existing.input = coopBlankInput();
        existing.inputAt = 0;
        existing.invuln = Math.max(existing.invuln, 3);
        coopPrepareMotion(existing, true);
        coopSend(link, { t: 'start', epoch: coop.runEpoch });
        coopSend(link, coopSnapshot(true), false);
      }
      coopRoster();
    }
    return;
  }
  if (msg.build !== COOP_BUILD) {
    coopReject(link, 'Different game version. All players need the same online HTML file.');
    return;
  }
  if (typeof msg.token !== 'string' || !/^[A-Z0-9]{24}$/.test(msg.token)) {
    coopReject(link, 'Invalid session. Leave and rejoin the room.');
    return;
  }
  let q = coop.players.find((q) => q.token === msg.token && !q.forfeited);
  if (q && q.connected) {
    coopReject(link, 'This player is already connected.');
    return;
  }
  if (!q && coop.running) {
    coopReject(link, 'The show has started. New players can join the next lobby.');
    return;
  }
  if (!q) {
    const pid = [1, 2, 3].find((id) => !coop.players.some((q) => q.pid === id && q.connected));
    if (pid === undefined) {
      coopReject(link, 'The room is full. Four players maximum.');
      return;
    }
    coop.players = coop.players.filter((q) => q.pid !== pid);
    // WHY: a lobby entry stands in for a player (no position yet) until coopMakePlayers() builds the players.
    q = /** @type {Player} */ (
      /** @type {unknown} */ ({
        pid,
        name: coopSafeName(msg.name),
        token: msg.token,
        connected: true,
        ready: false,
        perk: 'A',
        lives: 3,
        nukes: 0,
        nukeCD: 0,
      })
    );
    coop.players.push(q);
  }
  q.connected = true;
  q.ready = coop.running || q.ready;
  q.peer = link.remote;
  q.input = coopBlankInput();
  q.inputAt = 0;
  q.forfeited = false;
  if (coop.running) coopPrepareMotion(q, true);
  link.accepted = true;
  link.pid = q.pid;
  clearTimeout(link.timeout);
  coopSend(link, { t: 'welcome', build: COOP_BUILD, pid: q.pid, code: coop.code, running: coop.running });
  if (coop.running) {
    q.invuln = Math.max(q.invuln, 3);
    coopRescale();
    coopSend(link, { t: 'start', epoch: coop.runEpoch });
    coopSend(link, coopSnapshot(true), false);
  }
  coopRoster();
  coopNotice(q.name + ' joined the show.');
}
export function coopRosterData() {
  return coop.players
    .filter((q) => q.connected)
    .sort((a, b) => /** @type {number} */ (a.pid) - /** @type {number} */ (b.pid))
    .map((q) => ({
      pid: q.pid,
      name: q.name,
      ready: !!q.ready,
      perk: cleanStartingPerk(q.perk),
      connected: true,
      lives: coopLife(q),
    }));
}
export function coopRoster() {
  if (coop.role === 'host') coopBroadcast({ t: 'lobby', players: coopRosterData(), running: coop.running });
  coopLobbyUI();
}
/**
 * @param {CoopLink} link
 * @param {CoopMessage} msg
 */
export function coopMessage(link, msg) {
  if (msg?.t === 'gclass') {
    if (coop.role === 'host' && coop.running && link?.accepted) {
      const q = coop.players.find((q) => q.pid === link.pid && q.connected);
      gChoiceAccept(q, msg.hero, msg.token);
    }
    return;
  }
  if (msg.t === 'hello') {
    coopHello(link, msg);
    return;
  }
  if (coop.role === 'host') {
    if (!link.accepted) return;
    const q = coop.players.find((q) => q.pid === link.pid);
    if (!q || !q.connected) return;
    if (msg.t === 'input') {
      if (!coop.running || !Number.isInteger(msg.seq) || msg.seq <= link.seq || msg.seq > 2147483647) return;
      if (!coopAcceptMotion(q, msg)) return;
      link.seq = msg.seq;
    } else if (msg.t === 'action') {
      if (!coop.running || world.state.mode !== 'play' || !Number.isInteger(msg.seq) || msg.seq <= link.action) return;
      link.action = msg.seq;
      if (msg.action === 'claimLife') {
        if (Number.isInteger(msg.outSerial)) coopClaimLife(msg.outSerial, q);
        return;
      }
      if (q.lives <= 0 || q.deadT > 0) return;
      {
        if (msg.action === 'briefing-skip') arcadeDismissRules();
        else if (msg.action === 'perk') usePerkAction(q);
        else if (msg.action === 'bomb') useNukeLocal(false, q);
        else if (msg.action === 'exitVehicle') leaveVehicleLocal(false, q);
        else if (msg.action === 'gauntletPotion') gPotion();
        else if (msg.action === 'tiltMagnet') tMagnet();
        else if (msg.action === 'robotronEMP') rEMP();
        else if (typeof msg.action === 'string' && msg.action.startsWith('experiment-')) xAction(msg.action.slice(11));
        else if (typeof msg.action === 'string' && msg.action.startsWith('halo-')) hAction(msg.action.slice(5), q);
      }
    } else if (msg.t === 'perk' && !coop.running && !coop.starting) {
      if (typeof msg.perk !== 'string' || !Object.hasOwn(STARTING_PERKS, msg.perk)) return;
      if (q.perk !== msg.perk) {
        q.perk = msg.perk;
        q.ready = false;
        coopRoster();
      }
    } else if (msg.t === 'ready' && !coop.running && !coop.starting && typeof msg.ready === 'boolean') {
      q.ready = msg.ready;
      coopRoster();
    } else if (msg.t === 'ping') coopSend(link, { t: 'pong', at: msg.at });
    else if (msg.t === 'bye') {
      q.forfeited = true;
      coopLinkClose(link);
    }
    return;
  }
  if (coop.role !== 'client' || link !== coop.hostLink) return;
  if (msg.t === 'reject') {
    const text = String(msg.text || 'Cannot join this room.').slice(0, 180);
    coopStatus(text, true);
    coopLinkClose(link, !coop.running);
    if (coop.running) coopWait('CONNECTION LOST', text + ' Retrying automatically, or leave to return to solo play.');
    else {
      $('coopConnect').hidden = false;
      $('coopRoom').hidden = true;
    }
    return;
  }
  if (msg.t === 'welcome') {
    if (msg.build !== COOP_BUILD || !Number.isInteger(msg.pid) || msg.pid < 1 || msg.pid > 3) return;
    link.accepted = true;
    clearTimeout(link.timeout);
    clearTimeout(/** @type {number | undefined} */ (coop.reconnectTimer));
    coop.reconnectTimer = null;
    coop.hostRetry = 0;
    coop.myId = msg.pid;
    coop.lastPacket = performance.now();
    $('coopRoomCode').textContent = coop.code;
    coopStatus('You are P' + (msg.pid + 1) + '. Choose your starting perk, then select Ready.');
    $('coopConnect').hidden = true;
    $('coopRoom').hidden = false;
  } else if (!link.accepted) return;
  else if (msg.t === 'lobby') {
    if (
      !Array.isArray(msg.players) ||
      msg.players.length > 4 ||
      msg.players.some((/** @type {any} */ q) => !Number.isInteger(q?.pid) || q.pid < 0 || q.pid > 3)
    )
      return;
    if (!msg.running) {
      coop.running = false;
      coop.players = msg.players.map((/** @type {any} */ q) => ({
        ...q,
        name: coopSafeName(q.name),
        perk: cleanStartingPerk(q.perk),
      }));
      setMode('lobby');
      coop.localMenu = null;
      audio.stopVoice();
      setOverlay('coopOverlay');
      $('coopWait').hidden = true;
    }
    coopLobbyUI();
  } else if (msg.t === 'start') {
    coopBeginClient(msg.epoch);
  } else if (msg.t === 'state') coopReceiveState(/** @type {CoopStateMessage} */ (msg));
  else if (msg.t === 'events') {
    if (Array.isArray(msg.events)) coopReceiveEvents(msg.events.slice(0, 128));
  } else if (msg.t === 'pong') {
    if (Number.isFinite(msg.at)) coop.ping = clamp(performance.now() - msg.at, 0, 3000);
  } else if (msg.t === 'shutdown') {
    coop.running = false;
    coop.remoteMode = 'lost';
    coopLinkClose(link, true);
    setMode('netwait');
    audio.stopVoice();
    audio.music(false);
    setOverlay(null);
    coopWait('HOST LEFT THE SHOW', 'The session has ended. Leave this game to host or join a new show.');
  }
}
/** @param {CoopLink} link */
export function coopDisconnected(link) {
  if (coop.role === 'host') {
    const q = coop.players.find((q) => q.pid === link.pid);
    if (q) {
      q.connected = false;
      q.input = coopBlankInput();
      q.inputAt = 0;
      if (q.vehicle) {
        world.abandonedRides.push({ ...q.vehicle, x: q.x, y: q.y, room: world.circuit.current });
        q.vehicle = null;
        q.r = 10;
      }
      coopNotice(q.name + ' disconnected.', 6);
      if (coop.running) coopRescale();
      else coop.players = coop.players.filter((q) => q.connected);
      coopRoster();
    }
  } else if (coop.role === 'client') {
    coop.lastPacket = 0;
    coop.remoteMode = 'lost';
    clearInputs();
    setMode(coop.running ? 'netwait' : 'lobby');
    audio.stopVoice();
    audio.music(false);
    if (coop.running)
      coopWait('CONNECTION LOST', 'Trying to reconnect. Keep this page open, or leave to return to solo play.');
    else coopStatus('Connection lost. Check the room code and relay settings.', true);
    coopRetryHost();
  }
}
export function coopRescale() {
  const scale = coopHealthScale();
  for (const e of world.boss ? [...world.enemies, world.boss] : world.enemies) {
    if (e.dead || e.claimable) continue;
    const base = e.baseHp || e.maxHp / (e.hpScale || coop.health || 1),
      ratio = clamp(e.hp / e.maxHp, 0, 1);
    e.baseHp = base;
    e.maxHp = base * scale;
    e.hp = e.maxHp * ratio;
    e.hpScale = scale;
  }
  coop.health = scale;
}
export function coopLobbyUI() {
  const connected = coop.players.filter((q) => q.connected);
  $('coopSeats').innerHTML = [0, 1, 2, 3]
    .map((id) => {
      const q = connected.find((q) => q.pid === id);
      return q
        ? '<div class="coop-seat" style="--player-color:' +
            COOP_COLORS[id] +
            '"><i></i><b>P' +
            (id + 1) +
            '</b><span>' +
            escapeHTML(q.name) +
            '<em class="coop-seat-perk">' +
            cleanStartingPerk(q.perk) +
            ' / ' +
            STARTING_PERKS[cleanStartingPerk(q.perk)].name +
            '</em></span><small>' +
            (id === 0 ? 'HOST' : q.ready ? 'READY' : 'NOT READY') +
            '</small></div>'
        : '<div class="coop-seat empty"><i></i>P' + (id + 1) + '<small>OPEN SLOT</small></div>';
    })
    .join('');
  $('coopConnect').hidden = connected.length > 0;
  $('coopRoom').hidden = connected.length === 0;
  $('coopRoomCode').textContent = coop.code;
  $('coopStart').hidden = coop.role !== 'host';
  $('coopReady').hidden = coop.role !== 'client';
  const me = connected.find((q) => q.pid === coop.myId);
  $('coopPerk').value = cleanStartingPerk(me?.perk);
  $('coopPerk').disabled = !me || coop.running || coop.starting;
  $('coopPerkHint').textContent =
    STARTING_PERKS[cleanStartingPerk(me?.perk)].hint +
    ' Themed rooms disable starting perks; earned sponsor stats stay.';
  $('coopReady').textContent = me?.ready ? 'READY / CLICK TO CANCEL' : 'READY';
  $('coopStart').disabled = connected.length < 2 || connected.some((q) => !q.ready);
  $('coopStart').textContent = 'START / ' + connected.length + ' PLAYERS';
  $('coopRule').textContent =
    coop.role === 'host'
      ? 'Choose your perk and wait for every friend to select Ready.'
      : 'Choose your perk, then Ready. Changing your perk cancels Ready.';
  $('coopBack').textContent = connected.length ? 'LEAVE' : 'BACK';
  routeLobbySync();
  menuLobbySync();
}
/** @param {string} perk */
export function coopChoosePerk(perk) {
  if (coop.running || coop.starting || typeof perk !== 'string' || !Object.hasOwn(STARTING_PERKS, perk)) return false;
  const me = coop.players.find((q) => q.pid === coop.myId && q.connected);
  if (!me) return false;
  if (coop.role === 'host') {
    me.perk = perk;
    coopRoster();
    return true;
  }
  if (coop.role === 'client') return coopSend(coop.hostLink, { t: 'perk', perk });
  return false;
}
export function coopOpen() {
  if (coop.running) return;
  setMode('lobby');
  clearInputs();
  audio.stopVoice();
  setOverlay('coopOverlay');
  $('coopWait').hidden = true;
  coopLobbyUI();
  $('coopName').focus({ preventScroll: true });
}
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
/**
 * @param {string} title
 * @param {string} text
 */
export function coopWait(title, text) {
  $('coopWaitTitle').textContent = title;
  $('coopWaitText').textContent = text;
  $('coopWait').hidden = false;
}
/** @param {string} action */
export function coopAction(action) {
  if (coop.role === 'client' && coop.running && world.state.mode === 'play')
    return coopSend(coop.hostLink, { t: 'action', seq: ++coop.actionSeq, action });
  return false;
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
        // prettier-ignore
        (q) =>
          '<span style="--player-color:' +
          COOP_COLORS[/** @type {number} */ (q.pid)] +
          '"><b>P' +
          (/** @type {number} */ (q.pid) + 1) +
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
/**
 * @param {Player} q
 * @returns {number | null} the side of the exit the player is at
 */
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
/**
 * Connection settings a page can preset before the game loads (window.BMBP_NETWORK_DEFAULTS).
 * @typedef {{ signal?: unknown, relay?: unknown }} NetworkDefaults
 */
export function coopSetupUI() {
  const defaults = /** @type {Window & { BMBP_NETWORK_DEFAULTS?: NetworkDefaults }} */ (window).BMBP_NETWORK_DEFAULTS;
  if (defaults && typeof defaults.signal === 'string') {
    $('coopSignal').value = defaults.signal;
    $('coopPrivateRelay').checked = !!defaults.relay;
  }
  try {
    $('coopName').value = localStorage.getItem(STORAGE.coopName) || 'Contestant';
  } catch {
    $('coopName').value = 'Contestant';
  }
  $('coopOpen').onclick = coopOpen;
  $('coopHost').onclick = () => {
    audio.init();
    coopStartConnection('host');
  };
  $('coopJoin').onclick = () => {
    audio.init();
    coopStartConnection('client');
  };
  $('coopBack').onclick = coopBack;
  $('coopLeave').onclick = () => coopDisconnect(true);
  $('coopLeaveGame').onclick = () => coopDisconnect(true);
  $('coopWaitLeave').onclick = () => coopDisconnect(true);
  $('coopPerk').onchange = (/** @type {Event & { target: HTMLSelectElement }} */ e) => {
    if (!coopChoosePerk(e.target.value)) coopLobbyUI();
  };
  $('coopStart').onclick = coopStartMatch;
  $('coopReady').onclick = () => {
    const q = coop.players.find((q) => q.pid === coop.myId);
    if (q) coopSend(coop.hostLink, { t: 'ready', ready: !q.ready });
  };
  $('coopCode').oninput = (/** @type {Event & { target: HTMLInputElement }} */ e) => {
    e.target.value = coopCode(e.target.value);
  };
  $('coopCopy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(coop.code);
      coopStatus('Room code copied. Send it to your friends.');
    } catch {
      coopStatus('Room code: ' + coop.code + '. Select and copy the code.');
    }
  };
  setInterval(coopWireTick, 50);
  window.addEventListener('pagehide', () => {
    coopFarewell();
  });
}
