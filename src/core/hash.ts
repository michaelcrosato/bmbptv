// Deterministic fingerprint of plain data: every number is hashed bit for bit (-0 counts as 0, and every NaN as one
// NaN: its bits differ by CPU and engine), objects in key order, arrays in index order. Used for replay
// fingerprints, snapshot checks and the tuning-table hash.

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);

interface HashState { a: number; b: number }

function mix(h: HashState, word: number): void {
  h.a = Math.imul(h.a ^ word, 0x01000193);
  h.b = Math.imul(h.b ^ word, 0x5bd1e995) ^ (h.b >>> 15);
}

function mixString(h: HashState, text: string): void {
  mix(h, 0x5354 ^ text.length);
  for (let i = 0; i < text.length; i++) mix(h, text.charCodeAt(i));
}

function walk(h: HashState, value: unknown, depth: number): void {
  if (depth > 64) throw new Error('hashValue: data nested too deeply');
  if (value === null || value === undefined) { mix(h, value === null ? 0x6e756c6c : 0x756e6466); return; }
  switch (typeof value) {
    case 'number':
      mix(h, 0x4e);
      if (value !== value) { mix(h, 0); mix(h, 0x7ff80000); return; } // the quiet NaN's words, whatever the bits
      f64[0] = value === 0 ? 0 : value;
      mix(h, u32[0] as number); mix(h, u32[1] as number);
      return;
    case 'boolean': mix(h, value ? 0x54 : 0x46); return;
    case 'string': mixString(h, value); return;
    case 'object':
      if (Array.isArray(value)) {
        mix(h, 0x5b ^ (value.length << 8));
        for (const item of value) walk(h, item, depth + 1);
        return;
      }
      mix(h, 0x7b);
      for (const key of Object.keys(value)) {
        const item = (value as Record<string, unknown>)[key];
        if (item === undefined) continue;
        mixString(h, key);
        walk(h, item, depth + 1);
      }
      mix(h, 0x7d);
      return;
    default: throw new Error(`hashValue: cannot hash ${typeof value}`);
  }
}

// A 64-bit fingerprint as 16 hex digits.
export function hashValue(value: unknown): string {
  const h: HashState = {a: 0x811c9dc5 | 0, b: 0x1b873593};
  walk(h, value, 0);
  return (h.a >>> 0).toString(16).padStart(8, '0') + (h.b >>> 0).toString(16).padStart(8, '0');
}
