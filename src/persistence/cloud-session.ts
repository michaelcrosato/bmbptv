// The online account's sign-in session, saved on this device so a reload stays signed in. Only the records service's
// tokens and the account id are kept; no Google details. Signing out removes it.
import {isRecordId} from './records-file.ts';
import type {CloudSession, SaveKey} from './persistence-types.ts';

export function cloudSessionFrom(raw: unknown): CloudSession | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const text = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max;
  if (!text(r.access, 8000) || !text(r.refresh, 1000) || !isRecordId(r.user)) {
    return undefined;
  }
  if (typeof r.expiresAt !== 'number' || !Number.isFinite(r.expiresAt)) return undefined;
  return {access: r.access as string, refresh: r.refresh as string, expiresAt: r.expiresAt, user: r.user};
}

export const cloudSessionKey: SaveKey<CloudSession | null> = {
  name: 'bmbp2-account', version: 1, maxBytes: 10_000, defaults: () => null,
  read: raw => (raw === null ? null : cloudSessionFrom(raw)),
};
