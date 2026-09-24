// Web Locks for counter streams: a tab holds its stream's lock until the page closes, so no other tab writes it.
import type {StreamLocks} from './records-types.ts';

export function browserLocks(): StreamLocks | null {
  const locks = (globalThis as {navigator?: Navigator}).navigator?.locks;
  if (!locks || typeof locks.request !== 'function') return null;
  return {
    hold: name => new Promise<boolean>(resolve => {
      locks.request(name, {ifAvailable: true}, lock => {
        if (!lock) { resolve(false); return null; }
        resolve(true);
        return new Promise<void>(() => undefined); // never settles: held for the rest of the page's life
      }).catch(() => resolve(false));
    }),
  };
}
