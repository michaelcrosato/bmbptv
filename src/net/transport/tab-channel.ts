// Tabs of one browser linked over a BroadcastChannel: the two-tab browser test, and trying co-op on one device
// without any server (signaling address "local:"). A guest knocks until the host of its code answers.
import type {Channel, Link, Transport, TransportEvents} from '../net-types.ts';
import {NET} from '../protocol/net-limits.ts';

interface Envelope { code: string; kind: 'knock' | 'accept' | 'msg' | 'bye'; from: string; to: string; text: string }

const KINDS = ['knock', 'accept', 'msg', 'bye'];
function envelope(v: unknown): Envelope | null {
  if (!v || typeof v !== 'object') return null;
  const e = v as Record<string, unknown>;
  const ok = typeof e.code === 'string' && e.code.length <= 16 && KINDS.includes(e.kind as string) &&
    typeof e.from === 'string' && e.from.length <= 40 && typeof e.to === 'string' && e.to.length <= 40 &&
    typeof e.text === 'string' && e.text.length <= NET.maxMessageBytes;
  return ok ? e as unknown as Envelope : null;
}

class TabLink implements Link {
  readonly remote: string;
  closed = false;
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  private readonly post: (kind: Envelope['kind'], to: string, text: string) => void;

  constructor(remote: string, post: (kind: Envelope['kind'], to: string, text: string) => void) {
    this.remote = remote;
    this.post = post;
  }

  send(_channel: Channel, text: string): boolean {
    if (this.closed) return false;
    this.post('msg', this.remote, text);
    return true;
  }
  close(): void { if (!this.closed) { this.closed = true; this.post('bye', this.remote, ''); } }
  dropped(): void { if (!this.closed) { this.closed = true; this.onclose?.(); } }
}

export function tabTransport(name = 'bmbp-coop'): Transport {
  const me = `tab-${Math.random().toString(36).slice(2, 12)}`, links = new Map<string, TabLink>();
  let channel: BroadcastChannel | null = null, code = '', role: 'host' | 'guest' | '' = '', on: TransportEvents | null;
  let knock: ReturnType<typeof setInterval> | undefined, giveUp: ReturnType<typeof setTimeout> | undefined;
  const post = (kind: Envelope['kind'], to: string, text: string) =>
    channel?.postMessage({code, kind, from: me, to, text} satisfies Envelope);
  const stopKnocking = () => { clearInterval(knock); clearTimeout(giveUp); knock = giveUp = undefined; };
  const open = (remote: string) => {
    const link = new TabLink(remote, post);
    links.set(remote, link);
    on?.link(link);
  };
  const receive = (e: Envelope) => {
    if (e.code !== code || (e.to !== me && e.kind !== 'knock')) return;
    const link = links.get(e.from);
    if (e.kind === 'msg') link?.onmessage?.(e.text);
    else if (e.kind === 'bye') { link?.dropped(); links.delete(e.from); }
    else if (e.kind === 'knock' && role === 'host' && e.to === '') {
      if (!link || link.closed) open(e.from);
      post('accept', e.from, '');
    } else if (e.kind === 'accept' && role === 'guest' && knock !== undefined) { stopKnocking(); open(e.from); }
  };
  const start = (c: string, r: 'host' | 'guest', events: TransportEvents) => {
    channel?.close();
    code = c; role = r; on = events;
    channel = new BroadcastChannel(name);
    channel.onmessage = m => { const e = envelope(m.data); if (e) receive(e); };
  };
  return {
    name: 'tabs',
    host(c, events) {
      start(c, 'host', events);
      setTimeout(() => events.status({kind: 'ready'}), 0);
    },
    join(c, events) {
      start(c, 'guest', events);
      stopKnocking();
      knock = setInterval(() => post('knock', '', ''), NET.knockMs);
      post('knock', '', '');
      giveUp = setTimeout(() => {
        stopKnocking();
        events.status({kind: 'expired', text: 'Room not found. Check the code and keep the host lobby open.'});
      }, NET.joinMs);
    },
    close() {
      stopKnocking();
      for (const link of links.values()) link.close();
      links.clear();
      channel?.close();
      channel = null;
      on = null;
    },
  };
}
