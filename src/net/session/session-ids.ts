// Room codes, seat tokens and contestant names: made here, cleaned wherever they arrive.
import {NET} from '../protocol/net-limits.ts';
import {randomCode} from '../transport/random-code.ts';

export const TOKEN_PATTERN = /^[A-Z0-9]{24}$/;
export const newRoomCode = (): string => randomCode(NET.codeLength);
export const newSeatToken = (): string => randomCode(NET.tokenLength);

// What the player typed: upper case, letters and digits only, eight characters.
export function cleanRoomCode(value: unknown): string {
  return String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, NET.codeLength);
}

// No control characters or angle brackets, trimmed, at most 16 characters, never empty.
export function safeName(value: unknown): string {
  const text = typeof value === 'string' ? value : '';
  return text.replace(/[\x00-\x1f\x7f<>]/g, '').trim().slice(0, NET.nameLength) || 'Contestant';
}
