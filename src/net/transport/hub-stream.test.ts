import {describe, expect, it} from 'vitest';
import {makeStream, nextFloat} from '../../core/core-api.ts';
import {cutText, HubInbox, HubOutbox, jsonBytes, type HubData} from './hub-stream.ts';

const utf8 = (s: string) => new TextEncoder().encode(s).byteLength;

// Text with everything JSON escapes or widens: quotes, backslashes, newlines, accents, CJK, emoji.
function noisyText(seed: number, length: number): string {
  const r = makeStream(seed, 'hub-text'), bits = ['"', '\\', '\n', 'é', '中', '😀', '\u0001', 'abc', '{"x":1}', ' '];
  let out = '';
  while (out.length < length) out += bits[Math.floor(nextFloat(r) * bits.length)];
  return out;
}

function drain(box: HubOutbox, maxBytes: number): HubData[] {
  const out: HubData[] = [];
  for (let msg = box.take(maxBytes); msg; msg = box.take(maxBytes)) out.push(msg);
  return out;
}

describe('the bytes a text takes in JSON', () => {
  it('counts exactly what JSON.stringify makes, in UTF-8', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const text = noisyText(seed, 300);
      expect(jsonBytes(text)).toBe(utf8(JSON.stringify(text)));
    }
    expect(jsonBytes('\ud800x')).toBe(utf8(JSON.stringify('\ud800x')));   // a lone surrogate is escaped
  });

  it('cuts a text into pieces that each fit, never inside an emoji', () => {
    const text = noisyText(3, 5000), parts = cutText(text, 700, 1000);
    expect(parts.join('')).toBe(text);
    expect(jsonBytes(parts[0] as string)).toBeLessThanOrEqual(700);
    for (const p of parts) expect(jsonBytes(p)).toBeLessThanOrEqual(1000);
    for (const p of parts) expect(/^[\udc00-\udfff]/.test(p)).toBe(false);
  });
});

describe('packing a copy\'s messages into hub messages', () => {
  it('keeps every hub message under the limit and gives the texts back in order, however large', () => {
    const box = new HubOutbox(), sent: string[] = [];
    for (let i = 0; i < 40; i++) {
      const text = noisyText(i + 1, [10, 200, 3000, 20000, 61000][i % 5] as number);
      sent.push(text);
      box.push(-1, text);
    }
    const msgs = drain(box, 16000), inbox = new HubInbox(), got: string[] = [];
    for (const data of msgs) {
      expect(utf8(JSON.stringify(data))).toBeLessThanOrEqual(16000);
      got.push(...inbox.accept(JSON.parse(JSON.stringify(data)), 2));
    }
    expect(got).toEqual(sent);
    expect(box.empty).toBe(true);
  });

  it('packs small messages together, and each copy reads only its own and everyone\'s', () => {
    const box = new HubOutbox();
    box.push(-1, 'all-1'); box.push(1, 'one'); box.push(2, 'two'); box.push(-1, 'all-2');
    const msgs = drain(box, 16000);
    expect(msgs).toHaveLength(1);
    expect(new HubInbox().accept(msgs[0], 1)).toEqual(['all-1', 'one', 'all-2']);
    expect(new HubInbox().accept(msgs[0], 2)).toEqual(['all-1', 'two', 'all-2']);
  });

  it('loses only the message cut across a missed hub message', () => {
    const box = new HubOutbox(), big = 'x'.repeat(40000);
    box.push(-1, 'before'); box.push(-1, big); box.push(-1, 'after');
    const msgs = drain(box, 16000);
    expect(msgs.length).toBeGreaterThanOrEqual(3);
    const inbox = new HubInbox(), got: string[] = [];
    msgs.forEach((m, i) => { if (i !== 1) got.push(...inbox.accept(m, 0)); });
    expect(got).toEqual(['before', 'after']);
  });

  it('a guest\'s newest input replaces the one waiting, after what was sent before it', () => {
    const box = new HubOutbox(), inbox = new HubInbox();
    box.pushFast(-1, 'input-1');
    box.pushFast(-1, 'input-2');
    expect(inbox.accept(box.take(16000), 0)).toEqual(['input-2']);
    expect(box.take(16000)).toBeNull();
    box.push(-1, 'ping');
    box.pushFast(-1, 'input-3');
    expect(inbox.accept(box.take(16000), 0)).toEqual(['ping', 'input-3']);
    expect(box.empty).toBe(true);
  });

  it('ignores what is not a hub message', () => {
    const inbox = new HubInbox();
    for (const junk of [null, 3, 'text', [], {n: 'x', m: []}, {n: 1, m: 'x'}, {n: 2, m: [[0], ['a', 'b'], [0, 1]]},
      {n: 3, m: [[-1, 'p', 5, 3]]}, {n: 4, m: [[-1, 'p', 1, 3]]}]) {
      expect(inbox.accept(junk, 0)).toEqual([]);
    }
  });
});
