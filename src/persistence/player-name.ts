// The contestant name typed on the co-op screen, saved on this device.
import type {SaveKey} from './persistence-types.ts';

export const DEFAULT_PLAYER_NAME = 'Contestant';

// The legacy rule: no control characters or angle brackets, trimmed, at most 16 characters, never empty.
export function cleanPlayerName(value: unknown): string {
  const text = typeof value === 'string' ? value : '';
  return text.replace(/[\x00-\x1f\x7f<>]/g, '').trim().slice(0, 16) || DEFAULT_PLAYER_NAME;
}

export const playerNameKey: SaveKey<string> = {
  name: 'bmbp2-name', version: 1, maxBytes: 200, defaults: () => DEFAULT_PLAYER_NAME,
  read: raw => (typeof raw === 'string' ? cleanPlayerName(raw) : undefined),
};
