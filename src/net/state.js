/** @typedef {import('./session.js').CoopRemoteMotion} CoopRemoteMotion */
// Online co-op uses native WebRTC data channels. No library or game asset download.
// PeerServer-compatible signaling is used only to set up the peer connections.
export const COOP_BUILD = 'bmbp-online-27-movement-replay';
export const COOP_COLORS = ['#6ef1d2', '#ff91ba', '#9fbdff', '#ffd766'];
/** @typedef {{ accepted: boolean, closed: boolean, [field: string]: any }} CoopLink A connection to another player (250-coop-net-1.js). */
/** @typedef {{ relay: boolean, signal: string, iceServers: RTCIceServer[], iceTransportPolicy: RTCIceTransportPolicy }} CoopOptions */
/** @typedef {{ mx: number, my: number, angle: number, firing: boolean, [field: string]: any }} CoopInput One step's controls. */
/** @typedef {CoopInput & { seq: number }} CoopCommand A predicted input step waiting for the host's ack. */
/**
 * @typedef {{ epoch: number | null, seq: number, ack: number, pending: CoopCommand[], accumulator: number, previous: Point | null }} CoopPrediction
 *   A guest's own movement, predicted ahead of the host (coopResetPrediction).
 */
/** @typedef {{ id: number, type: string, [field: string]: any }} CoopEvent A host event mirrored to the guests (coopEvent). */
/**
 * @typedef {object} CoopState The online co-op session (coop).
 * @property {string} role 'solo', 'host' or 'client'
 * @property {boolean} running
 * @property {boolean} starting
 * @property {number} myId
 * @property {string} code
 * @property {string} peerId
 * @property {string} token
 * @property {WebSocket | null} ws
 * @property {string} signalToken
 * @property {boolean} signalReady
 * @property {number} signalRetry
 * @property {Player[]} players Lobby entries until the run starts, then the players.
 * @property {Map<any, any>} links
 * @property {Map<any, any>} pendingICE
 * @property {CoopEvent[]} events
 * @property {number} eventSerial
 * @property {number} lastEvent
 * @property {number} frameSeq
 * @property {number} lastSnapshot
 * @property {number} inputSeq
 * @property {number} actionSeq
 * @property {number} lastPing
 * @property {number} ping
 * @property {number} lastPacket
 * @property {string} remoteMode
 * @property {Mode | null} localMenu A guest's own menu (the mode it shows instead of the host's), or null.
 * @property {boolean} closing
 * @property {CoopOptions | null} options
 * @property {number} session
 * @property {number} teamWipeT
 * @property {string} notice
 * @property {number} noticeUntil
 * @property {ReturnType<typeof setTimeout> | null} reconnectTimer
 * @property {ReturnType<typeof setTimeout> | null} signalReconnectTimer
 * @property {((reason?: string) => void) | null} cancelSocket
 * @property {number} hostRetry
 * @property {CoopLink | null} hostLink
 * @property {number} runEpoch
 * @property {number} seenEpoch
 * @property {number} health
 * @property {CoopInput | null} testInput
 * @property {{ sent: number, received: number, snapshots: number, oversize?: number, rejected?: number }} stats
 * @property {number} packetBytes
 * @property {number} [_poseAt]
 * @property {CoopRemoteMotion | null} [_remoteMotion]
 * @property {CoopInput} [lastLocalInput]
 * @property {number} [lastProbe]
 * @property {CoopPrediction} [prediction]
 * @property {number} [rejectedAt]
 * @property {boolean} [rendering]
 * @property {Point} [visualError]
 */
/** @type {CoopState} */
export const coop = {
  role: 'solo',
  running: false,
  starting: false,
  myId: 0,
  code: '',
  peerId: '',
  token: '',
  ws: null,
  signalToken: '',
  signalReady: false,
  signalRetry: 0,
  players: [],
  links: new Map(),
  pendingICE: new Map(),
  events: [],
  eventSerial: 0,
  lastEvent: 0,
  frameSeq: 0,
  lastSnapshot: 0,
  inputSeq: 0,
  actionSeq: 0,
  lastPing: 0,
  ping: 0,
  lastPacket: 0,
  remoteMode: 'play',
  localMenu: null,
  closing: false,
  options: null,
  session: 0,
  teamWipeT: 0,
  notice: '',
  noticeUntil: 0,
  reconnectTimer: null,
  signalReconnectTimer: null,
  cancelSocket: null,
  hostRetry: 0,
  hostLink: null,
  runEpoch: 0,
  seenEpoch: -1,
  health: 1,
  testInput: null,
  stats: { sent: 0, received: 0, snapshots: 0 },
  packetBytes: 0,
};
