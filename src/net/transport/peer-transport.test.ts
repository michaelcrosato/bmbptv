// The WebRTC transport against an in-process PeerJS-style signaling server and fake peer connections: the offer,
// answer and candidate exchange, the private relay, a room that does not exist, and the version check over a link.
import {afterEach, describe, expect, it} from 'vitest';
import {NetGuest} from '../guest/net-guest.ts';
import {NetHost} from '../host/net-host.ts';
import {LOBBY_TEXT} from '../session/lobby-view.ts';
import type {PeerOptions} from '../net-types.ts';
import {PeerTransport} from './peer-transport.ts';

type Handler = ((e: {data: string}) => void) | null;

class FakeServer {
  sockets = new Map<string, FakeSocket>();
  route(from: FakeSocket, text: string): void {
    const m = JSON.parse(text) as {type: string; dst?: string; payload?: unknown};
    if (m.type === 'HEARTBEAT') return;
    const to = this.sockets.get(m.dst ?? '');
    if (!to) { from.deliver({type: 'EXPIRE', src: m.dst, payload: {}}); return; }
    to.deliver({type: m.type, src: from.id, payload: m.payload});
  }
}

class FakeSocket {
  readyState = 0;
  bufferedAmount = 0;
  onmessage: Handler = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  readonly id: string;
  private readonly server: FakeServer;
  constructor(server: FakeServer, url: string) {
    this.server = server;
    this.id = new URL(url).searchParams.get('id') ?? '';
    setTimeout(() => {
      if (server.sockets.has(this.id)) { this.readyState = 1; this.deliver({type: 'ID-TAKEN'}); return; }
      server.sockets.set(this.id, this);
      this.readyState = 1;
      this.deliver({type: 'OPEN'});
    }, 0);
  }
  deliver(m: unknown): void { setTimeout(() => this.onmessage?.({data: JSON.stringify(m)}), 0); }
  send(text: string): void { this.server.route(this, text); }
  close(): void {
    this.readyState = 3;
    if (this.server.sockets.get(this.id) === this) this.server.sockets.delete(this.id);
  }
}

class FakeChannel {
  readyState = 'connecting';
  bufferedAmount = 0;
  peer: FakeChannel | null = null;
  onmessage: Handler = null;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  readonly label: string;
  constructor(label: string) { this.label = label; }
  open(): void { this.readyState = 'open'; this.onopen?.(); }
  send(text: string): void { const p = this.peer; setTimeout(() => p?.onmessage?.({data: text}), 0); }
  close(): void {
    if (this.readyState === 'closed') return;
    this.readyState = 'closed';
    setTimeout(() => { this.onclose?.(); this.peer?.close(); }, 0);
  }
}

