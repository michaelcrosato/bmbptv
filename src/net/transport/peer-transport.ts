// Online play between browsers: WebRTC data channels, introduced through a PeerJS signaling server (STUN, optional
// TURN), or, in private relay mode, every message forwarded by the signaling server itself. The guest makes the
// offer and both channels; the host answers any offer (the game's hello does the version check, so a different
// version always hears why). Peer ids: host "bmbp5-<code>", guest "bmbp5-guest-<random>".
import {NET} from '../protocol/net-limits.ts';
import type {Channel, Link, PeerOptions, Transport, TransportEvents} from '../net-types.ts';
import {SignalSocket, type SignalMessage, type SocketFactory} from './signal-socket.ts';
import {randomCode} from './random-code.ts';

const MAX_LINKS = 8, PENDING_LINKS = 9, PENDING_CANDIDATES = 32;
const DIRECT_MS = 23000, RELAY_MS = 18000;
export const PEER_TEXT = {
  noDirect: 'No direct connection. Both players may need a TURN relay. See Connection settings.',
  noRelay: 'No relay response. Check that the private server and the host room are open.',
  expired: 'Room not found. Check the code and keep the host lobby open.',
  relayOffline: 'Private relay offline. Trying to reconnect.',
  offline: 'Connection service offline. Existing player links can continue.',
} as const;

type Candidate = Record<string, unknown>;

class PeerLink implements Link {
  readonly remote: string;
  readonly id: string;
  closed = false;
  opened = false;
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  pc: RTCPeerConnection | null = null;
  control: RTCDataChannel | null = null;
  fast: RTCDataChannel | null = null;
  candidates: Candidate[] = [];
  timer: ReturnType<typeof setTimeout> | undefined;
  relaySend: ((text: string) => boolean) | null = null;
  forget: (() => void) | null = null;          // the transport stops tracking it

  constructor(remote: string, id: string) { this.remote = remote; this.id = id; }

  send(channel: Channel, text: string): boolean {
    if (this.closed) return false;
    if (this.relaySend) return this.relaySend(text);
    const dc = channel === 'fast' && this.fast?.readyState === 'open' ? this.fast : this.control;
    const cap = dc === this.fast ? NET.sendBufferFast : NET.sendBufferReliable;
    if (!dc || dc.readyState !== 'open' || dc.bufferedAmount > cap) return false;
    try { dc.send(text); return true; } catch { return false; }
  }

  close(): void { this.shut(false); }
  shut(notify: boolean): void {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    this.forget?.();
    try { this.control?.close(); this.fast?.close(); this.pc?.close(); } catch { /* already closed */ }
    if (notify) this.onclose?.();
  }

  bind(dc: RTCDataChannel, opened: () => void): void {
    if (dc.label === 'bmbp-control') this.control = dc;
    else if (dc.label === 'bmbp-state') this.fast = dc;
    else { dc.close(); return; }
    dc.onmessage = e => { if (!this.closed && typeof e.data === 'string') this.onmessage?.(e.data); };
    if (dc.label !== 'bmbp-control') return;
    dc.onopen = opened;
    dc.onclose = () => this.shut(true);
    if (dc.readyState === 'open') opened();
  }
}

export interface PeerDeps { socket?: SocketFactory; rtc?: typeof RTCPeerConnection }

export class PeerTransport implements Transport {
  readonly name = 'peer';
  private readonly opts: PeerOptions;
  private readonly socket: SignalSocket;
  private readonly rtc: typeof RTCPeerConnection | undefined;
  private readonly links = new Map<string, PeerLink>();
  private readonly pendingIce = new Map<string, Candidate[]>();
  private on: TransportEvents | null = null;
  private role: 'host' | 'guest' | '' = '';
  private code = '';
  private id = '';
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private closing = false;

  constructor(opts: PeerOptions, deps: PeerDeps = {}) {
    this.opts = opts;
    this.socket = new SignalSocket(deps.socket);
    this.rtc = deps.rtc ?? (typeof RTCPeerConnection === 'undefined' ? undefined : RTCPeerConnection);
    this.socket.onmessage = m => { void this.signal(m).catch(() => undefined); };
    this.socket.onexpire = () => this.expired();
    this.socket.onclose = () => this.socketDropped();
  }

