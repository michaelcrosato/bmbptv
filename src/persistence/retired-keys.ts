// Keys the game no longer uses, removed on start so nothing is left behind: the online account and the sign-in note
// (online records ended in November 2026), and the co-op seat tokens of invite-code co-op (online play now goes
// through 52in1). Only these names are touched; storage is never cleared as a whole, since other games may share it.
import type {SaveKey, Store} from './persistence-types.ts';

const retired = (name: string, session: boolean): SaveKey<unknown> =>
  ({name, version: 1, maxBytes: 1_000_000, session, defaults: () => null, read: raw => raw});

export const RETIRED_KEYS: readonly SaveKey<unknown>[] = [
  retired('bmbp2-account', false), retired('bmbp2-signin', true), retired('bmbp2-coop-session', true),
];

// Removes whatever is left under the retired names. Returns how many were there.
export function forgetRetiredKeys(store: Store): number {
  let n = 0;
  for (const key of RETIRED_KEYS) if (store.has(key) && store.forget(key)) n++;
  return n;
}