const pcs = new Map<string, FakeRtc>();
let pcCount = 0;
class FakeRtc {
  readonly id = `pc${++pcCount}`;
  channels: FakeChannel[] = [];
  remoteDescription: unknown = null;
  connectionState = 'new';
  onicecandidate: ((e: {candidate: {toJSON(): unknown} | null}) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  ondatachannel: ((e: {channel: FakeChannel}) => void) | null = null;
  private remote: FakeRtc | null = null;
  constructor() { pcs.set(this.id, this); }
  createDataChannel(label: string): FakeChannel { const c = new FakeChannel(label); this.channels.push(c); return c; }
  async createOffer() { return {type: 'offer', sdp: this.id}; }
  async createAnswer() { return {type: 'answer', sdp: this.id}; }
  async setLocalDescription(): Promise<void> {
    setTimeout(() => this.onicecandidate?.({candidate: {toJSON: () => ({candidate: `cand-${this.id}`})}}), 0);
  }
  async setRemoteDescription(d: {type: string; sdp: string}): Promise<void> {
    this.remoteDescription = d;
    this.remote = pcs.get(d.sdp) ?? null;
    if (d.type === 'answer' && this.remote) this.connect(this.remote);
  }
  async addIceCandidate(): Promise<void> { /* nothing to do */ }
  close(): void { this.connectionState = 'closed'; }
  // The offerer's channels appear on the answerer, and both ends open.
  private connect(answerer: FakeRtc): void {
    setTimeout(() => {
      for (const mine of this.channels) {
        const theirs = new FakeChannel(mine.label);
        mine.peer = theirs; theirs.peer = mine;
        answerer.ondatachannel?.({channel: theirs});
        theirs.open();
        mine.open();
      }
    }, 0);
  }
}

const OPTIONS: PeerOptions = {kind: 'peer', signal: 'wss://signal.test/peerjs', relay: false, iceServers: [],
  iceTransportPolicy: 'all'};
const settle = (ms = 60) => new Promise(r => setTimeout(r, ms));

function pair(server: FakeServer, opts: PeerOptions, hostBuild = 'b1', guestBuild = 'b1') {
  const deps = {socket: (url: string) => new FakeSocket(server, url) as unknown as WebSocket,
    rtc: FakeRtc as unknown as typeof RTCPeerConnection};
  const now = () => performance.now();
  const host = new NetHost(new PeerTransport(opts, deps), hostBuild, {now, world: () => null, mode: () => 'play',
    music: () => 0, changed: () => undefined, notice: () => undefined});
  const guest = new NetGuest(new PeerTransport(opts, deps), guestBuild, {now,
    ctx: () => ({tuning: {values: {}, decls: {}, hash: ''}, rooms: {get: () => undefined, all: () => []}}),
    changed: () => undefined, started: () => undefined, toLobby: () => undefined});
  return {host, guest};
}

const open: {host: NetHost; guest: NetGuest}[] = [];
afterEach(() => { for (const s of open.splice(0)) { s.host.close(); s.guest.close(); } });

describe('the WebRTC transport', () => {
  it('connects a guest to the host through offer, answer and candidates', async () => {
    const s = pair(new FakeServer(), OPTIONS);
    open.push(s);
    s.host.open('Host', 'PEER2345');
    await settle();
    expect(s.host.phase).toBe('lobby');
    s.guest.join('PEER2345', 'Guest', 'T'.repeat(24));
    await settle(150);
    expect(s.guest.pid).toBe(1);
    expect(s.host.lobby().seats.map(x => x.name)).toEqual(['Host', 'Guest']);
  });

  it('carries the game through the private relay', async () => {
    const s = pair(new FakeServer(), {...OPTIONS, relay: true});
    open.push(s);
    s.host.open('Host', 'RELAY234');
    await settle();
    s.guest.join('RELAY234', 'Guest', 'R'.repeat(24));
    await settle(150);
    expect(s.guest.pid).toBe(1);
    s.guest.setReady(true);
    await settle();
    expect(s.host.canStart()).toBe(true);
  });

  it('says so when the room does not exist', async () => {
    const s = pair(new FakeServer(), OPTIONS);
    open.push(s);
    s.guest.join('NOROOM23', 'Guest', 'N'.repeat(24));
    await settle(150);
    expect(s.guest.phase).toBe('failed');
    expect(s.guest.status).toBe('Room not found. Check the code and keep the host lobby open.');
  });

  it('tells a guest with another version why it cannot join (not a connection timeout)', async () => {
    const s = pair(new FakeServer(), OPTIONS, 'b1', 'b2');
    open.push(s);
    s.host.open('Host', 'VERS2345');
    await settle();
    s.guest.join('VERS2345', 'Guest', 'V'.repeat(24));
    await settle(150);
    expect(s.guest.status).toBe(LOBBY_TEXT.version);
  });

  it('refuses a room code already in use', async () => {
    const server = new FakeServer(), a = pair(server, OPTIONS), b = pair(server, OPTIONS);
    open.push(a, b);
    a.host.open('A', 'SAME2345');
    await settle();
    b.host.open('B', 'SAME2345');
    await settle();
    expect(b.host.phase).toBe('failed');
    expect(b.host.status).toBe('This room code is in use. Host a new show.');
  });
});
