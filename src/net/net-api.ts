// The net contract: online co-op for up to four players. The host runs the only simulation; guests send numbered
// input frames, predict their own movement and draw the host's snapshots. app/coop-link.ts joins it to the game
// through NetSession (hosting, joining, the network timer). The game opens no connection of its own: the app hands
// the session a transport (52in1's session channel, HubTransport; an in-process loopback in tests and tools).
//   protocol:   every message declared once (protocol/net-messages.ts), checked on arrival; snapshots are patches
//               against what a guest confirmed (over 52in1: one broadcast, a patch against the one before), split
//               into parts when large; events go reliably, in order;
//   session:    room codes, seat tokens (a reload takes the seat back), the lobby, the version check; a 52in1
//               round's seats come from the hub instead (hostRound, joinRound).
export type * from './session/session-types.ts';
export type {HubChannel, HubClock, HubSeat} from './transport/hub-transport.ts';
export {NetSession} from './session/net-session.ts';
export {buildId} from './session/build-id.ts';
export {newSeatToken} from './session/session-ids.ts';
export {NET} from './protocol/net-limits.ts';
export {HubTransport} from './transport/hub-transport.ts';
// Tests and tools drive sessions directly.
export {NetHost} from './host/net-host.ts';
export {NetGuest, WAIT_TEXT} from './guest/net-guest.ts';
export {LOBBY_TEXT} from './session/lobby-view.ts';
export {LoopbackHub} from './transport/loopback.ts';
export {HubSim} from './transport/hub-sim.ts';
