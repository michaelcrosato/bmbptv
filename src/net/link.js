import { $ } from '../core/dom.js';
import { coopDisconnected, coopMessage, coopWait } from './session.js';
import { COOP_BUILD, coop } from './state.js';
/** @typedef {import('./state.js').CoopLink} CoopLink */
/** @typedef {import('./state.js').CoopOptions} CoopOptions */
/** @typedef {Record<string, any>} CoopMessage A parsed packet: a JSON object whose fields are checked where they are read. */
/**
 * A message channel of a link: an RTCDataChannel, or coopRelayLink's stand-in that sends through the signaling
 * socket. The relay code calls the handlers directly with plain objects, so they are loosely typed.
 * @typedef {object} CoopChannel
 * @property {string} label
 * @property {string} readyState
 * @property {number} bufferedAmount
 * @property {(data: string) => void} send
 * @property {() => void} close
 * @property {any} [onmessage]
 * @property {any} [onopen]
 * @property {any} [onclose]
 */
/**
 * A link as coopRelayLink and coopNewLink build it (coop.links and coop.hostLink hold it as the looser CoopLink).
 * @typedef {object} CoopLinkFields
 * @property {string} remote the other browser's signaling id
 * @property {string} id
 * @property {CoopChannel | null} control reliable, ordered messages
 * @property {CoopChannel | null} fast unordered state and input updates
 * @property {boolean} accepted
 * @property {boolean} closed
 * @property {number | null} pid the player on the other end, once the host accepts them
 * @property {number} lastHeard
 * @property {number} seq last input packet number
 * @property {number} action last action packet number
 * @property {number} count packets this second (flood limit)
 * @property {number} countAt
 * @property {number} [timeout] the connection deadline
 */
/** @typedef {CoopLinkFields & { pc: null }} CoopRelayLink A link through the private relay server (coopRelayLink). */
/**
 * A WebRTC link (coopNewLink), with ICE candidates that arrived before its remote description.
 * @typedef {CoopLinkFields & { pc: RTCPeerConnection, candidates: RTCIceCandidateInit[] }} CoopPeerLink
 */
/** @param {unknown} value */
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
/** @param {unknown} value */
export function coopCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}
/**
 * @param {string} text
 * @param {boolean} [error]
 */
export function coopStatus(text, error = false) {
  $('coopStatus').textContent = text;
  $('coopStatus').classList.toggle('error', error);
}
/**
 * @param {string} text
 * @param {number} [seconds]
 */
export function coopNotice(text, seconds = 4) {
  coop.notice = text;
  coop.noticeUntil = performance.now() + seconds * 1000;
}
export const coopEncoder = new TextEncoder();
/** @param {string} str */
export function coopByteLength(str) {
  return coopEncoder.encode(str).byteLength;
}
/**
 * @param {CoopLink | null | undefined} link
 * @param {CoopMessage | string} message
 * @param {boolean} [fast] on the unordered channel
 * @param {number | null} [bytes] the message's size, when the caller already knows it
 * @returns {boolean}
 */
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
/**
 * @param {CoopMessage | string} message
 * @param {boolean} [fast]
 * @param {number | null} [bytes]
 */
export function coopBroadcast(message, fast = false, bytes = null) {
  const str = typeof message === 'string' ? message : JSON.stringify(message);
  bytes ??= coopByteLength(str);
  for (const link of coop.links.values()) if (link.accepted) coopSend(link, str, fast, bytes);
}
/**
 * @param {string} type
 * @param {Record<string, any>} data
 */
export function coopEvent(type, data) {
  if (coop.role === 'host' && coop.running) {
    coop.events.push({ id: ++coop.eventSerial, type, ...data });
    if (coop.events.length > 128) coop.events.shift();
  }
}
/** @returns {CoopOptions} */
export function coopReadOptions() {
  const url = new URL($('coopSignal').value.trim() || 'wss://0.peerjs.com/peerjs');
  if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password)
    throw Error('Use a ws:// or wss:// signaling address.');
  if (location.protocol === 'https:' && url.protocol !== 'wss:')
    throw Error('An HTTPS page needs a secure wss:// signaling server.');
  const ice = /** @type {RTCIceServer[]} */ ([
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
    ]),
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
/**
 * @param {string} type
 * @param {string} dst
 * @param {unknown} payload
 */
