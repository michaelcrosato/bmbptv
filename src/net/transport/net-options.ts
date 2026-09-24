// Connection settings from the lobby's advanced panel, checked into the options a transport needs. Every problem
// comes back as one sentence for the player (never the browser's own exception text).

import type {IceServer, NetSettings, PeerOptions} from '../net-types.ts';

export const DEFAULT_SIGNAL = 'wss://0.peerjs.com/peerjs';
export const STUN_SERVERS = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];

export type OptionsResult = {ok: true; options: PeerOptions} | {ok: false; error: string};

export const OPTION_ERRORS = {
  protocol: 'Use a ws:// or wss:// signaling address.',
  secure: 'An HTTPS page needs a secure wss:// signaling server.',
  turn: 'Enter a valid turn: or turns: relay address.',
  turnOnly: 'Enter a TURN relay before you enable relay-only mode.',
  publicRelay: 'Private relay mode needs your own server, not the public PeerJS service.',
  noRtc: 'This browser needs private relay mode for online play. Solo play is still available.',
} as const;

// The settings a hosting page preset (window.BMBP_NETWORK_DEFAULTS = {signal, relay}), else the defaults.
export function presetSettings(page: unknown = globalThis): NetSettings {
  const preset = (page as {BMBP_NETWORK_DEFAULTS?: {signal?: unknown; relay?: unknown}}).BMBP_NETWORK_DEFAULTS;
  return {signal: typeof preset?.signal === 'string' ? preset.signal.slice(0, 300) : '', relay: preset?.relay === true,
    turn: '', turnUser: '', turnPass: '', turnOnly: false};
}

// pageProtocol: 'https:' or 'http:'; rtc: whether the browser has RTCPeerConnection.
export function readOptions(s: NetSettings, pageProtocol: string, rtc: boolean): OptionsResult {
  const signal = s.signal.trim() || DEFAULT_SIGNAL;
  if (/^local:?$/i.test(signal)) {
    return {ok: true, options: {kind: 'tabs', signal: 'local:', relay: false, iceServers: [],
      iceTransportPolicy: 'all'}};
  }
  let url: URL;
  try { url = new URL(signal); } catch { return {ok: false, error: OPTION_ERRORS.protocol}; }
  if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password) {
    return {ok: false, error: OPTION_ERRORS.protocol};
  }
  if (pageProtocol === 'https:' && url.protocol !== 'wss:') return {ok: false, error: OPTION_ERRORS.secure};
  const iceServers: IceServer[] = [{urls: STUN_SERVERS}], turn = s.turn.trim();
  if (turn) {
    if (!/^turns?:[^\s]+$/i.test(turn)) return {ok: false, error: OPTION_ERRORS.turn};
    iceServers.push({urls: turn, username: s.turnUser.trim(), credential: s.turnPass});
  }
  if (s.turnOnly && !turn) return {ok: false, error: OPTION_ERRORS.turnOnly};
  if (s.relay && url.hostname.endsWith('peerjs.com')) return {ok: false, error: OPTION_ERRORS.publicRelay};
  if (!rtc && !s.relay) return {ok: false, error: OPTION_ERRORS.noRtc};
  return {ok: true, options: {kind: 'peer', signal: url.href, relay: s.relay, iceServers,
    iceTransportPolicy: s.turnOnly ? 'relay' : 'all'}};
}
