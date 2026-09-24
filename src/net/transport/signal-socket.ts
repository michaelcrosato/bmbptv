// A client of the PeerJS signaling protocol (the public service at 0.peerjs.com, or a private server): it only
// introduces browsers to each other, or, in private relay mode, forwards game messages between them.
// Client -> server: {type, dst, payload} with OFFER, ANSWER, CANDIDATE, RELAY; {type: 'HEARTBEAT'} every 4.5 s.
// Server -> client: OPEN, ID-TAKEN, ERROR, EXPIRE, and OFFER/ANSWER/CANDIDATE/RELAY with {src, payload}.

export interface SignalMessage { type: string; src: string; payload: Record<string, unknown> }

export const SIGNAL_TEXT = {
  timeout: 'The signaling service did not respond. Check the connection settings or use a private server.',
  unreachable: 'Cannot reach the signaling service. Check the internet connection or use a private server.',
  taken: 'This room code is in use. Host a new show.',
  rejected: 'The signaling server rejected the connection.',
  closed: 'The signaling connection closed before the room was ready.',
} as const;

const OPEN_MS = 14000, HEARTBEAT_MS = 4500, MAX_TEXT = 100000;

// A socket of this shape: the browser's WebSocket (tests pass a fake).
export type SocketFactory = (url: string) => WebSocket;

export class SignalSocket {
  onmessage: ((m: SignalMessage) => void) | null = null;
  onexpire: (() => void) | null = null;
  onclose: (() => void) | null = null;       // the socket dropped after it was ready
  ready = false;
  private ws: WebSocket | null = null;
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private readonly make: SocketFactory;

  constructor(make: SocketFactory = url => new WebSocket(url)) { this.make = make; }

  get bufferedAmount(): number { return this.ws?.bufferedAmount ?? 0; }

  // Resolves when the server says OPEN; rejects with a sentence for the player.
  open(signal: string, id: string, token: string): Promise<void> {
    this.close();
    const url = new URL(signal);
    url.searchParams.set('key', 'peerjs');
    url.searchParams.set('id', id);
    url.searchParams.set('token', token);
    url.searchParams.set('version', '1.5.5');
    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = this.make(url.href), timer = setTimeout(() => fail(SIGNAL_TEXT.timeout), OPEN_MS);
      this.ws = ws;
      const fail = (text: string) => {
        clearTimeout(timer);
        if (this.ws === ws) this.close();
        if (!settled) { settled = true; reject(new Error(text)); }
      };
      ws.onmessage = e => {
        const m = parseSignal(e.data);
        if (!m || this.ws !== ws) return;
        if (m.type === 'OPEN') {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          this.ready = true;
          this.heartbeat = setInterval(() => this.raw({type: 'HEARTBEAT'}), HEARTBEAT_MS);
          resolve();
        } else if (m.type === 'ID-TAKEN' || m.type === 'ERROR') {
          fail(m.type === 'ID-TAKEN' ? SIGNAL_TEXT.taken : SIGNAL_TEXT.rejected);
        } else if (m.type === 'EXPIRE') this.onexpire?.();
        else this.onmessage?.(m);
      };
      ws.onerror = () => fail(SIGNAL_TEXT.unreachable);
      ws.onclose = () => {
        const wasReady = this.ready && this.ws === ws;
        fail(SIGNAL_TEXT.closed);
        if (wasReady) this.onclose?.();
      };
    });
  }

  send(type: string, dst: string, payload: unknown): boolean { return this.raw({type, dst, payload}); }

  close(): void {
    clearInterval(this.heartbeat);
    const ws = this.ws;
    this.ws = null;
    this.ready = false;
    if (!ws) return;
    ws.onmessage = ws.onerror = ws.onclose = null;
    try { ws.close(); } catch { /* already closed */ }
  }

  private raw(m: unknown): boolean {
    if (this.ws?.readyState !== 1) return false;
    try { this.ws.send(JSON.stringify(m)); return true; } catch { return false; }
  }
}

function parseSignal(data: unknown): SignalMessage | null {
  if (typeof data !== 'string' || data.length > MAX_TEXT) return null;
  let m: unknown;
  try { m = JSON.parse(data); } catch { return null; }
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const {type, src, payload} = m as Record<string, unknown>;
  if (typeof type !== 'string' || type.length > 20) return null;
  const okSrc = typeof src === 'string' && src.length <= 100;
  const okPayload = !!payload && typeof payload === 'object' && !Array.isArray(payload);
  return {type, src: okSrc ? src : '', payload: okPayload ? payload as Record<string, unknown> : {}};
}