  host(code: string, on: TransportEvents): void { this.begin('host', code, `bmbp5-${code}`, on); }
  join(code: string, on: TransportEvents): void {
    this.begin('guest', code, this.socket.ready ? this.id : `bmbp5-guest-${randomCode(16)}`, on);
  }

  close(): void {
    this.closing = true;
    clearTimeout(this.retryTimer);
    for (const link of this.links.values()) link.close();
    this.links.clear();
    this.socket.close();
    this.on = null;
  }

  private begin(role: 'host' | 'guest', code: string, id: string, on: TransportEvents): void {
    this.role = role; this.code = code; this.id = id; this.on = on; this.closing = false;
    for (const link of this.links.values()) link.close();
    this.links.clear();
    if (this.socket.ready) { this.opened(); return; }
    this.socket.open(this.opts.signal, id, randomCode(24)).then(() => this.opened(),
      (e: Error) => { if (!this.closing) on.status({kind: 'error', text: e.message}); });
  }

  private opened(): void {
    this.retries = 0;
    if (this.closing) return;
    if (this.role === 'host') this.on?.status({kind: 'ready'});
    else void this.connect().catch(() => undefined);
  }

  // The signaling socket dropped after it was ready: relay links go with it; retry 3.5, 7, 14, 14... s.
  private socketDropped(): void {
    if (this.closing || !this.on) return;
    if (this.opts.relay) for (const link of [...this.links.values()]) this.drop(link);
    this.on.status({kind: 'offline', text: this.opts.relay ? PEER_TEXT.relayOffline : PEER_TEXT.offline});
    if (this.role !== 'host') return;
    const delay = Math.min(14000, 3500 * 2 ** Math.min(this.retries++, 2));
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      if (this.closing || !this.on) return;
      this.socket.open(this.opts.signal, this.id, randomCode(24)).then(() => { this.retries = 0; },
        () => this.socketDropped());
    }, delay);
  }

  private expired(): void {
    if (this.role !== 'guest') return;
    for (const link of [...this.links.values()]) if (!link.opened) { link.close(); this.links.delete(link.remote); }
    this.on?.status({kind: 'expired', text: PEER_TEXT.expired});
  }

  private drop(link: PeerLink): void {
    if (this.links.get(link.remote) === link) this.links.delete(link.remote);
    link.shut(true);
  }

  private track(link: PeerLink, ms: number, text: string): void {
    const old = this.links.get(link.remote);
    if (old && old !== link) old.close();
    this.links.set(link.remote, link);
    link.forget = () => { if (this.links.get(link.remote) === link) this.links.delete(link.remote); };
    link.timer = setTimeout(() => {
      if (link.opened || link.closed) return;
      link.close();
      this.links.delete(link.remote);
      this.on?.status({kind: 'error', text});
    }, ms);
  }

  private ready(link: PeerLink): void {
    if (link.opened || link.closed) return;
    link.opened = true;
    clearTimeout(link.timer);
    this.on?.link(link);
  }

  private relayLink(remote: string): PeerLink {
    const link = new PeerLink(remote, `relay-${remote}`);
    link.relaySend = text => this.socket.bufferedAmount < NET.sendBufferReliable &&
      this.socket.send('RELAY', remote, {m: text});
    this.track(link, RELAY_MS, PEER_TEXT.noRelay);
    return link;
  }

  private rtcLink(remote: string, id: string, offerer: boolean): PeerLink {
    const link = new PeerLink(remote, id), Rtc = this.rtc;
    if (!Rtc) throw new Error('no WebRTC');
    const pc = new Rtc({iceServers: this.opts.iceServers, iceTransportPolicy: this.opts.iceTransportPolicy});
    link.pc = pc;
    this.track(link, DIRECT_MS, PEER_TEXT.noDirect);
    pc.onicecandidate = e => {
      if (e.candidate && !link.closed) {
        this.socket.send('CANDIDATE', remote, {connectionId: id, type: 'data', candidate: e.candidate.toJSON()});
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.drop(link);
    };
    pc.ondatachannel = e => { if (!link.closed) link.bind(e.channel, () => this.ready(link)); else e.channel.close(); };
    if (offerer) {
      link.bind(pc.createDataChannel('bmbp-control', {ordered: true}), () => this.ready(link));
      link.bind(pc.createDataChannel('bmbp-state', {ordered: false, maxRetransmits: 0}), () => undefined);
    }
    return link;
  }

  private async connect(): Promise<void> {
    const remote = `bmbp5-${this.code}`;
    if (this.opts.relay) { this.ready(this.relayLink(remote)); return; }
    const link = this.rtcLink(remote, `dc_${randomCode(12)}`, true), pc = link.pc as RTCPeerConnection;
    const offer = await pc.createOffer();
    if (link.closed) return;
    await pc.setLocalDescription(offer);
    if (link.closed) return;
    this.socket.send('OFFER', remote, {sdp: offer, type: 'data', connectionId: link.id, label: 'bmbp-control',
      metadata: {game: 'bmbp'}, reliable: true, serialization: 'raw'});
  }

  private async signal(m: SignalMessage): Promise<void> {
    if (!m.src) return;
    if (m.type === 'RELAY') { this.relayed(m); return; }
    const p = m.payload, id = p.connectionId;
    if (typeof id !== 'string' || id.length > 80) return;
    if (m.type === 'OFFER') await this.offered(m.src, id, p.sdp);
    else if (m.type === 'ANSWER') await this.answered(m.src, id, p.sdp);
    else if (m.type === 'CANDIDATE') await this.candidate(m.src, id, p.candidate);
  }

  private relayed(m: SignalMessage): void {
    if (!this.opts.relay || typeof m.payload.m !== 'string') return;
    let link = this.links.get(m.src);
    if (!link) {
      if (this.role !== 'host' || this.links.size >= MAX_LINKS) return;
      link = this.relayLink(m.src);
      this.ready(link);
    }
    link.onmessage?.(m.payload.m);
  }

  private async offered(src: string, id: string, sdp: unknown): Promise<void> {
    if (this.role !== 'host' || this.opts.relay || this.links.size >= MAX_LINKS || !sdp) return;
    const link = this.rtcLink(src, id, false), pc = link.pc as RTCPeerConnection;
    await pc.setRemoteDescription(sdp as RTCSessionDescriptionInit);
    // Candidates from before the offer, and those that came while it was being applied (the guest's first ones).
    const early = [...this.pendingIce.get(id) ?? [], ...link.candidates];
    link.candidates = [];
    this.pendingIce.delete(id);
    for (const c of early) await pc.addIceCandidate(c as RTCIceCandidateInit).catch(() => undefined);
    if (link.closed) return;
    const answer = await pc.createAnswer();
    if (link.closed) return;
    await pc.setLocalDescription(answer);
    if (!link.closed) this.socket.send('ANSWER', src, {sdp: answer, type: 'data', connectionId: id});
  }

  private async answered(src: string, id: string, sdp: unknown): Promise<void> {
    const link = this.links.get(src);
    if (this.role !== 'guest' || !link?.pc || link.id !== id || !sdp) return;
    await link.pc.setRemoteDescription(sdp as RTCSessionDescriptionInit);
    for (const c of link.candidates) await link.pc.addIceCandidate(c as RTCIceCandidateInit).catch(() => undefined);
    link.candidates = [];
  }

  private async candidate(src: string, id: string, c: unknown): Promise<void> {
    const cand = c as Candidate | undefined;
    if (!cand || typeof cand.candidate !== 'string' || cand.candidate.length > 2500) return;
    const link = this.links.get(src);
    if (!link) {
      const queue = this.pendingIce.get(id) ?? [];
      if (this.pendingIce.size >= PENDING_LINKS && !this.pendingIce.has(id)) return;
      if (queue.length < PENDING_CANDIDATES) queue.push(cand);
      this.pendingIce.set(id, queue);
      return;
    }
    if (link.id !== id || !link.pc) return;
    if (link.pc.remoteDescription) await link.pc.addIceCandidate(cand as RTCIceCandidateInit);
    else if (link.candidates.length < PENDING_CANDIDATES) link.candidates.push(cand);
  }
}
