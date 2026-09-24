// One peer's messages over a link: JSON text, split into parts when a message is bigger than a data channel
// carries, reassembled on arrival within limits, rate-limited, and checked before anyone sees it. A part is
// "~id,index,count|text"; anything else is one whole message.
import type {Channel, Link} from '../net-types.ts';
import {NET} from './net-limits.ts';
import {checkMessage, FAST, type Msg} from './net-messages.ts';

const encoder = new TextEncoder();
export function utf8Bytes(text: string): number {
  return text.length * 3 <= NET.maxMessageBytes ? text.length : encoder.encode(text).byteLength;
}

// Splits text into parts of at most NET.partChars UTF-16 units, never inside a surrogate pair.
export function splitText(text: string, size: number = NET.partChars): string[] {
  const parts: string[] = [];
  for (let i = 0; i < text.length;) {
    let end = Math.min(text.length, i + size);
    const last = text.charCodeAt(end - 1);
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end--;
    parts.push(text.slice(i, end));
    i = end;
  }
  return parts;
}

interface PartBuffer { n: number; got: number; parts: string[]; at: number }

export interface WireStats { sent: number; received: number; bytesOut: number; bytesIn: number; dropped: number }

export class Wire {
  readonly link: Link;
  lastHeard: number;
  onmessage: ((m: Msg) => void) | null = null;
  readonly stats: WireStats = {sent: 0, received: 0, bytesOut: 0, bytesIn: 0, dropped: 0};
  private readonly limit: number;
  private readonly parts: boolean;
  private readonly now: () => number;
  private readonly partial = new Map<number, PartBuffer>();
  private nextPart = 0;
  private windowAt = 0;
  private windowCount = 0;

  // limit: messages accepted per second (0: no limit). parts: whether split messages are accepted. The host limits
  // its guests and takes no parts from them (nothing a guest sends is that big).
  constructor(link: Link, now: () => number, limit = 0, parts = true) {
    this.link = link;
    this.now = now;
    this.limit = limit;
    this.parts = parts;
    this.lastHeard = now();
    link.onmessage = text => this.receive(text);
  }

  // channel: the message type's own channel unless given (a whole snapshot goes reliably).
  send(m: Msg, channel: Channel = FAST.includes(m.t) ? 'fast' : 'reliable'): boolean {
    const text = JSON.stringify(m);
    const bytes = utf8Bytes(text);
    let ok = true;
    if (bytes <= NET.maxMessageBytes) ok = this.link.send(channel, text);
    else {
      const parts = splitText(text);
      if (parts.length > NET.maxParts) { this.stats.dropped++; return false; }
      const id = this.nextPart = (this.nextPart + 1) % 1000000;
      parts.forEach((part, i) => { ok = this.link.send(channel, `~${id},${i},${parts.length}|${part}`) && ok; });
    }
    if (ok) { this.stats.sent++; this.stats.bytesOut += bytes; } else this.stats.dropped++;
    return ok;
  }

  close(): void { this.link.onmessage = null; this.link.close(); }

  private receive(text: unknown): void {
    if (typeof text !== 'string' || text.length > NET.maxMessageBytes || this.link.closed) return;
    const now = this.now();
    if (this.limit) {
      if (now - this.windowAt > 1000) { this.windowAt = now; this.windowCount = 0; }
      if (++this.windowCount > this.limit) { this.stats.dropped++; return; }
    }
    this.lastHeard = now;
    this.stats.bytesIn += text.length;
    const whole = !text.startsWith('~') ? text : this.parts ? this.part(text, now) : null;
    if (whole === null) return;
    let raw: unknown;
    try { raw = JSON.parse(whole); } catch { this.stats.dropped++; return; }
    const m = checkMessage(raw);
    if (!m) { this.stats.dropped++; return; }
    this.stats.received++;
    this.onmessage?.(m);
  }

  // The whole text once every part of it has arrived; null until then or when the part is bad.
  private part(text: string, now: number): string | null {
    const bar = text.indexOf('|');
    const head = bar > 0 && bar < 30 ? text.slice(1, bar).split(',').map(Number) : [];
    const [id, i, n] = head;
    if (head.length !== 3 || !head.every(Number.isInteger) || id === undefined || i === undefined ||
      n === undefined || n < 2 || n > NET.maxParts || i < 0 || i >= n) return null;
    if (text.length - bar - 1 > NET.partChars) return null;   // no sender makes bigger parts: the 2 MB cap holds
    for (const [key, p] of this.partial) if (now - p.at > NET.partMs) this.partial.delete(key);
    let p = this.partial.get(id);
    if (!p || p.n !== n) {
      if (this.partial.size >= NET.partsInFlight) this.partial.delete(this.partial.keys().next().value as number);
      p = {n, got: 0, parts: new Array<string>(n), at: now};
      this.partial.set(id, p);
    }
    if (p.parts[i] === undefined) { p.parts[i] = text.slice(bar + 1); p.got++; }
    if (p.got < n) return null;
    this.partial.delete(id);
    return p.parts.join('');
  }
}