export function coopSignal(type, dst, payload) {
  if (coop.ws?.readyState === 1) coop.ws.send(JSON.stringify({ type, dst, payload }));
}
/**
 * @param {CoopLink | null | undefined} link
 * @param {boolean} [quiet]
 */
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
/** @param {CoopLink} link */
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
/** @param {number} [delay] */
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
/**
 * @param {CoopLink} link
 * @param {string} text
 */
export function coopLinkTimeout(link, text) {
  if (!coopLinkActive(link) || link.accepted) return;
  coopLinkClose(link);
  coopStatus(text, true);
  if (coop.role === 'client' && coop.running)
    coopWait('CONNECTION LOST', text + ' Retrying automatically, or leave to return to solo play.');
}
/**
 * @param {string} id
 * @returns {Promise<void>}
 */
export function coopSocket(id) {
  coop.cancelSocket?.();
  return new Promise((resolve, reject) => {
    const session = coop.session;
    const options = /** @type {CoopOptions} */ (coop.options),
      url = new URL(options.signal);
    url.searchParams.set('key', 'peerjs');
    url.searchParams.set('id', id);
    url.searchParams.set('token', coop.signalToken);
    url.searchParams.set('version', '1.5.5');
    const ws = new WebSocket(url.href);
    coop.ws = ws;
    let settled = false,
      /** @type {number | undefined} */ timeout;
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
    /** @param {string} text */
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
            if (/** @type {CoopOptions} */ (coop.options).relay)
              for (const link of [...coop.links.values()]) coopLinkClose(link, true);
            clearTimeout(/** @type {number | undefined} */ (coop.reconnectTimer));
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
        console.warn('Co-op handshake:', /** @type {Error} */ (err).message);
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
      if (/** @type {CoopOptions} */ (coop.options).relay) {
        for (const link of [...coop.links.values()]) coopLinkClose(link);
      }
      if (ready && coop.role !== 'solo') {
        coopNotice(
          /** @type {CoopOptions} */ (coop.options).relay
            ? 'Private relay offline. Trying to reconnect.'
            : 'Connection service offline. Existing player links can continue.',
          6,
        );
        coopRetrySignal();
      }
    };
  });
}
/**
 * @param {string} remote
 * @returns {CoopRelayLink}
 */
export function coopRelayLink(remote) {
  if (coop.links.has(remote)) return coop.links.get(remote);
  /** @type {CoopRelayLink} */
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
  /**
   * @param {string} label
   * @returns {CoopChannel}
   */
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
/**
 * @param {string} remote
 * @param {string} id
 * @param {boolean} offerer
 * @returns {CoopPeerLink}
 */
export function coopNewLink(remote, id, offerer) {
  if (coop.links.has(remote)) coopLinkClose(coop.links.get(remote), true);
  const pc = new RTCPeerConnection({
    iceServers: /** @type {CoopOptions} */ (coop.options).iceServers,
    iceTransportPolicy: /** @type {CoopOptions} */ (coop.options).iceTransportPolicy,
  });
  /** @type {CoopPeerLink} */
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
/**
 * @param {CoopLink} link
 * @param {CoopChannel} dc
 */
export function coopBindChannel(link, dc) {
  if (dc.label === 'bmbp-control') link.control = dc;
  else if (dc.label === 'bmbp-state') link.fast = dc;
  else {
    dc.close();
    return;
  }
  dc.onmessage = (/** @type {{ data: unknown }} */ e) => {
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
      console.warn('Invalid co-op packet:', /** @type {Error} */ (error).message);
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
  if (/** @type {CoopOptions} */ (coop.options).relay) {
    const link = coopRelayLink(remote);
    coop.hostLink = link;
    /** @type {CoopChannel} */ (link.control).onopen();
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
/** @param {CoopMessage} msg */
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
