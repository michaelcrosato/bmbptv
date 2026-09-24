// Random codes from the co-op alphabet (no 0/O or 1/I), from the browser's secure random source.
import {CODE_ALPHABET} from '../protocol/net-limits.ts';

export function randomCode(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}
