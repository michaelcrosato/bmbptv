import { STEP } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { xAction } from '../rooms/experiment/room.js';
import { gPotion } from '../rooms/gauntlet/player.js';
import { gChoiceAccept } from '../rooms/gauntlet/room.js';
import { hAction } from '../rooms/halo/room.js';
import { rEMP } from '../rooms/robotron/room.js';
import { tMagnet } from '../rooms/tilt/player.js';
import { tLocal } from '../rooms/tilt/render.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { COOP_BUILD, COOP_COLORS, clamp, coop } from './010-core.js';
import { setMode, world } from './018-state.js';
import { audio } from './020-audio.js';
import { cleanStartingPerk, startingPerksEnabled } from './040-weapons-perks.js';
import { clearInputs, setOverlay } from './080-camera-combat-a.js';
import { useNukeLocal, usePerkAction } from './085-camera-combat-b.js';
import { arcadeDismissRules, arcadeInputBlocked } from './110-secrets-arcade-stage.js';
import { escapeHTML } from './180-circuit-travel.js';
import { leaveVehicleLocal } from './190-combat-systems.js';
import { stepPlayerMovement } from './200-player-enemies.js';
import { coopBlankInput, coopClaimLife, coopHealthScale, coopLife } from './240-coop-base.js';
import { coopAuthoritativePosition, coopBeginClient, coopSnapshot } from './260-coop-net-2.js';
import { coopPredict, coopReceiveEvents, coopReceiveState, coopWait } from './265-coop-net-b.js';
import { routeLobbySync } from './480-view-route.js';
import { menuLobbySync } from './530-contestant-pass-1.js';
// Input commands describe one fixed simulation step, never a client-supplied position or duration.
// Resending the unacknowledged window repairs loss/reordering on the unreliable channel.
export const COOP_INPUT_WINDOW = 120;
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
export function coopResetPrediction(epoch = null, ack = 0) {
  coop.prediction = { epoch, seq: ack, ack, pending: [], accumulator: 0, previous: null };
  coop.visualError = { x: 0, y: 0 };
}
export function coopRenderPosition(q) {
  if (coop.running && coop.role === 'client' && !coop.rendering && q?.pid === coop.myId) {
    const e = coop.visualError || { x: 0, y: 0 },
      prediction = coop.prediction,
      previous = prediction?.epoch === q.motionEpoch && prediction.previous;
    const blend = clamp((prediction?.accumulator || 0) / STEP, 0, 1);
    return {
      x: (previous ? previous.x + (q.x - previous.x) * blend : q.x) + e.x,
      y: (previous ? previous.y + (q.y - previous.y) * blend : q.y) + e.y,
    };
  }
  return { x: q.x, y: q.y };
}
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
export function coopPredictionWorld(fn) {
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
export function coopSafeName(value) {
  return (
    String(value || 'Contestant')
      .replace(/[\x00-\x1f<>]/g, '')
      .trim()
      .slice(0, 16) || 'Contestant'
  );
}
export function coopRandom(n = 8) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
export function coopCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}
export function coopStatus(text, error = false) {
  $('coopStatus').textContent = text;
  $('coopStatus').classList.toggle('error', error);
}
export function coopNotice(text, seconds = 4) {
  coop.notice = text;
  coop.noticeUntil = performance.now() + seconds * 1000;
}
export const coopEncoder = new TextEncoder();
export function coopByteLength(str) {
  return coopEncoder.encode(str).byteLength;
}
export function coopSend(link, message, fast = false, bytes) {
  const dc = fast && link?.fast?.readyState === 'open' ? link.fast : link?.control;
  if (!dc || dc.readyState !== 'open' || dc.bufferedAmount > (fast ? 100000 : 350000)) return false;
  try {
    const str = typeof message === 'string' ? message : JSON.stringify(message);
    if (str.length > 65000) return false;
    bytes ??= coopByteLength(str);
    if (bytes > 65000) return false;
    dc.send(str);
    coop.stats.sent += bytes;
    return true;
  } catch {
    return false;
  }
}
export function coopBroadcast(message, fast = false, bytes = null) {
  const str = typeof message === 'string' ? message : JSON.stringify(message);
  bytes ??= coopByteLength(str);
  for (const link of coop.links.values()) if (link.accepted) coopSend(link, str, fast, bytes);
}
export function coopEvent(type, data) {
  if (coop.role === 'host' && coop.running) {
    coop.events.push({ id: ++coop.eventSerial, type, ...data });
    if (coop.events.length > 128) coop.events.shift();
  }
}
export function coopReadOptions() {
  const url = new URL($('coopSignal').value.trim() || 'wss://0.peerjs.com/peerjs');
  if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password)
    throw Error('Use a ws:// or wss:// signaling address.');
  if (location.protocol === 'https:' && url.protocol !== 'wss:')
    throw Error('An HTTPS page needs a secure wss:// signaling server.');
  const ice = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }],
    turn = $('coopTurn').value.trim();
  if (turn) {
    if (!/^turns?:[^\s]+$/i.test(turn)) throw Error('Enter a valid turn: or turns: relay address.');
    ice.push({ urls: turn, username: $('coopTurnUser').value.trim(), credential: $('coopTurnPass').value });
  }
  if ($('coopRelayOnly').checked && !turn) throw Error('Enter a TURN relay before you enable relay-only mode.');
  const relay = $('coopPrivateRelay').checked;
  if (relay && url.hostname.endsWith('peerjs.com'))
    throw Error('Private relay mode needs your own server, not the public PeerJS service.');
  return { relay, signal: url.href, iceServers: ice, iceTransportPolicy: $('coopRelayOnly').checked ? 'relay' : 'all' };
}
export function coopSignal(type, dst, payload) {
  if (coop.ws?.readyState === 1) coop.ws.send(JSON.stringify({ type, dst, payload }));
}
export function coopLinkClose(link, quiet = false) {
  if (!link || link.closed) return;
  link.closed = true;
  clearTimeout(link.timeout);
  try {
    link.control?.close();
    link.fast?.close();
    link.pc?.close();
  } catch {}
  if (coop.links.get(link.remote) === link) coop.links.delete(link.remote);
  if (coop.hostLink === link) coop.hostLink = null;
  if (!quiet && !coop.closing) coopDisconnected(link);
}
export function coopLinkActive(link) {
  return !coop.closing && !link.closed && coop.links.get(link.remote) === link;
}
export function coopRetrySignal() {
  if (coop.role === 'solo' || coop.closing || coop.signalReconnectTimer !== null) return;
  const session = coop.session,
    delay = Math.min(14000, 3500 * 2 ** Math.min(coop.signalRetry++, 2));
  coop.signalReconnectTimer = setTimeout(async () => {
    coop.signalReconnectTimer = null;
    if (coop.session !== session || coop.role === 'solo') return;
    try {
      await coopSocket(coop.peerId);
    } catch {
      if (coop.session !== session || coop.role === 'solo') return;
      coopStatus('Connection service offline. Retrying automatically…', true);
      coopRetrySignal();
    }
  }, delay);
}
export function coopRetryHost(delay) {
  if (
    coop.role !== 'client' ||
    !coop.running ||
    coop.closing ||
    coop.hostLink?.accepted ||
    coop.reconnectTimer !== null
  )
    return;
  const session = coop.session;
  coop.reconnectTimer = setTimeout(
    async () => {
      coop.reconnectTimer = null;
      if (coop.session !== session || coop.role !== 'client' || !coop.running) return;
      if (!coop.signalReady) {
        coopRetryHost();
        return;
      }
      if (coop.hostLink && !coop.hostLink.closed) return;
      try {
        await coopConnectHost();
      } catch {
        if (coop.session !== session || coop.role !== 'client' || !coop.running) return;
        if (coop.hostLink) coopLinkClose(coop.hostLink);
        else coopRetryHost();
      }
    },
    delay ?? Math.min(10000, 2000 * 2 ** Math.min(coop.hostRetry++, 3)),
  );
}
export function coopLinkTimeout(link, text) {
  if (!coopLinkActive(link) || link.accepted) return;
  coopLinkClose(link);
  coopStatus(text, true);
  if (coop.role === 'client' && coop.running)
    coopWait('CONNECTION LOST', text + ' Retrying automatically, or leave to return to solo play.');
}
export function coopSocket(id) {
  coop.cancelSocket?.();
  return new Promise((resolve, reject) => {
    const session = coop.session;
    const options = coop.options,
      url = new URL(options.signal);
    url.searchParams.set('key', 'peerjs');
    url.searchParams.set('id', id);
    url.searchParams.set('token', coop.signalToken);
    url.searchParams.set('version', '1.5.5');
    const ws = new WebSocket(url.href);
    coop.ws = ws;
    let settled = false,
      timeout;
    const current = () => coop.session === session && coop.ws === ws && !coop.closing;
    const cancel = (reason = 'Connection canceled.') => {
      clearTimeout(timeout);
      ws.onmessage = ws.onerror = ws.onclose = null;
      if (coop.ws === ws) coop.ws = null;
      if (coop.cancelSocket === cancel) coop.cancelSocket = null;
      if (!settled) {
        settled = true;
        reject(Error(reason));
      }
      try {
        ws.close();
      } catch {}
    };
    const fail = (text) => {
      if (!settled) {
        settled = true;
        reject(Error(text));
        cancel();
      }
    };
    coop.cancelSocket = cancel;
    timeout = setTimeout(
      () => fail('The signaling service did not respond. Check the connection settings or use a private server.'),
      14000,
    );
    ws.onmessage = async (event) => {
      if (!current() || typeof event.data !== 'string' || event.data.length > 100000) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!message || typeof message !== 'object') return;
      if (message.type === 'OPEN') {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          coop.signalReady = true;
          coop.signalRetry = 0;
          if (coop.running && coop.role === 'client') {
            if (coop.options.relay) for (const link of [...coop.links.values()]) coopLinkClose(link, true);
            clearTimeout(coop.reconnectTimer);
            coop.reconnectTimer = null;
            coopRetryHost(50);
          }
          resolve();
        }
        return;
      }
      if (message.type === 'ID-TAKEN' || message.type === 'ERROR') {
        fail(
          message.type === 'ID-TAKEN'
            ? 'This room code is in use. Host a new show.'
            : 'The signaling server rejected the connection.',
        );
        return;
      }
      if (message.type === 'EXPIRE') {
        if (coop.role === 'client' && !coop.running)
          coopStatus('Room not found. Check the code and keep the host lobby open.', true);
        return;
      }
      try {
        await coopSignalMessage(message);
      } catch (err) {
        console.warn('Co-op handshake:', err.message);
      }
    };
    ws.onerror = () =>
      fail('Cannot reach the signaling service. Check the internet connection or use a private server.');
    ws.onclose = () => {
      const active = current(),
        ready = settled;
      cancel('The signaling connection closed before the room was ready.');
      if (!active) return;
      coop.signalReady = false;
      if (coop.options.relay) {
        for (const link of [...coop.links.values()]) coopLinkClose(link);
      }
      if (ready && coop.role !== 'solo') {
        coopNotice(
          coop.options.relay
            ? 'Private relay offline. Trying to reconnect.'
            : 'Connection service offline. Existing player links can continue.',
          6,
        );
        coopRetrySignal();
      }
    };
  });
}
export function coopRelayLink(remote) {
  if (coop.links.has(remote)) return coop.links.get(remote);
  const link = {
    remote,
    id: 'relay-' + remote,
    pc: null,
    control: null,
    fast: null,
    accepted: false,
    closed: false,
    pid: null,
    lastHeard: performance.now(),
    seq: -1,
    action: -1,
    count: 0,
    countAt: performance.now(),
  };
  const channel = (label) => ({
    label,
    readyState: 'open',
    get bufferedAmount() {
      return coop.ws?.bufferedAmount || 0;
    },
    send(str) {
      if (coop.ws?.readyState !== 1) throw Error('Relay disconnected');
      coopSignal('RELAY', remote, JSON.parse(str));
    },
    close() {
      this.readyState = 'closed';
    },
  });
  coop.links.set(remote, link);
  coopBindChannel(link, channel('bmbp-control'));
  coopBindChannel(link, channel('bmbp-state'));
  link.timeout = setTimeout(
    () => coopLinkTimeout(link, 'No relay response. Check that the private server and the host room are open.'),
    18000,
  );
  return link;
}
export function coopNewLink(remote, id, offerer) {
  if (coop.links.has(remote)) coopLinkClose(coop.links.get(remote), true);
  const pc = new RTCPeerConnection({
    iceServers: coop.options.iceServers,
    iceTransportPolicy: coop.options.iceTransportPolicy,
  });
  const link = {
    remote,
    id,
    pc,
    control: null,
    fast: null,
    accepted: false,
    closed: false,
    pid: null,
    lastHeard: performance.now(),
    seq: -1,
    action: -1,
    candidates: [],
    count: 0,
    countAt: performance.now(),
  };
  coop.links.set(remote, link);
  pc.onicecandidate = (e) => {
    if (e.candidate && coopLinkActive(link))
      coopSignal('CANDIDATE', remote, { connectionId: id, type: 'data', candidate: e.candidate.toJSON() });
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') coopLinkClose(link);
  };
  pc.ondatachannel = (e) => {
    if (coopLinkActive(link)) coopBindChannel(link, e.channel);
    else e.channel.close();
  };
  link.timeout = setTimeout(
    () => coopLinkTimeout(link, 'No direct connection. Both players may need a TURN relay. See Connection settings.'),
    23000,
  );
  if (offerer) {
    coopBindChannel(link, pc.createDataChannel('bmbp-control', { ordered: true }));
    coopBindChannel(link, pc.createDataChannel('bmbp-state', { ordered: false, maxRetransmits: 0 }));
  }
  return link;
}
export function coopBindChannel(link, dc) {
  if (dc.label === 'bmbp-control') link.control = dc;
  else if (dc.label === 'bmbp-state') link.fast = dc;
  else {
    dc.close();
    return;
  }
  dc.onmessage = (e) => {
    if (typeof e.data !== 'string' || e.data.length > 65000 || link.closed) return;
    const now = performance.now();
    if (now - link.countAt > 1000) {
      link.count = 0;
      link.countAt = now;
    }
    if (++link.count > 240) return;
    const bytes = coopByteLength(e.data);
    if (bytes > 65000) return;
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
    link.lastHeard = now;
    coop.stats.received += bytes;
    try {
      coopMessage(link, msg);
    } catch (error) {
      console.warn('Invalid co-op packet:', error.message);
    }
  };
  if (dc.label === 'bmbp-control') {
    dc.onopen = () => {
      if (coop.role === 'client' && coopLinkActive(link)) {
        coop.hostLink = link;
        coopSend(link, { t: 'hello', build: COOP_BUILD, name: coopSafeName($('coopName').value), token: coop.token });
        coopStatus('Connected. Waiting for the host to accept the player.');
      }
    };
    dc.onclose = () => coopLinkClose(link);
  }
}
export async function coopConnectHost() {
  if (coop.role !== 'client' || !coop.signalReady) return;
  const remote = 'bmbp5-' + coop.code;
  if (coop.options.relay) {
    const link = coopRelayLink(remote);
    coop.hostLink = link;
    link.control.onopen();
    return;
  }
  const link = coopNewLink(remote, 'dc_' + coopRandom(12), true);
  coop.hostLink = link;
  const offer = await link.pc.createOffer();
  if (!coopLinkActive(link)) return;
  await link.pc.setLocalDescription(offer);
  if (!coopLinkActive(link)) return;
  coopSignal('OFFER', remote, {
    sdp: offer,
    type: 'data',
    connectionId: link.id,
    label: 'bmbp-control',
    metadata: { game: COOP_BUILD },
    reliable: true,
    serialization: 'raw',
  });
}
export async function coopSignalMessage(msg) {
  if (msg.type === 'RELAY' && coop.options?.relay) {
    if (typeof msg.src !== 'string' || msg.src.length > 100 || !msg.payload || typeof msg.payload !== 'object') return;
    let link = coop.links.get(msg.src);
    if (!link) {
      if (coop.role !== 'host' || msg.payload.t !== 'hello' || coop.links.size >= 8) return;
      link = coopRelayLink(msg.src);
    }
    link.control.onmessage({ data: JSON.stringify(msg.payload) });
    return;
  }
  if (!['OFFER', 'ANSWER', 'CANDIDATE'].includes(msg.type) || typeof msg.src !== 'string' || msg.src.length > 100)
    return;
  const payload = msg.payload;
  if (!payload || typeof payload.connectionId !== 'string' || payload.connectionId.length > 80) return;
  let link = coop.links.get(msg.src);
  if (msg.type === 'OFFER') {
    if (coop.role !== 'host' || payload.metadata?.game !== COOP_BUILD || coop.links.size >= 8) return;
    link = coopNewLink(msg.src, payload.connectionId, false);
    await link.pc.setRemoteDescription(payload.sdp);
    if (!coopLinkActive(link)) return;
    const early = [...(coop.pendingICE.get(link.id) || []), ...link.candidates.splice(0)];
    coop.pendingICE.delete(link.id);
    for (const candidate of early)
      try {
        await link.pc.addIceCandidate(candidate);
      } catch {}
    if (!coopLinkActive(link)) return;
    const answer = await link.pc.createAnswer();
    if (!coopLinkActive(link)) return;
    await link.pc.setLocalDescription(answer);
    if (!coopLinkActive(link)) return;
    coopSignal('ANSWER', msg.src, { sdp: answer, type: 'data', connectionId: link.id });
  } else if (msg.type === 'ANSWER') {
    if (!link || link.id !== payload.connectionId || coop.role !== 'client') return;
    await link.pc.setRemoteDescription(payload.sdp);
    if (!coopLinkActive(link)) return;
    for (const c of link.candidates)
      try {
        await link.pc.addIceCandidate(c);
      } catch {}
    link.candidates = [];
  } else {
    if (
      !payload.candidate ||
      typeof payload.candidate.candidate !== 'string' ||
      payload.candidate.candidate.length > 2500
    )
      return;
    if (!link) {
      if (coop.pendingICE.size > 8) return;
      const q = coop.pendingICE.get(payload.connectionId) || [];
      if (q.length < 32) q.push(payload.candidate);
      coop.pendingICE.set(payload.connectionId, q);
      return;
    }
    if (link.id !== payload.connectionId) return;
    if (link.pc.remoteDescription) await link.pc.addIceCandidate(payload.candidate);
    else if (link.candidates.length < 32) link.candidates.push(payload.candidate);
  }
}
export function coopReject(link, text) {
  coopSend(link, { t: 'reject', text });
  setTimeout(() => coopLinkClose(link, true), 150);
}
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
    q = {
      pid,
      name: coopSafeName(msg.name),
      token: msg.token,
      connected: true,
      ready: false,
      perk: 'A',
      lives: 3,
      nukes: 0,
      nukeCD: 0,
    };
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
    .sort((a, b) => a.pid - b.pid)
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
    clearTimeout(coop.reconnectTimer);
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
      msg.players.some((q) => !Number.isInteger(q?.pid) || q.pid < 0 || q.pid > 3)
    )
      return;
    if (!msg.running) {
      coop.running = false;
      coop.players = msg.players.map((q) => ({ ...q, name: coopSafeName(q.name), perk: cleanStartingPerk(q.perk) }));
      setMode('lobby');
      coop.localMenu = null;
      audio.stopVoice();
      setOverlay('coopOverlay');
      $('coopWait').hidden = true;
    }
    coopLobbyUI();
  } else if (msg.t === 'start') {
    coopBeginClient(msg.epoch);
  } else if (msg.t === 'state') coopReceiveState(msg);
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
