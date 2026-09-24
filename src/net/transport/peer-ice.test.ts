// The host's side of the candidate exchange. A guest's first network candidates usually arrive while the host is
// still applying its offer; they must be added once the offer is in, not parked where nothing reads them again.
import {describe, expect, it} from 'vitest';
import type {PeerOptions} from '../net-types.ts';
import {PeerTransport} from './peer-transport.ts';

class Socket {
  static last: Socket | null = null;
  readyState = 1;
  bufferedAmount = 0;
  onmessage: ((e: {data: string}) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  constructor() {
    Socket.last = this;
    setTimeout(() => this.deliver({type: 'OPEN'}), 0);
  }
  deliver(m: unknown): void { this.onmessage?.({data: JSON.stringify(m)}); }
  send(): void { /* the host's answers and candidates go nowhere here */ }
  close(): void { this.readyState = 3; }
}

// A peer connection whose setRemoteDescription finishes only when the test says so.
class SlowRtc {
  static last: SlowRtc | null = null;
  remoteDescription: unknown = null;
  added: unknown[] = [];
  onicecandidate = null; onconnectionstatechange = null; ondatachannel = null;
  finish: () => void = () => undefined;
  constructor() { SlowRtc.last = this; }
  setRemoteDescription(d: unknown): Promise<void> {
    return new Promise(done => { this.finish = () => { this.remoteDescription = d; done(); }; });
  }
  async addIceCandidate(c: unknown): Promise<void> { this.added.push(c); }
  async createAnswer() { return {type: 'answer', sdp: 'answer'}; }
  async setLocalDescription(): Promise<void> { /* nothing to gather */ }
  close(): void { /* nothing open */ }
}

const OPTIONS: PeerOptions = {kind: 'peer', signal: 'wss://signal.test/peerjs', relay: false, iceServers: [],
  iceTransportPolicy: 'all'};
const tick = () => new Promise(r => setTimeout(r, 0));

describe('the host and early candidates', () => {
  it('adds a candidate that arrived while the offer was being applied', async () => {
    const t = new PeerTransport(OPTIONS, {socket: () => new Socket() as unknown as WebSocket,
      rtc: SlowRtc as unknown as typeof RTCPeerConnection});
    t.host('ICE23456', {link: () => undefined, status: () => undefined});
    await tick();
    const socket = Socket.last as Socket, src = 'bmbp5-guest-ABCD';
    socket.deliver({type: 'OFFER', src, payload: {connectionId: 'dc_1', sdp: {type: 'offer', sdp: 'offer'}}});
    socket.deliver({type: 'CANDIDATE', src, payload: {connectionId: 'dc_1', candidate: {candidate: 'cand-early'}}});
    const pc = SlowRtc.last as SlowRtc;
    expect(pc.added).toEqual([]);
    pc.finish();
    await tick();
    expect(pc.added).toEqual([{candidate: 'cand-early'}]);
    socket.deliver({type: 'CANDIDATE', src, payload: {connectionId: 'dc_1', candidate: {candidate: 'cand-late'}}});
    await tick();
    expect(pc.added).toEqual([{candidate: 'cand-early'}, {candidate: 'cand-late'}]);
    t.close();
  });
});
