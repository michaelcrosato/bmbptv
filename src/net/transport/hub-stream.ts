// One copy's messages through 52in1 (AIHub.send), packed into hub messages within the hub's limits, and unpacked on
// arrival. Every hub message goes reliably, in order: {n, m}, where n numbers this copy's hub messages (from 1), so a
// receiver notices one it missed, and m is a list of items, in order: [to, text] a whole message for player `to`
// (-1: whoever receives it), or [to, text, k, count]: part k of a message cut into count parts, which follow each
// other in order across consecutive hub messages. Each stays under maxBytes of JSON, counted in UTF-8 bytes (never
// fewer than the hub's own count). A guest's inputs go reliably too: unreliable, a lost batch of four frames left its
// player standing still on the host about once a second (net lab, 5% loss).
import {NET} from '../protocol/net-limits.ts';

export type HubItem = [number, string] | [number, string, number, number];
export interface HubData { n: number; m: HubItem[] }

const ENVELOPE = 16;        // {"n":,"m":[]} and a little to spare, besides n's digits
const ITEM = 24;            // [to,"…",k,count], and the comma between items
const MIN_CUT = 1024;       // a message is cut into parts only when at least this much room is left for its first

// The UTF-8 bytes of JSON.stringify(text), quotes included.
export function jsonBytes(text: string): number {
  let n = 2;
  for (let i = 0; i < text.length; i++) n += charBytes(text, i);
  return n;
}

// Bytes for the character at i inside a JSON string (a surrogate pair counts on its first half, 4 in all).
function charBytes(text: string, i: number): number {
  const c = text.charCodeAt(i);
  if (c >= 0x20 && c < 0x7f) return c === 0x22 || c === 0x5c ? 2 : 1;
  if (c < 0x20) return c === 8 || c === 9 || c === 10 || c === 12 || c === 13 ? 2 : 6;
  if (c < 0x800) return 2;
  if (c >= 0xd800 && c <= 0xdbff) {
    const d = text.charCodeAt(i + 1);
    return d >= 0xdc00 && d <= 0xdfff ? 4 : 6;
  }
  if (c >= 0xdc00 && c <= 0xdfff) {
    const b = text.charCodeAt(i - 1);
    return b >= 0xd800 && b <= 0xdbff ? 0 : 6;
  }
  return 3;
}

// Cuts text into pieces of at most `first` JSON bytes, then `rest` each, never inside a surrogate pair.
export function cutText(text: string, first: number, rest: number): string[] {
  const parts: string[] = [];
  let start = 0, size = 2, room = first;
  for (let i = 0; i < text.length; i++) {
    const b = charBytes(text, i);
    if (size + b > room && i > start && !(b === 0 && i > 0)) {
      parts.push(text.slice(start, i));
      start = i; size = 2; room = rest;
    }
    size += b;
  }
  parts.push(text.slice(start));
  return parts;
}

interface Waiting { to: number; text: string; parts: string[] | null; next: number }

// What one copy has to send, in order, and the hub messages that carry it.
export class HubOutbox {
  private queue: Waiting[] = [];
  private fast: {to: number; text: string} | null = null;   // a guest's newest input: a newer one replaces it
  private seq = 0;
  private bytes = 0;

  // Bytes waiting (the newest input aside): the host holds its next snapshot back while one message's worth waits.
  get waiting(): number { return this.bytes; }
  get empty(): boolean { return !this.queue.length && !this.fast; }

  push(to: number, text: string): void {
    this.queue.push({to, text, parts: null, next: 0});
    this.bytes += text.length;
  }

  pushFast(to: number, text: string): void { this.fast = {to, text}; }

  clear(): void { this.queue = []; this.fast = null; this.bytes = 0; }

  // The next hub message, at most maxBytes of JSON; null when nothing waits.
  take(maxBytes: number): HubData | null {
    if (this.fast) {
      this.queue.push({to: this.fast.to, text: this.fast.text, parts: null, next: 0});
      this.bytes += this.fast.text.length;
      this.fast = null;
    }
    if (!this.queue.length) return null;
    const n = ++this.seq, m: HubItem[] = [];
    let size = ENVELOPE + String(n).length;
    while (this.queue.length) {
      const w = this.queue[0] as Waiting, room = maxBytes - size - ITEM;
      if (!w.parts) {
        const bytes = jsonBytes(w.text);
        if (bytes <= room) { m.push([w.to, w.text]); size += bytes + ITEM; this.done(); continue; }
        if (m.length && (room < MIN_CUT || bytes <= maxBytes - ENVELOPE - 12 - ITEM)) break;
        w.parts = cutText(w.text, room, maxBytes - ENVELOPE - 12 - ITEM);
      }
      const part = w.parts[w.next] as string, bytes = jsonBytes(part);
      if (bytes > room) break;
      m.push([w.to, part, w.next, w.parts.length]);
      size += bytes + ITEM;
      if (++w.next >= w.parts.length) this.done();
      else break;                                   // the next part starts the next hub message
    }
    return {n, m};
  }

  private done(): void {
    const w = this.queue.shift();
    if (w) this.bytes -= w.text.length;
  }
}

// One sender's messages as they arrive: the texts meant for this copy, in order. A hub message missed (a gap in n)
// loses the message that was being put together across it, and only that.
export class HubInbox {
  private next: number | null = null;
  private partial: {count: number; parts: string[]; chars: number} | null = null;

  // me: this copy's player id (items for another player are skipped).
  accept(data: unknown, me: number): string[] {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
    const d = data as {n?: unknown; m?: unknown};
    if (!Number.isInteger(d.n) || !Array.isArray(d.m) || d.m.length > NET.hubItems) return [];
    const n = d.n as number;
    if (this.next !== null && n !== this.next) this.partial = null;
    this.next = n + 1;
    const out: string[] = [];
    for (const item of d.m as unknown[]) {
      if (!Array.isArray(item) || !Number.isInteger(item[0]) || typeof item[1] !== 'string') continue;
      if (item[0] !== -1 && item[0] !== me) continue;
      if (item.length === 2) { this.partial = null; out.push(item[1]); continue; }
      const text = this.piece(item[1], item[2], item[3]);
      if (text !== null) out.push(text);
    }
    return out;
  }

  private piece(text: string, k: unknown, count: unknown): string | null {
    if (!Number.isInteger(k) || !Number.isInteger(count) || (count as number) < 2 ||
      (count as number) > NET.maxParts || (k as number) < 0 || (k as number) >= (count as number)) {
      this.partial = null;
      return null;
    }
    const p = this.partial;
    if (k === 0) this.partial = {count: count as number, parts: [text], chars: text.length};
    else if (p && p.count === count && p.parts.length === k) { p.parts.push(text); p.chars += text.length; }
    else { this.partial = null; return null; }
    const q = this.partial;
    if (!q || q.chars > NET.maxParts * NET.partChars) { this.partial = null; return null; }
    if (q.parts.length < q.count) return null;
    this.partial = null;
    return q.parts.join('');
  }
}
