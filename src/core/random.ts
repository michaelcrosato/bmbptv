// Seeded random streams (sfc32). A stream's state is four 32-bit integers kept as plain data, so it lives in the
// World, is hashed and saved with it, and gives the same numbers on every engine. Each system and room uses its own
// named stream, derived from the run seed and the name, so a change in one slice leaves the others' randomness alone.

export type RngState = [number, number, number, number];

// FNV-1a over a string, as a 32-bit integer.
export function hashString(text: string, seed = 0x811c9dc5): number {
  let h = seed | 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function splitmix32(state: {s: number}): number {
  state.s = (state.s + 0x9e3779b9) | 0;
  let z = state.s;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

// A fresh stream for (seed, name). Pure: the same inputs always give the same stream.
export function makeStream(seed: number, name: string): RngState {
  const st = {s: hashString(name, (seed >>> 0) ^ 0x2545f491)};
  const rng: RngState = [splitmix32(st) | 0, splitmix32(st) | 0, splitmix32(st) | 0, 1];
  for (let i = 0; i < 12; i++) nextFloat(rng);
  return rng;
}

// Next number in [0, 1). Mutates the state in place.
export function nextFloat(s: RngState): number {
  let a = s[0], b = s[1], c = s[2], d = s[3];
  const t = (((a + b) | 0) + d) | 0;
  d = (d + 1) | 0;
  a = b ^ (b >>> 9);
  b = (c + (c << 3)) | 0;
  c = (c << 21) | (c >>> 11);
  c = (c + t) | 0;
  s[0] = a; s[1] = b; s[2] = c; s[3] = d;
  return (t >>> 0) / 4294967296;
}

// Convenience draws on a state.
export function nextRange(s: RngState, lo: number, hi: number): number { return lo + nextFloat(s) * (hi - lo); }
export function nextInt(s: RngState, lo: number, hi: number): number {
  return lo + Math.floor(nextFloat(s) * (hi - lo + 1));
}
export function nextPick<T>(s: RngState, items: readonly T[]): T {
  return items[Math.floor(nextFloat(s) * items.length)] as T;
}
export function nextChance(s: RngState, p: number): boolean { return nextFloat(s) < p; }

// A small standalone generator for presentation (sparks, title art): not part of the World.
export class PresentationRng {
  private state: RngState;
  constructor(seed: number, name = 'presentation') { this.state = makeStream(seed, name); }
  next(): number { return nextFloat(this.state); }
  range(lo: number, hi: number): number { return nextRange(this.state, lo, hi); }
  int(lo: number, hi: number): number { return nextInt(this.state, lo, hi); }
  pick<T>(items: readonly T[]): T { return nextPick(this.state, items); }
}
